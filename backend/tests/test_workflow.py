import base64
import io
import json
import wave
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app import main, narration, services
from backend.app.database import Base, get_db
from backend.app.models import ChatMessage, ChecklistItem, Document, DocumentPage
from backend.app.schemas import AnalysisResult, AnalysisTranslation, ChatOutput

FIXTURE = Path(__file__).parent / "fixtures" / "SYNTHETIC_NOTICE.txt"
SAMPLE_PDF = Path(__file__).parents[2] / "sample-documents" / "fictional-scholarship-notice.pdf"
PAGE_ONE = "Vidya Scholarship Notice\nIssued by: Student Welfare Board\nApplicants must be enrolled full time.\nSubmit the signed application with an income certificate."
PAGE_TWO = "Application deadline: 30 June 2026.\nThe application fee is Rs 100.\nLate forms will not be accepted.\nThe committee may reduce or end an award whenever it considers program priorities to have changed; the notice describes no review process."
RISK_QUOTE = "The committee may reduce or end an award whenever it considers program priorities to have changed; the notice describes no review process."


def create_pdf() -> bytes:
    pdf = pymupdf.open()
    for text in (PAGE_ONE, PAGE_TWO):
        page = pdf.new_page()
        page.insert_textbox(pymupdf.Rect(72, 72, 540, 770), text, fontsize=12)
    return pdf.tobytes()


def analysis_payload(language: str = "en") -> str:
    expl = "Eligibility explanation" if language == "en" else "पात्रता की व्याख्या" if language == "hi" else "पात्रतेचे स्पष्टीकरण"
    analysis = AnalysisResult(
        title={"value": "Vidya Scholarship Notice", "explanation": "", "page": 1, "quote": "Vidya Scholarship Notice"},
        issuer={"value": "Student Welfare Board", "explanation": "", "page": 1, "quote": "Issued by: Student Welfare Board"},
        category={"value": "Scholarship notification", "explanation": "", "page": 1, "quote": "Vidya Scholarship Notice"},
        summary="A synthetic notice for automated testing.",
        explanation="The notice describes an invented scholarship application.",
        eligibility=[{"value": "Full-time students", "explanation": expl, "page": 1, "quote": "Applicants must be enrolled full time."}],
        dates=[{"value": "30 June 2026", "explanation": "Application deadline", "page": 2, "quote": "Application deadline: 30 June 2026."}],
        financial_information=[{"value": "Rs 100", "explanation": "Application fee", "page": 2, "quote": "The application fee is Rs 100."}],
        requirements=[{"value": "Signed application and income certificate", "explanation": expl, "page": 1, "quote": "Submit the signed application with an income certificate."}],
        instructions=[{"value": "Submit the signed application", "explanation": expl, "page": 1, "quote": "Submit the signed application with an income certificate."}],
        conditions=[{"title": "Late applications", "explanation": expl, "importance": "high", "page": 2, "quote": "Late forms will not be accepted."}],
        risks=[{"title": "Broad award discretion", "category": "contractual", "explanation": expl, "why_it_matters": expl, "importance": "medium", "page": 2, "quote": RISK_QUOTE, "recommended_next_step": expl}],
        actions=[{"value": "Submit a signed application", "explanation": expl, "page": 1, "quote": "Submit the signed application with an income certificate."}],
    )
    return analysis.model_dump_json()


class FakeModels:
    def generate_content(self, *, model, contents, config):
        prompt = contents if isinstance(contents, str) else str(contents[-1])
        if "Transcribe all legible text" in prompt:
            return type("Response", (), {"text": PAGE_ONE})()
        if "Translate this question" in prompt:
            return type("Response", (), {"text": "unmatchedsearchtermzz"})()
        if "Answer the reader" in prompt:
            if "QUESTION:\nAm I eligible?" in prompt:
                return type("Response", (), {"text": ChatOutput(
                    answer="The notice says applicants must be enrolled full time. I cannot confirm your personal eligibility from the notice alone.",
                    citations=[{"page": 1, "quote": "Applicants must be enrolled full time."}],
                ).model_dump_json()})()
            return type("Response", (), {"text": ChatOutput(
                answer="The deadline is 30 June 2026.",
                citations=[{"page": 2, "quote": "Application deadline: 30 June 2026."}],
            ).model_dump_json()})()
        if "TEXT:\n" in prompt:
            reader_text = json.loads(prompt.split("TEXT:\n", 1)[1])
            translated = "पात्रता की व्याख्या" if "Hindi" in prompt else "पात्रतेचे स्पष्टीकरण"
            return type("Response", (), {"text": AnalysisTranslation(items=[translated] * len(reader_text)).model_dump_json()})()
        if "in Hindi" in prompt or "into Hindi" in prompt:
            return type("Response", (), {"text": analysis_payload("hi")})()
        if "in Marathi" in prompt or "into Marathi" in prompt:
            return type("Response", (), {"text": analysis_payload("mr")})()
        return type("Response", (), {"text": analysis_payload("en")})()


