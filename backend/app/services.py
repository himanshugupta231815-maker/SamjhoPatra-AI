import copy
import hashlib
import io
import json
import re
import time
import unicodedata
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import pymupdf as fitz
from PIL import Image
from google import genai
from google.genai import types
from pydantic import ValidationError
from sqlalchemy.orm import Session

from .config import get_settings
from .models import ChecklistItem, Document, DocumentPage
from .schemas import AnalysisResult, AnalysisTranslation, ChatOutput
from .storage import read_document

LANGUAGE_NAMES = {"en": "English", "hi": "Hindi", "mr": "Marathi"}
TRANSLATION_CACHE_TTL_SECONDS = 30 * 60
TRANSLATION_CACHE_MAX_ITEMS = 96
_TRANSLATION_CACHE: OrderedDict[str, tuple[float, list[str]]] = OrderedDict()


def _client() -> genai.Client:
    key = get_settings().gemini_api_key.strip()
    if not key:
        raise RuntimeError("AI analysis is unavailable. Add GEMINI_API_KEY to the backend environment.")
    return genai.Client(api_key=key)


def extract_pages(source: Path | bytes, media_type: str) -> list[tuple[int, str]]:
    """Extract page-aware text. Gemini vision OCR is used for image and scanned pages."""
    model = get_settings().gemini_model
    pages: list[tuple[int, str]] = []
    document_bytes = source if isinstance(source, bytes) else None
    if media_type == "application/pdf":
        pdf_source = {"stream": document_bytes, "filetype": "pdf"} if document_bytes is not None else {"filename": source}
        with fitz.open(**pdf_source) as pdf:
            if pdf.page_count > 60:
                raise ValueError("This document has more than 60 pages. Split it into smaller files and try again.")
            ocr_jobs: list[tuple[int, bytes]] = []
            for index, page in enumerate(pdf):
                text = page.get_text("text").strip()
                if len(text) < 30:
                    pix = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
                    ocr_jobs.append((index + 1, pix.tobytes("png")))
                    pages.append((index + 1, ""))
                else:
                    pages.append((index + 1, text))
        if ocr_jobs:
            jobs = [(model, image, "image/png", page_number) for page_number, image in ocr_jobs]
            with ThreadPoolExecutor(max_workers=min(3, len(jobs))) as executor:
                for (page_number, _), text in zip(ocr_jobs, executor.map(_vision_extract_job, jobs)):
                    pages[page_number - 1] = (page_number, text)
    elif media_type.startswith("image/"):
        image_bytes = document_bytes if document_bytes is not None else source.read_bytes()
        image_source = io.BytesIO(image_bytes)
        with Image.open(image_source) as image:
            if image.width < 120 or image.height < 120 or image.width * image.height > 36_000_000:
                raise ValueError("The image dimensions are not supported. Use a clear image under 36 megapixels.")
            image.verify()
        pages.append((1, _vision_extract(model, image_bytes, media_type, 1)))
    else:
        raise ValueError("Only PDF, JPG, PNG, and WEBP documents are supported.")
    if not any(text.strip() for _, text in pages):
        raise ValueError("No readable text was found. Try a clearer scan or photograph.")
    return pages


def _vision_extract_job(job: tuple[str, bytes, str, int]) -> str:
    model, data, mime, page = job
    return _vision_extract(model, data, mime, page)


def _vision_extract(model: str, data: bytes, mime: str, page: int) -> str:
    client = _client()
    try:
        response = client.models.generate_content(
            model=model,
            contents=[
                types.Part.from_bytes(data=data, mime_type=mime),
                f"Transcribe all legible text from this official document page (page {page}). Preserve wording, amounts, dates, headings and line breaks. Do not summarize or infer missing text.",
            ],
            config=types.GenerateContentConfig(
                temperature=0.1,
                thinking_config=types.ThinkingConfig(thinking_level=get_settings().gemini_thinking_level.upper()),
            ),
        )
        return (response.text or "").strip()
    finally:
        client.close()