class FakeClient:
    def __init__(self):
        self.models = FakeModels()

    def close(self):
        pass


@pytest.fixture
def app_client(tmp_path, monkeypatch):
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(test_engine)
    TestSession = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(main.settings, "upload_directory", tmp_path)
    monkeypatch.setattr(main.settings, "max_upload_bytes", 15 * 1024 * 1024)
    monkeypatch.setattr(services, "_client", lambda: FakeClient())

    def override_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app = main.app
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        client.post("/api/v1/session")
        yield client, TestSession, tmp_path
    app.dependency_overrides.clear()
    Base.metadata.drop_all(test_engine)
    test_engine.dispose()


def upload_and_analyze(client: TestClient) -> dict:
    response = client.post("/api/v1/documents", data={"consent": "true"}, files={"file": ("synthetic-notice.pdf", create_pdf(), "application/pdf")})
    assert response.status_code == 201
    document_id = response.json()["id"]
    result = client.post(f"/api/v1/documents/{document_id}/analyze")
    assert result.status_code == 200, result.text
    return result.json()


def test_synthetic_multpage_pdf_extracts_verified_dates_amounts_and_eligibility(app_client):
    client, _, _ = app_client
    document = upload_and_analyze(client)
    assert document["page_count"] == 2
    analysis = document["analysis"]
    assert analysis["dates"][0]["value"] == "30 June 2026"
    assert analysis["financial_information"][0]["value"] == "Rs 100"
    assert analysis["eligibility"][0]["page"] == 1
    assert analysis["eligibility"][0]["quote"] == "Applicants must be enrolled full time."
    assert analysis["conditions"][0]["page"] == 2
    assert analysis["risks"][0]["quote"] == RISK_QUOTE
    assert analysis["risks"][0]["page"] == 2


def test_scanned_document_photo_uses_multimodal_text_extraction(tmp_path, monkeypatch):
    image_path = tmp_path / "synthetic-scan.png"
    image = Image.new("RGB", (700, 950), "white")
    ImageDraw.Draw(image).text((40, 40), "SYNTHETIC TEST DOCUMENT", fill="black")
    image.save(image_path)
    monkeypatch.setattr(services, "_client", lambda: FakeClient())
    pages = services.extract_pages(image_path, "image/png")
    assert pages == [(1, PAGE_ONE)]


@pytest.mark.parametrize(("language", "expected"), [("hi", "पात्रता की व्याख्या"), ("mr", "पात्रतेचे स्पष्टीकरण")])
def test_translation_preserves_original_quotes_and_persists_checklist(app_client, language, expected):
    client, _, _ = app_client
    document = upload_and_analyze(client)
    response = client.post(f"/api/v1/documents/{document['id']}/language", json={"language": language})
    assert response.status_code == 200, response.text
    localized = response.json()
    assert localized["language"] == language
    assert localized["analysis"]["eligibility"][0]["explanation"] == expected
    assert localized["analysis"]["eligibility"][0]["quote"] == "Applicants must be enrolled full time."
    assert localized["checklist"][0]["description"] == expected


def test_switching_back_to_a_previously_translated_language_uses_cache(monkeypatch):
    calls = []
    def fake_translation(reader_text, language, simple_mode):
        calls.append(language)
        return [f"{language} text" for _ in reader_text]
    monkeypatch.setattr(services, "_translate_reader_text", fake_translation)
    document = Document(
        id="translation-cache-synthetic", owner_id="test-owner", filename="synthetic.pdf",
        media_type="application/pdf", file_size=1, storage_key="synthetic.pdf", language="en",
        simple_mode=False, analysis=json.loads(analysis_payload()),
        pages=[DocumentPage(page_number=1, text=PAGE_ONE), DocumentPage(page_number=2, text=PAGE_TWO)],
    )

    services.translate_analysis(None, document, language="hi")
    services.translate_analysis(None, document, language="mr")
    back_to_hindi = services.translate_analysis(None, document, language="hi")

    assert calls == ["hi", "mr"]
    assert back_to_hindi["eligibility"][0]["explanation"] == "hi text"
    assert back_to_hindi["eligibility"][0]["quote"] == "Applicants must be enrolled full time."


def test_document_chat_returns_verified_page_evidence_and_not_found_for_absent_answer(app_client):
    client, Session, _ = app_client
    document = upload_and_analyze(client)
    found = client.post(f"/api/v1/documents/{document['id']}/chat", json={"question": "What is the deadline?"})
    assert found.status_code == 200, found.text
    assert found.json()["citations"] == [{"page": 2, "quote": "Application deadline: 30 June 2026."}]
    with Session() as db:
        stored = db.query(Document).filter_by(id=document["id"]).first()
        absent, citations = services.answer_question("What is the passport color?", stored.pages, [], "en")
    assert absent == "The document doesn't say."
    assert citations == []


def test_chat_maps_personal_eligibility_question_to_verified_eligibility_fact(app_client):
    client, _, _ = app_client
    document = upload_and_analyze(client)

    response = client.post(f"/api/v1/documents/{document['id']}/chat", json={"question": "Am I eligible?"})

    assert response.status_code == 200, response.text
    assert response.json()["content"] == "The notice says applicants must be enrolled full time. I cannot confirm your personal eligibility from the notice alone."
    assert response.json()["citations"] == [{"page": 1, "quote": "Applicants must be enrolled full time."}]


def test_checklist_persists_and_delete_removes_file_and_associated_records(app_client):
    client, Session, upload_directory = app_client
    document = upload_and_analyze(client)
    task = document["checklist"][0]
    changed = client.patch(f"/api/v1/checklist/{task['id']}", json={"completed": True})
    assert changed.status_code == 200 and changed.json()["completed"] is True
    refreshed = client.get(f"/api/v1/documents/{document['id']}").json()
    assert refreshed["checklist"][0]["completed"] is True
    file_path = next(upload_directory.glob("*.pdf"))
    assert file_path.exists()
    deleted = client.delete(f"/api/v1/documents/{document['id']}")
    assert deleted.status_code == 204
    assert not file_path.exists()
    assert client.get(f"/api/v1/documents/{document['id']}").status_code == 404
    with Session() as db:
        assert db.query(Document).count() == 0
        assert db.query(DocumentPage).count() == 0


def test_invalid_file_upload_is_rejected(app_client):
    client, _, _ = app_client
    response = client.post("/api/v1/documents", data={"consent": "true"}, files={"file": ("notice.exe", b"not a document", "application/octet-stream")})
    assert response.status_code == 415


def test_missing_ai_configuration_marks_document_failed_and_allows_real_retry(monkeypatch, app_client):
    client, _, _ = app_client
    response = client.post("/api/v1/documents", data={"consent": "true"}, files={"file": ("synthetic-notice.pdf", create_pdf(), "application/pdf")})
    document_id = response.json()["id"]
    monkeypatch.setattr(services, "_client", lambda: (_ for _ in ()).throw(RuntimeError("AI analysis is unavailable. Add GEMINI_API_KEY to the backend environment.")))
    failed = client.post(f"/api/v1/documents/{document_id}/analyze")
    assert failed.status_code == 503
    result = client.get(f"/api/v1/documents/{document_id}").json()
    assert result["status"] == "failed"
    assert result["analysis"] is None
    assert "GEMINI_API_KEY" in result["error_message"]
    monkeypatch.setattr(services, "_client", lambda: FakeClient())
    retried = client.post(f"/api/v1/documents/{document_id}/analyze")
    assert retried.status_code == 200, retried.text
    assert retried.json()["status"] == "completed"


def test_extraction_rejects_unverified_model_quotation():
    filtered = services._filter_evidence({"value": "Invented deadline", "explanation": "Not supported", "page": 1, "quote": "This wording is not on the page."}, {1: "The actual notice has a different deadline."})
    assert filtered["value"] == ""
    assert filtered["quote"] == ""