def _pages_context(pages: list[DocumentPage]) -> str:
    return "\n\n".join(f"[PAGE {page.page_number}]\n{page.text[:14000]}" for page in pages)


def _analysis_chunks(pages: list[DocumentPage], max_chars: int = 48_000) -> list[str]:
    """Split long extracted text into manageable chunks while preserving page labels."""
    chunks: list[str] = []
    current: list[str] = []
    current_size = 0
    for page in pages:
        text = page.text.strip()
        parts = [text[index:index + max_chars] for index in range(0, max(1, len(text)), max_chars)] or [""]
        for part_index, part in enumerate(parts):
            labeled = f"[PAGE {page.page_number}{f' · PART {part_index + 1}' if len(parts) > 1 else ''}]\n{part}"
            if current and current_size + len(labeled) > max_chars:
                chunks.append("\n\n".join(current))
                current = []
                current_size = 0
            current.append(labeled)
            current_size += len(labeled)
    if current:
        chunks.append("\n\n".join(current))
    return chunks


def _generate_json(prompt: str) -> dict[str, Any]:
    client = _client()
    try:
        response = client.models.generate_content(
            model=get_settings().gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.15,
                response_mime_type="application/json",
                response_schema=AnalysisResult,
                thinking_config=types.ThinkingConfig(thinking_level=get_settings().gemini_thinking_level.upper()),
            ),
        )
    finally:
        client.close()
    if not response.text:
        raise RuntimeError("The AI provider returned an empty response.")
    try:
        return AnalysisResult.model_validate_json(response.text).model_dump()
    except (ValidationError, ValueError) as error:
        raise RuntimeError("The AI provider returned analysis that did not match the required schema.") from error


def _normalise(text: str) -> str:
    normalized = unicodedata.normalize("NFKC", text).casefold()
    return re.sub(r"\s+", " ", normalized).strip()


def _page_text_map(pages: list[DocumentPage]) -> dict[int, str]:
    return {page.page_number: _normalise(page.text) for page in pages}


def _verify_fact(fact: dict, page_text: dict[int, str]) -> bool:
    quote = str(fact.get("quote") or "").strip()
    page = fact.get("page")
    if not quote or not isinstance(page, int) or page not in page_text:
        return False
    normalized = _normalise(quote)
    return len(normalized) >= 8 and normalized in page_text[page]


def _filter_evidence(value: Any, page_text: dict[int, str]) -> Any:
    if isinstance(value, dict):
        if {"title", "category", "explanation", "why_it_matters", "importance", "page", "quote", "recommended_next_step"}.issubset(value.keys()):
            if not _verify_fact({"value": value.get("title") or "potential concern", **value}, page_text):
                return None
            return value
        if {"title", "explanation", "page", "quote", "importance"}.issubset(value.keys()):
            if not _verify_fact({"value": value.get("title") or "condition", **value}, page_text):
                return None
            return value
        if {"value", "explanation", "page", "quote"}.issubset(value.keys()):
            return value if _verify_fact(value, page_text) else {"value": "", "explanation": "", "page": None, "quote": ""}
        return {key: _filter_evidence(item, page_text) for key, item in value.items()}
    if isinstance(value, list):
        filtered = [_filter_evidence(item, page_text) for item in value]
        return [item for item in filtered if item is not None and not (isinstance(item, dict) and not item.get("value") and not item.get("title"))]
    return value