def test_risk_filter_requires_exact_quote_and_valid_page():
    supported = {"title": "Broad discretion", "category": "contractual", "explanation": "Review this term.", "why_it_matters": "The award may change.", "importance": "medium", "page": 2, "quote": RISK_QUOTE, "recommended_next_step": "Ask how decisions are reviewed."}
    invented_quote = {**supported, "title": "Invented risk", "quote": "The organisation guarantees every award forever."}
    invalid_page = {**supported, "title": "Wrong page", "page": 9}
    filtered = services._filter_evidence({"risks": [supported, invented_quote, invalid_page]}, {2: _normalise_for_test(PAGE_TWO)})
    assert filtered["risks"] == [supported]
    assert "unlawful" not in supported["explanation"].casefold()


def test_analysis_prompt_requires_neutral_risk_language_and_exact_sources(monkeypatch, app_client):
    client, _, _ = app_client
    uploaded = client.post("/api/v1/documents", data={"consent": "true"}, files={"file": ("synthetic-notice.pdf", create_pdf(), "application/pdf")}).json()
    prompts = []
    monkeypatch.setattr(services, "_generate_json", lambda prompt: (prompts.append(prompt) or json.loads(analysis_payload())))
    response = client.post(f"/api/v1/documents/{uploaded['id']}/analyze")
    assert response.status_code == 200, response.text
    assert "Never provide an unsupported legal conclusion." in prompts[0]
    assert "potential concerns, not findings of unfairness or illegality" in prompts[0]


def _normalise_for_test(text: str) -> str:
    import re
    import unicodedata
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text).casefold()).strip()


def test_fixture_is_labelled_synthetic():
    fixture = FIXTURE.read_text(encoding="utf-8")
    assert "SYNTHETIC TEST FIXTURE" in fixture
    assert "NOT A REAL" in fixture


def test_three_page_sample_pdf_is_fictional_and_contains_expected_risk_term():
    import unicodedata
    with pymupdf.open(SAMPLE_PDF) as pdf:
        assert pdf.page_count == 3
        page_text = [page.get_text() for page in pdf]
    normalized = [" ".join(unicodedata.normalize("NFKC", text).split()) for text in page_text]
    assert all("SYNTHETIC TEST DOCUMENT" in text and "NOT A REAL GOVERNMENT NOTICE" in text for text in normalized)
    assert "31 August 2027" in normalized[1]
    assert "INR 24,000" in normalized[1]
    assert "The Mitra Learning Collective may pause, reduce, or end an award at any time" in normalized[2]


def test_health_reports_ai_configuration_without_exposing_credentials(app_client):
    client, _, _ = app_client
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert isinstance(response.json()["ai_configured"], bool)


def test_signed_browser_sessions_isolate_document_libraries(app_client):
    client, _, _ = app_client
    response = client.post("/api/v1/documents", data={"consent": "true"}, files={"file": ("synthetic-notice.pdf", create_pdf(), "application/pdf")})
    assert response.status_code == 201
    document = response.json()
    with TestClient(main.app) as second_browser:
        second_browser.post("/api/v1/session")
        assert second_browser.get("/api/v1/documents").json() == []
        assert second_browser.get(f"/api/v1/documents/{document['id']}").status_code == 404


def test_upload_requires_fresh_explicit_consent_and_records_policy(app_client):
    client, Session, upload_directory = app_client
    file = {"file": ("synthetic-notice.pdf", create_pdf(), "application/pdf")}
    missing = client.post("/api/v1/documents", files=file)
    assert missing.status_code in (400, 422)
    rejected = client.post("/api/v1/documents", data={"consent": "false"}, files=file)
    assert rejected.status_code == 400
    assert list(upload_directory.iterdir()) == []
    uploaded = client.post("/api/v1/documents", data={"consent": "true"}, files=file)
    assert uploaded.status_code == 201
    result = uploaded.json()
    assert result["consented_at"]
    with Session() as db:
        saved = db.query(Document).filter_by(id=result["id"]).one()
        assert saved.consent_policy_version == main.CONSENT_POLICY_VERSION
        assert saved.consented_at is not None
        assert (upload_directory / saved.storage_key).exists()


def test_simple_mode_persists_and_preserves_source_facts(app_client, monkeypatch):
    client, _, _ = app_client
    document = upload_and_analyze(client)
    seen = {}
    def simple_rewrite(reader_text, language, simple_mode):
        seen["simple_mode"] = simple_mode
        return ["Apply by 30 June 2026. Fee: Rs 100.", "Send the signed form and income certificate.", *reader_text[2:]]
    monkeypatch.setattr(services, "_translate_reader_text", simple_rewrite)
    changed = client.patch(f"/api/v1/documents/{document['id']}/preferences", json={"simple_mode": True})
    assert changed.status_code == 200, changed.text
    result = changed.json()
    assert result["simple_mode"] is True
    assert result["analysis"]["dates"][0]["value"] == "30 June 2026"
    assert result["analysis"]["financial_information"][0]["value"] == "Rs 100"
    assert result["analysis"]["dates"][0]["quote"] == "Application deadline: 30 June 2026."
    assert result["analysis"]["summary"] == "Apply by 30 June 2026. Fee: Rs 100."
    assert seen["simple_mode"] is True
    assert client.get(f"/api/v1/documents/{document['id']}").json()["simple_mode"] is True


def test_simple_mode_chat_prompt_uses_short_plain_language(monkeypatch):
    fake = FakeClient()
    prompts = []
    original = fake.models.generate_content
    def capture(**kwargs):
        if "Answer the reader" in str(kwargs["contents"]):
            prompts.append(kwargs["contents"])
        return original(**kwargs)
    fake.models.generate_content = capture
    monkeypatch.setattr(services, "_client", lambda: fake)
    answer, citations = services.answer_question("What is the deadline?", [DocumentPage(page_number=2, text=PAGE_TWO)], [], "en", True)
    assert answer == "The deadline is 30 June 2026."
    assert citations == [{"page": 2, "quote": "Application deadline: 30 June 2026."}]
    assert "very short sentences and familiar words" in prompts[0]


def test_unsupported_chat_answer_uses_the_selected_language(monkeypatch):
    fake = FakeClient()
    fake.models.generate_content = lambda **_: type("Response", (), {"text": ChatOutput(answer="The document doesn't say.", citations=[]).model_dump_json()})()
    monkeypatch.setattr(services, "_client", lambda: fake)
    answer, citations = services.answer_question("What is the deadline?", [DocumentPage(page_number=2, text=PAGE_TWO)], [], "hi")
    assert answer == "दस्तावेज़ में यह नहीं बताया गया है।"
    assert citations == []


def test_delete_all_removes_owned_records_and_files_but_preserves_other_session(app_client):
    client, Session, upload_directory = app_client
    first = upload_and_analyze(client)
    second = upload_and_analyze(client)
    chat = client.post(f"/api/v1/documents/{first['id']}/chat", json={"question": "What is the deadline?"})
    assert chat.status_code == 200
    task = first["checklist"][0]
    assert client.patch(f"/api/v1/checklist/{task['id']}", json={"completed": True}).status_code == 200
    with Session() as db:
        owned_keys = [db.query(Document).filter_by(id=item["id"]).one().storage_key for item in (first, second)]
    with TestClient(main.app) as other_browser:
        other_browser.post("/api/v1/session")
        other = upload_and_analyze(other_browser)
        deleted = client.delete("/api/v1/documents")
        assert deleted.status_code == 200, deleted.text
        assert deleted.json() == {"deleted_count": 2}
        assert client.get("/api/v1/documents").json() == []
        assert len(other_browser.get("/api/v1/documents").json()) == 1
        assert other_browser.get(f"/api/v1/documents/{other['id']}").status_code == 200
    assert all(not (upload_directory / key).exists() for key in owned_keys)
    with Session() as db:
        assert db.query(Document).count() == 1
        assert db.query(Document).filter_by(id=other["id"]).count() == 1
        assert db.query(DocumentPage).filter(DocumentPage.document_id.in_([first["id"], second["id"]])).count() == 0
        assert db.query(ChecklistItem).filter(ChecklistItem.document_id.in_([first["id"], second["id"]])).count() == 0
        assert db.query(ChatMessage).filter(ChatMessage.document_id.in_([first["id"], second["id"]])).count() == 0


def test_delete_all_reports_incomplete_when_private_file_cleanup_fails(app_client, monkeypatch):
    client, Session, upload_directory = app_client
    document = upload_and_analyze(client)
    with Session() as db:
        storage_key = db.query(Document).filter_by(id=document["id"]).one().storage_key
    original_unlink = Path.unlink
    def fail_quarantine_cleanup(path, *args, **kwargs):
        if path.name.startswith(".deleting-"):
            raise OSError("synthetic cleanup failure")
        return original_unlink(path, *args, **kwargs)
    monkeypatch.setattr(Path, "unlink", fail_quarantine_cleanup)
    response = client.delete("/api/v1/documents")
    assert response.status_code == 500
    assert "not reported as complete" in response.json()["detail"]
    assert not (upload_directory / storage_key).exists()
    assert len(list(upload_directory.glob(".deleting-*"))) == 1
    with Session() as db:
        assert db.query(Document).count() == 0
        assert db.query(DocumentPage).count() == 0
        assert db.query(ChecklistItem).count() == 0