def analyze_document(db: Session, document: Document) -> dict:
    if not document.pages:
        document_bytes = read_document(get_settings().upload_directory, document.storage_key)
        extracted = extract_pages(document_bytes, document.media_type)
        document.pages = [DocumentPage(page_number=number, text=text) for number, text in extracted]
        db.flush()
    def prompt_for(context: str) -> str:
        style = "Use very short sentences, familiar words, and direct steps. Keep all dates, amounts, requirements, exceptions and obligations unchanged." if document.simple_mode else "Use clear plain-language explanations while preserving all important details."
        return f"""You explain official documents accurately to readers. Analyze the document below and return only schema-compliant structured data.
Write the summary and explanation in {LANGUAGE_NAMES.get(document.language, 'English')}. Keep every original quotation verbatim in the source language.
{style}
Only state facts explicitly supported by the document. For every populated fact, provide the page number and an exact, short supporting quote from that page. Leave a field empty when it is not specified. Do not infer a deadline, amount, eligibility rule or contact detail.
Identify eligibility, dates, money, fees, required documents, instructions, contacts, obligations, rejection/disqualification/penalty/expiry conditions and concrete actions. Conditions should capture ordinary important terms. Separately add `risks` only for document-supported terms that may deserve extra attention, such as one-sided duties, unusually strict penalties, broad discretion, automatic renewal, unclear fees, restrictive cancellation, waivers, important exceptions, expiry, rejection or disqualification. Treat them as potential concerns, not findings of unfairness or illegality. Give a neutral next step. Never provide an unsupported legal conclusion. Every condition and risk must have a valid page and exact quote from that page. Each action should correspond to a source instruction.

DOCUMENT PAGES:\n{context}"""

    contexts = _analysis_chunks(document.pages)
    with ThreadPoolExecutor(max_workers=min(3, len(contexts))) as executor:
        chunk_results = list(executor.map(lambda context: _generate_json(prompt_for(context)), contexts))
    if len(chunk_results) == 1:
        analysis = chunk_results[0]
    else:
        merge_prompt = f"""Merge the following independently analyzed parts of one official document into a single analysis using the required schema. Write summary and explanation in {LANGUAGE_NAMES.get(document.language, 'English')}. Do not create facts. Keep every source quotation, its page number, and every amount/date exactly as supplied. Deduplicate repeated findings. Return only structured data.
PART ANALYSES:\n{json.dumps(chunk_results, ensure_ascii=False)}"""
        analysis = _generate_json(merge_prompt)
    analysis = _filter_evidence(analysis, _page_text_map(document.pages))
    document.analysis = analysis
    document.category = analysis.get("category", {}).get("value") or None
    document.status = "completed"
    document.error_message = None
    db.query(ChecklistItem).filter_by(document_id=document.id).delete()
    for index, action in enumerate(analysis.get("actions", [])):
        description = action.get("explanation") or action.get("value")
        if description:
            db.add(ChecklistItem(
                document_id=document.id,
                description=description,
                source_page=action.get("page"),
                order_index=index,
            ))
    db.commit()
    db.refresh(document)
    return analysis