def test_existing_database_migration_is_additive_and_preserves_records(tmp_path):
    from sqlalchemy import create_engine, inspect, text
    from backend.app.migrations import migrate_database
    engine = create_engine(f"sqlite:///{tmp_path / 'legacy.db'}")
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE documents (id VARCHAR(36) PRIMARY KEY)"))
        connection.execute(text("INSERT INTO documents (id) VALUES ('existing-record')"))
    migrate_database(engine)
    columns = {column["name"] for column in inspect(engine).get_columns("documents")}
    assert {"simple_mode", "consented_at", "consent_policy_version"}.issubset(columns)
    with engine.connect() as connection:
        assert connection.execute(text("SELECT id FROM documents")).scalar_one() == "existing-record"
    engine.dispose()


def synthetic_wav() -> bytes:
    output = io.BytesIO()
    with wave.open(output, "wb") as writer:
        writer.setnchannels(1)
        writer.setsampwidth(2)
        writer.setframerate(24_000)
        writer.writeframes(b"\x01\x00" * 24)
    return output.getvalue()


class FakeTtsInteractions:
    def __init__(self, calls):
        self.calls = calls

    def create(self, **kwargs):
        self.calls.append(kwargs)
        return type("Interaction", (), {"output_audio": type("Audio", (), {"data": base64.b64encode(synthetic_wav()).decode("ascii")})()})()


class FakeTtsClient:
    def __init__(self, calls):
        self.interactions = FakeTtsInteractions(calls)

    def close(self):
        pass


def configure_fake_tts(monkeypatch):
    calls = []
    monkeypatch.setattr(narration.get_settings(), "gemini_api_key", "test-key-for-unit-tests")
    monkeypatch.setattr(narration.genai, "Client", lambda **_: FakeTtsClient(calls))
    return calls


def test_narration_splits_only_at_sentences_and_preserves_every_character():
    text = "First sentence has dates: 30 June 2026.\n\nदूसरा वाक्य पूरा है। Third sentence ends here!"
    chunks = narration.split_transcript(text, max_chars=35)
    assert len(chunks) > 1
    assert "".join(chunks) == text
    assert chunks[0].endswith(".")
    assert any(chunk.endswith("।") for chunk in chunks)


def test_long_narration_generates_in_ordered_chunks_and_combines_wav(tmp_path):
    calls = []
    transcript = "".join(f"Paragraph {index}. This is a complete sentence with a date, 30 June 2026.\n\n" for index in range(140))
    expected_chunks = narration.split_transcript(transcript)
    audio, cached, chunk_count = narration.generate_narration(
        root=tmp_path,
        owner_id="synthetic-session",
        document_id="synthetic-document",
        language="en",
        transcript=transcript,
        client_factory=lambda: FakeTtsClient(calls),
    )
    spoken_chunks = [call["input"][0]["content"][0]["text"] for call in calls]
    assert len(spoken_chunks) == len(expected_chunks) == chunk_count
    assert "".join(spoken_chunks) == transcript
    assert [call["generation_config"]["speech_config"] for call in calls] == [[{"voice": "Charon"}]] * chunk_count
    assert len({call["input"][0]["content"][0]["annotations"][0]["style"] for call in calls}) == 1
    with wave.open(io.BytesIO(audio), "rb") as reader:
        assert reader.getnframes() == 24 * chunk_count
    assert not cached


def test_failed_audio_chunk_gets_one_real_retry(tmp_path):
    calls = []

    class IntermittentInteractions:
        def create(self, **kwargs):
            calls.append(kwargs)
            if len(calls) == 1:
                error = RuntimeError("synthetic transient failure")
                error.status_code = 503
                raise error
            audio = base64.b64encode(synthetic_wav()).decode("ascii")
            return type("Interaction", (), {"output_audio": type("Audio", (), {"data": audio})()})()

    class IntermittentClient:
        interactions = IntermittentInteractions()
        def close(self):
            pass

    audio, cached, chunks = narration.generate_narration(
        root=tmp_path, owner_id="synthetic-session", document_id="synthetic-document", language="en",
        transcript="A short complete sentence.", client_factory=IntermittentClient,
    )
    assert audio.startswith(b"RIFF")
    assert not cached and chunks == 1
    assert len(calls) == 2