def _translation_cache_key(document: Document, language: str, simple_mode: bool, analysis: dict) -> str:
    canonical_fields = ("eligibility", "dates", "financial_information", "requirements", "instructions", "contacts", "actions")
    material = {
        "document": document.id,
        "language": language,
        "simple_mode": bool(simple_mode),
        "pages": [(page.page_number, page.text) for page in document.pages],
        "facts": {
            field: [{key: item.get(key) for key in ("value", "page", "quote")} for item in analysis.get(field, []) or []]
            for field in canonical_fields
        },
        "conditions": [{key: item.get(key) for key in ("page", "quote")} for item in analysis.get("conditions", []) or []],
        "risks": [{key: item.get(key) for key in ("page", "quote")} for item in analysis.get("risks", []) or []],
    }
    return hashlib.sha256(json.dumps(material, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()


def _translate_reader_text(reader_text: list[str], language: str, simple_mode: bool) -> list[str]:
    style = "Use short sentences, familiar words and direct instructions." if simple_mode else "Use clear, natural plain language."
    prompt = f"""Translate each reader-facing text string in this ordered list into {LANGUAGE_NAMES[language]}.
{style} Keep dates, amounts, names, requirements, exceptions and obligations unchanged. Return exactly one translated string for every input string, in the same order. Do not add facts. Return only the JSON object matching the response schema.
TEXT:\n{json.dumps(reader_text, ensure_ascii=False, separators=(",", ":"))}"""
    client = _client()
    try:
        settings = get_settings()
        response = client.models.generate_content(
            model=getattr(settings, "gemini_translation_model", "") or settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.05,
                response_mime_type="application/json",
                response_schema=AnalysisTranslation,
                thinking_config=types.ThinkingConfig(thinking_level="MINIMAL"),
            ),
        )
    finally:
        client.close()
    try:
        return AnalysisTranslation.model_validate_json(response.text or "{}").items
    except (ValidationError, ValueError) as error:
        raise RuntimeError("The AI provider returned a translation that did not match the required schema.") from error


def translate_analysis(
    db: Session,
    document: Document,
    language: str | None = None,
    simple_mode: bool | None = None,
) -> dict:
    if not document.analysis:
        raise ValueError("Analyze this document before changing its explanation language.")
    target_language = language or document.language
    target_simple = document.simple_mode if simple_mode is None else simple_mode
    original = document.analysis
    fact_lists = ("eligibility", "dates", "financial_information", "requirements", "instructions", "contacts", "actions")
    source_fields = {key: list(original.get(key, []) or []) for key in fact_lists}
    source_conditions = list(original.get("conditions", []) or [])
    source_risks = list(original.get("risks", []) or [])
    reader_text = {
        "summary": original.get("summary", ""),
        "explanation": original.get("explanation", ""),
        "title_explanation": (original.get("title") or {}).get("explanation", ""),
        "issuer_explanation": (original.get("issuer") or {}).get("explanation", ""),
        "category_explanation": (original.get("category") or {}).get("explanation", ""),
        **{key: [str(item.get("explanation", "")) for item in values] for key, values in source_fields.items()},
        "conditions": [{"title": item.get("title", ""), "explanation": item.get("explanation", "")} for item in source_conditions],
        "risks": [{key: item.get(key, "") for key in ("title", "explanation", "why_it_matters", "recommended_next_step")} for item in source_risks],
    }
    translation_paths: list[tuple[str, int | None, str | None]] = []
    translation_values: list[str] = []
    for key in ("summary", "explanation", "title_explanation", "issuer_explanation", "category_explanation"):
        translation_paths.append((key, None, None))
        translation_values.append(reader_text[key])
    for key in fact_lists:
        for index, value in enumerate(reader_text[key]):
            translation_paths.append((key, index, None))
            translation_values.append(value)
    for index, condition in enumerate(reader_text["conditions"]):
        for field in ("title", "explanation"):
            translation_paths.append(("conditions", index, field))
            translation_values.append(condition[field])
    for index, risk in enumerate(reader_text["risks"]):
        for field in ("title", "explanation", "why_it_matters", "recommended_next_step"):
            translation_paths.append(("risks", index, field))
            translation_values.append(risk[field])

    cache_key = _translation_cache_key(document, target_language, target_simple, original)
    cached = _TRANSLATION_CACHE.get(cache_key)
    if cached and time.monotonic() - cached[0] < TRANSLATION_CACHE_TTL_SECONDS:
        _TRANSLATION_CACHE.move_to_end(cache_key)
        localized = copy.deepcopy(cached[1])
    else:
        _TRANSLATION_CACHE.pop(cache_key, None)
        localized = _translate_reader_text(translation_values, target_language, target_simple)
        _TRANSLATION_CACHE[cache_key] = (time.monotonic(), copy.deepcopy(localized))
        _TRANSLATION_CACHE.move_to_end(cache_key)
        while len(_TRANSLATION_CACHE) > TRANSLATION_CACHE_MAX_ITEMS:
            _TRANSLATION_CACHE.popitem(last=False)

    if len(localized) != len(translation_values):
        raise RuntimeError("The AI provider changed the number of explanation fields during translation.")
    localized_fields: dict[str, Any] = {key: [] for key in (*fact_lists, "conditions", "risks")}
    for (key, index, field), value in zip(translation_paths, localized):
        if index is None:
            localized_fields[key] = value
        elif field is None:
            localized_fields[key].append(value)
        else:
            while len(localized_fields[key]) <= index:
                localized_fields[key].append({})
            localized_fields[key][index][field] = value

    translated = copy.deepcopy(original)
    translated["summary"] = localized_fields.get("summary") or original.get("summary", "")
    translated["explanation"] = localized_fields.get("explanation") or original.get("explanation", "")
    for key, localized_key in (("title", "title_explanation"), ("issuer", "issuer_explanation"), ("category", "category_explanation")):
        if original.get(key):
            translated[key] = {**original[key], "explanation": localized_fields.get(localized_key) or original[key].get("explanation", "")}
    for key in fact_lists:
        translated[key] = [
            {**source, "explanation": localized_fields[key][index] or source.get("explanation", "")}
            for index, source in enumerate(source_fields[key])
        ]
    translated["conditions"] = [
        {**source, "title": localized_fields["conditions"][index].get("title") or source.get("title", ""),
         "explanation": localized_fields["conditions"][index].get("explanation") or source.get("explanation", "")}
        for index, source in enumerate(source_conditions)
    ]
    translated["risks"] = [
        {**source, **{key: localized_fields["risks"][index].get(key) or source.get(key, "") for key in ("title", "explanation", "why_it_matters", "recommended_next_step")}}
        for index, source in enumerate(source_risks)
    ]
    document.analysis = translated
    document.language = target_language
    document.simple_mode = target_simple
    for index, item in enumerate(sorted(document.checklist, key=lambda row: row.order_index)):
        if index < len(translated.get("actions", [])):
            action = translated["actions"][index]
            item.description = action.get("explanation") or action.get("value") or item.description
    return translated


CHAT_ANALYSIS_CUES = {
    "eligibility": (
        "eligible", "eligibility", "qualify", "qualified", "qualification", "criteria", "apply for",
        "पात्र", "पात्रता", "योग्य", "अर्ह", "पात्रता निकष",
    ),
    "dates": (
        "deadline", "due date", "last date", "date", "when", "apply by", "अंतिम तिथि", "अंतिम तारीख",
        "शेवटची तारीख", "अंतिम दिनांक", "कब", "मुदत",
    ),
    "financial_information": (
        "fee", "fees", "amount", "cost", "money", "payment", "refund", "शुल्क", "फीस", "राशि", "रक्कम",
    ),
    "requirements": (
        "document", "documents", "certificate", "proof", "required", "need to submit", "कागजात", "दस्तावेज",
        "दस्तावेज़", "प्रमाणपत्र", "कागदपत्र", "आवश्यक",
    ),
    "instructions": (
        "apply", "application", "submit", "how to", "process", "steps", "आवेदन", "प्रक्रिया", "जमा",
    ),
    "conditions": (
        "condition", "restriction", "penalty", "late", "cancel", "renew", "expiry", "disqualify",
        "शर्त", "नियम", "दंड", "रद्द", "समाप्त",
    ),
}


def _matched_chat_fields(question: str) -> set[str]:
    normalized = _normalise(question)
    matched: set[str] = set()
    for field, cues in CHAT_ANALYSIS_CUES.items():
        for cue in cues:
            if re.search(rf"(?<!\w){re.escape(cue)}(?!\w)", normalized):
                matched.add(field)
                break
    return matched


def retrieve_pages(
    question: str,
    pages: list[DocumentPage],
    limit: int = 5,
    analysis: dict | None = None,
) -> list[DocumentPage]:
    stopwords = {
        "what", "when", "where", "which", "does", "this", "that", "from", "with", "have", "about", "page",
        "the", "and", "for", "are", "was", "were", "is", "am", "a", "an", "to", "in", "on", "of", "it", "be",
        "do", "can", "could", "should", "would", "will", "i", "me", "my", "you", "your", "we", "our", "they", "their",
    }
    normalized_question = _normalise(question)
    matched_fields = _matched_chat_fields(question)
    terms = {term for term in re.findall(r"[\w]{2,}", normalized_question) if term not in stopwords}
    for field in matched_fields:
        terms.update(
            term
            for cue in CHAT_ANALYSIS_CUES[field]
            for term in re.findall(r"[\w]{2,}", _normalise(cue))
            if term not in stopwords
        )

    page_by_number = {page.page_number: page for page in pages}
    page_text = _page_text_map(pages)
    fact_pages: list[DocumentPage] = []
    if analysis:
        for field in matched_fields:
            facts = analysis.get(field, [])
            if not isinstance(facts, list):
                continue
            for fact in facts:
                if not isinstance(fact, dict) or not _verify_fact(fact, page_text):
                    continue
                source_page = page_by_number.get(fact.get("page"))
                if source_page and source_page not in fact_pages:
                    fact_pages.append(source_page)

    scored: list[tuple[int, DocumentPage]] = []
    for page in pages:
        text = _normalise(page.text)
        score = sum(text.count(term) for term in terms)
        if score:
            scored.append((score, page))
    ranked_pages = [page for _, page in sorted(scored, key=lambda entry: entry[0], reverse=True)]
    return (fact_pages + [page for page in ranked_pages if page not in fact_pages])[:limit]


def answer_question(
    question: str,
    pages: list[DocumentPage],
    history: list[dict],
    language: str = "en",
    simple_mode: bool = False,
    analysis: dict | None = None,
) -> tuple[str, list[dict]]:
    client = _client()
    matched_fields = _matched_chat_fields(question)
    relevant = retrieve_pages(question, pages, analysis=analysis)
    if not relevant:
        try:
            expanded = client.models.generate_content(
                model=get_settings().gemini_model,
                contents=f"Translate this question into short search terms in English, Hindi and Marathi. Return only the terms, no explanation: {question}",
                config=types.GenerateContentConfig(
                    temperature=0,
                    thinking_config=types.ThinkingConfig(thinking_level=get_settings().gemini_thinking_level.upper()),
                ),
            )
            relevant = retrieve_pages(f"{question} {expanded.text or ''}", pages, analysis=analysis)
        except Exception:
            relevant = []
    if not relevant:
        client.close()
        return _no_answer(language), []
    context = _pages_context(relevant)
    prior = "\n".join(f"{item['role']}: {item['content']}" for item in history[-8:])
    style = "Use very short sentences and familiar words. Keep dates, amounts and conditions precise." if simple_mode else "Use clear, concise plain language."
    eligibility_guidance = (
        "For a personal question such as 'Am I eligible?', state the document's eligibility criteria with a citation. "
        "Do not decide whether this reader personally qualifies without their details; say that the document alone cannot determine that. "
        if "eligibility" in matched_fields else ""
    )
    prompt = f"""Answer the reader in {LANGUAGE_NAMES.get(language, 'English')}, using only the selected uploaded-document passages. {style} {eligibility_guidance} If the answer is not directly supported, say that the document does not say so in {LANGUAGE_NAMES.get(language, 'English')}. Never use outside knowledge or make an inference. Return JSON with `answer` and `citations` (page and exact verbatim quote). Include at least one citation for a factual answer. For a follow-up, use conversation context only to resolve the question, never as a factual source.
CONVERSATION:\n{prior}\n\nDOCUMENT PASSAGES:\n{context}\n\nQUESTION:\n{question}"""
    try:
        response = client.models.generate_content(
            model=get_settings().gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=ChatOutput,
                thinking_config=types.ThinkingConfig(thinking_level=get_settings().gemini_thinking_level.upper()),
            ),
        )
    finally:
        client.close()
    try:
        result = ChatOutput.model_validate_json(response.text or "{}").model_dump()
    except (ValidationError, ValueError):
        raise RuntimeError("The AI provider returned an invalid chat response.")
    page_text = _page_text_map(relevant)
    citations = [citation for citation in result.get("citations", []) if _verify_fact(citation | {"value": "x", "explanation": "x"}, page_text)]
    answer = str(result.get("answer") or "").strip()
    unsupported_markers = ("doesn't say", "does not say", "नहीं बताया", "सांगितलेले नाही")
    if not answer or not citations or any(marker in answer.casefold() for marker in unsupported_markers):
        return _no_answer(language), []
    return answer, citations


def _no_answer(language: str) -> str:
    return {
        "hi": "दस्तावेज़ में यह नहीं बताया गया है।",
        "mr": "दस्तऐवजात याबद्दल सांगितलेले नाही.",
    }.get(language, "The document doesn't say.")