def test_interactions_audio_requires_real_wav_audio():
    audio = synthetic_wav()
    parsed = narration._interaction_audio(type("Interaction", (), {"output_audio": type("Audio", (), {"data": base64.b64encode(audio).decode("ascii")})()})())
    assert parsed == audio
    with pytest.raises(narration.NarrationError, match="valid WAV"):
        narration._interaction_audio(type("Interaction", (), {"output_audio": type("Audio", (), {"data": base64.b64encode(b"not audio").decode("ascii")})()})())


def test_narration_endpoint_uses_exact_selected_explanation_and_caches_wav(app_client, monkeypatch):
    client, _, upload_directory = app_client
    calls = configure_fake_tts(monkeypatch)
    document = upload_and_analyze(client)
    transcript = document["analysis"]["explanation"]
    payload = {"language": "en", "voice": "Charon", "style": "documentary", "simple_mode": False}
    first = client.post(f"/api/v1/documents/{document['id']}/narration", json=payload)
    assert first.status_code == 200, first.text
    assert first.headers["content-type"].startswith("audio/wav")
    assert first.content.startswith(b"RIFF") and first.content[8:12] == b"WAVE"
    assert first.headers["x-narration-cache"] == "miss"
    assert first.headers["x-narration-chunk-count"] == "1"
    speech_input = calls[0]["input"][0]["content"][0]
    assert speech_input["text"] == transcript
    assert "professional educational documentary narrator" in speech_input["annotations"][0]["style"]
    assert calls[0]["generation_config"]["speech_config"] == [{"voice": "Charon"}]

    cached = client.post(f"/api/v1/documents/{document['id']}/narration", json=payload)
    assert cached.status_code == 200
    assert cached.headers["x-narration-cache"] == "hit"
    assert cached.content == first.content
    assert len(calls) == 1
    assert list((upload_directory / ".narration-cache").rglob("*.wav"))


@pytest.mark.parametrize(("language", "style_fragment"), [("en", "Indian English"), ("hi", "Indian Hindi"), ("mr", "Marathi pronunciation")])
def test_narration_supports_each_selected_language(app_client, monkeypatch, language, style_fragment):
    client, _, _ = app_client
    calls = configure_fake_tts(monkeypatch)
    document = upload_and_analyze(client)
    if language != "en":
        translated = client.post(f"/api/v1/documents/{document['id']}/language", json={"language": language})
        assert translated.status_code == 200, translated.text
    response = client.post(f"/api/v1/documents/{document['id']}/narration", json={
        "language": language, "voice": "Charon", "style": "documentary", "simple_mode": False,
    })
    assert response.status_code == 200, response.text
    assert response.content.startswith(b"RIFF")
    speech_input = calls[0]["input"][0]["content"][0]
    assert speech_input["text"]
    assert style_fragment in speech_input["annotations"][0]["style"]
    assert calls[0]["generation_config"]["speech_config"] == [{"voice": "Charon"}]


def test_narration_rejects_non_charon_voice(app_client):
    client, _, _ = app_client
    document = upload_and_analyze(client)
    response = client.post(f"/api/v1/documents/{document['id']}/narration", json={
        "language": "en", "voice": "Rasalgethi", "style": "documentary", "simple_mode": False,
    })
    assert response.status_code == 422


def test_narration_is_session_scoped_and_reads_saved_assistant_answers(app_client, monkeypatch):
    client, _, _ = app_client
    configure_fake_tts(monkeypatch)
    document = upload_and_analyze(client)
    answer = client.post(f"/api/v1/documents/{document['id']}/chat", json={"question": "What is the deadline?"}).json()
    payload = {"language": "en", "voice": "Charon", "style": "documentary", "simple_mode": False, "message_id": answer["id"]}
    response = client.post(f"/api/v1/documents/{document['id']}/narration", json=payload)
    assert response.status_code == 200, response.text

    with TestClient(main.app) as other_browser:
        other_browser.post("/api/v1/session")
        assert other_browser.post(f"/api/v1/documents/{document['id']}/narration", json=payload).status_code == 404


def test_narration_without_key_returns_a_retryable_backend_error(app_client, monkeypatch):
    client, _, upload_directory = app_client
    document = upload_and_analyze(client)
    monkeypatch.setattr(narration.get_settings(), "gemini_api_key", "")
    response = client.post(f"/api/v1/documents/{document['id']}/narration", json={
        "language": "en", "voice": "Charon", "style": "documentary", "simple_mode": False,
    })
    assert response.status_code == 503
    assert "Configure GEMINI_API_KEY" in response.json()["detail"]
    assert not (upload_directory / ".narration-cache").exists()


def test_deleting_document_removes_its_cached_narration(app_client, monkeypatch):
    client, _, upload_directory = app_client
    configure_fake_tts(monkeypatch)
    document = upload_and_analyze(client)
    payload = {"language": "en", "voice": "Charon", "style": "documentary", "simple_mode": False}
    generated = client.post(f"/api/v1/documents/{document['id']}/narration", json=payload)
    assert generated.status_code == 200
    assert list((upload_directory / ".narration-cache").rglob("*.wav"))
    deleted = client.delete(f"/api/v1/documents/{document['id']}")
    assert deleted.status_code == 204
    assert not list((upload_directory / ".narration-cache").rglob("*.wav"))


def test_direct_blob_upload_requires_consent_and_verifies_the_owned_file(app_client, monkeypatch):
    client, _, _ = app_client
    monkeypatch.setattr(main.settings, "storage_backend", "vercel_blob")
    pdf_bytes = create_pdf()

    rejected = client.post("/api/v1/documents/upload-intents", json={
        "filename": "synthetic-notice.pdf", "media_type": "application/pdf", "file_size": len(pdf_bytes), "consent": False,
    })
    assert rejected.status_code == 400
    assert client.get("/api/v1/documents").json() == []

    created = client.post("/api/v1/documents/upload-intents", json={
        "filename": "synthetic-notice.pdf", "media_type": "application/pdf", "file_size": len(pdf_bytes), "consent": True,
    })
    assert created.status_code == 201
    intent = created.json()
    assert intent["pathname"] == f"documents/{intent['id']}.pdf"

    wrong_path = client.post(f"/api/v1/documents/{intent['id']}/upload-token", json={"pathname": "documents/another.pdf"})
    assert wrong_path.status_code == 403
    authorized = client.post(f"/api/v1/documents/{intent['id']}/upload-token", json={"pathname": intent["pathname"]})
    assert authorized.status_code == 200
    assert authorized.json() == {"media_type": "application/pdf", "file_size": len(pdf_bytes)}

    monkeypatch.setattr(main, "inspect_document", lambda storage_key: (len(pdf_bytes), "application/pdf"))
    monkeypatch.setattr(main, "read_document", lambda root, storage_key: pdf_bytes)
    completed = client.post(f"/api/v1/documents/{intent['id']}/complete-upload")
    assert completed.status_code == 200, completed.text
    assert completed.json()["status"] == "uploaded"


def test_direct_blob_delete_all_stages_only_the_current_session_files(app_client, monkeypatch):
    client, _, _ = app_client
    monkeypatch.setattr(main.settings, "storage_backend", "vercel_blob")
    pdf_size = len(create_pdf())
    first = client.post("/api/v1/documents/upload-intents", json={
        "filename": "first.pdf", "media_type": "application/pdf", "file_size": pdf_size, "consent": True,
    }).json()

    staged = []
    removed = []
    monkeypatch.setattr(main, "stage_blob_for_deletion", lambda source, target: staged.append((source, target)))
    monkeypatch.setattr(main, "delete_blob", lambda key: removed.append(key))

    with TestClient(main.app) as other:
        other.post("/api/v1/session")
        second = other.post("/api/v1/documents/upload-intents", json={
            "filename": "second.pdf", "media_type": "application/pdf", "file_size": pdf_size, "consent": True,
        }).json()

        response = client.delete("/api/v1/documents")
        assert response.status_code == 200
        assert response.json() == {"deleted_count": 1}
        assert staged[0][0] == first["pathname"]
        assert second["pathname"] not in [source for source, _ in staged]
        assert first["pathname"] in removed
        remaining = other.get("/api/v1/documents").json()
        assert [item["filename"] for item in remaining] == ["second.pdf"]
