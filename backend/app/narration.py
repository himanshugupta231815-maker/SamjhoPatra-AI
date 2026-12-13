"""Private Gemini TTS generation and short-lived, session-scoped audio caching."""

import base64
import hashlib
import io
import json
import re
import time
import wave
from pathlib import Path
from typing import Any
from uuid import uuid4

from google import genai
from google.genai import types

from .config import get_settings

TTS_MODEL = "gemini-3.8-flash-lite-tts"
TTS_CACHE_TTL_SECONDS = 24 * 60 * 60
NARRATION_CHUNK_CHARS = 4_500
DOCUMENTARY_STYLE = (
    "Speak as a professional educational documentary narrator. Use a mature, warm, naturally resonant and confident voice "
    "with a rich low-to-mid vocal register. Deliver the narration with calm authority, clear articulation, natural breathing "
    "and subtle emphasis on important facts. Maintain a measured medium-slow pace with carefully placed pauses between "
    "paragraphs and important sections. Sound polished, intelligent, engaging and trustworthy, like a professionally "
    "produced documentary explaining an important subject to a general audience. Use natural Indian English pronunciation "
    "when speaking English. Do not sound robotic, monotonous, overly cheerful, theatrical, exaggerated, like a commercial "
    "advertisement, or like an urgent news broadcast. Maintain consistent voice identity throughout the narration."
)
LANGUAGE_DIRECTIONS = {
    "en": "Speak the English transcript with natural Indian English pronunciation.",
    "hi": "Speak the Hindi transcript in clear, natural Indian Hindi with natural conversational-documentary rhythm.",
    "mr": "Speak the Marathi transcript with natural Marathi pronunciation and rhythm; do not use Hindi pronunciation.",
}


class NarrationError(RuntimeError):
    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.status_code = status_code


def split_transcript(text: str, max_chars: int = NARRATION_CHUNK_CHARS) -> list[str]:
    """Split only at sentence boundaries and preserve every source character."""
    if not text or not text.strip():
        raise ValueError("There is no explanation text available to narrate.")
    if max_chars < 1:
        raise ValueError("The narration chunk size must be positive.")
    if len(text) <= max_chars:
        return [text]

    # End boundaries include the sentence punctuation. Paragraph breaks are
    # additional safe boundaries when a paragraph has no terminal punctuation.
    boundary_pattern = re.compile(r"[.!?।॥][\"'”’)]*(?=\s|$)|\n[ \t]*\n")
    boundaries = [match.end() for match in boundary_pattern.finditer(text)]
    if not boundaries or boundaries[-1] != len(text):
        boundaries.append(len(text))

    chunks: list[str] = []
    start = 0
    while start < len(text):
        limit = start + max_chars
        candidates = [position for position in boundaries if position > start]
        within_limit = [position for position in candidates if position <= limit]
        end = within_limit[-1] if within_limit else (candidates[0] if candidates else len(text))
        chunks.append(text[start:end])
        start = end
    if "".join(chunks) != text:
        raise RuntimeError("The narration transcript could not be split without losing text.")
    return chunks


def _cache_location(root: Path, owner_id: str, document_id: str, cache_key: str) -> Path:
    owner_hash = hashlib.sha256(owner_id.encode("utf-8")).hexdigest()
    cache_root = (root.resolve() / ".narration-cache").resolve()
    target = (cache_root / owner_hash / document_id / f"{cache_key}.wav").resolve()
    if not target.is_relative_to(cache_root):
        raise RuntimeError("The narration cache path is invalid.")
    return target


def _make_cache_key(document_id: str, language: str, transcript: str, voice: str, style: str, simple_mode: bool) -> str:
    material = json.dumps(
        [document_id, language, transcript, voice, style, bool(simple_mode), TTS_MODEL],
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(material).hexdigest()


def _interaction_audio(response: Any) -> bytes:
    """Read a WAV from either the SDK's audio field or typed output blocks."""
    candidates: list[Any] = [getattr(response, "output_audio", None)]
    candidates.extend(getattr(response, "output", []) or [])
    candidates.extend(getattr(response, "outputs", []) or [])
    for candidate in candidates:
        if candidate is None:
            continue
        kind = candidate.get("type") if isinstance(candidate, dict) else getattr(candidate, "type", None)
        if kind and kind not in {"audio", "output_audio"}:
            continue
        data = candidate.get("data") if isinstance(candidate, dict) else getattr(candidate, "data", None)
        if data is None:
            continue
        if isinstance(data, bytes):
            audio = data
        elif isinstance(data, str):
            try:
                audio = base64.b64decode(data, validate=True)
            except (ValueError, base64.binascii.Error) as error:
                raise NarrationError("Gemini returned audio in an unreadable format.", 502) from error
        else:
            continue
        if audio.startswith(b"RIFF") and audio[8:12] == b"WAVE":
            return audio
        raise NarrationError("Gemini did not return a valid WAV audio response.", 502)
    raise NarrationError("Gemini did not return generated audio. Please try again.", 502)


def _generate_chunk(client: Any, text: str, language: str, voice: str) -> bytes:
    style = f"{DOCUMENTARY_STYLE} {LANGUAGE_DIRECTIONS[language]}"
    response = client.interactions.create(
        model=TTS_MODEL,
        input=[{
            "type": "user_input",
            "content": [{
                "type": "text",
                "text": text,
                "annotations": [{"type": "speech_metadata", "style": style}],
            }],
        }],
        response_format={"type": "audio"},
        generation_config={"speech_config": [{"voice": voice}]},
    )
    return _interaction_audio(response)


def _combine_wav(chunks: list[bytes]) -> bytes:
    if not chunks:
        raise NarrationError("Gemini returned no narration audio.", 502)
    frames: list[bytes] = []
    params: tuple[int, int, int, int, int, str] | None = None
    for audio in chunks:
        try:
            with wave.open(io.BytesIO(audio), "rb") as reader:
                current = reader.getparams()
                current_params = (current.nchannels, current.sampwidth, current.framerate, current.nframes, current.comptype, current.compname)
                if params is None:
                    params = current_params
                elif current_params[:3] != params[:3] or current_params[4:] != params[4:]:
                    raise NarrationError("Gemini returned audio chunks with incompatible formats.", 502)
                frames.append(reader.readframes(current.nframes))
        except (wave.Error, EOFError) as error:
            raise NarrationError("Gemini returned a WAV file that could not be decoded.", 502) from error
    assert params is not None
    result = io.BytesIO()
    with wave.open(result, "wb") as writer:
        writer.setnchannels(params[0])
        writer.setsampwidth(params[1])
        writer.setframerate(params[2])
        writer.setcomptype(params[4], params[5])
        writer.writeframes(b"".join(frames))
    return result.getvalue()


def _tts_client() -> Any:
    key = get_settings().gemini_api_key.strip()
    if not key:
        raise NarrationError("Documentary narration is unavailable. Configure GEMINI_API_KEY in the backend environment.", 503)
    try:
        return genai.Client(api_key=key, http_options=types.HttpOptions(api_version="v1beta"))
    except Exception as error:
        raise NarrationError("The Gemini narration service could not be initialized.", 503) from error


def _provider_error(error: Exception) -> NarrationError:
    status = getattr(error, "status_code", None) or getattr(error, "code", None)
    if status == 429:
        return NarrationError("Gemini narration is temporarily rate limited or out of quota. Please retry later.", 429)
    if status in {400, 404}:
        return NarrationError("The configured Gemini narration model is unavailable or rejected this request.", 502)
    if status in {401, 403}:
        return NarrationError("Gemini could not authorize narration. Check the backend API key and model access.", 503)
    return NarrationError("Gemini could not generate narration. Check the connection and try again.", 503)


def generate_narration(
    *, root: Path, owner_id: str, document_id: str, language: str, transcript: str,
    voice: str = "Charon", style: str = "documentary", simple_mode: bool = False,
    client_factory: Any = _tts_client,
) -> tuple[bytes, bool, int]:
    """Return (WAV, cache_hit, chunk_count); only complete WAVs enter the cache."""
    chunks = split_transcript(transcript)
    cache_key = _make_cache_key(document_id, language, transcript, voice, style, simple_mode)
    cache_path = _cache_location(root, owner_id, document_id, cache_key)
    if cache_path.is_file():
        if time.time() - cache_path.stat().st_mtime <= TTS_CACHE_TTL_SECONDS:
            audio = cache_path.read_bytes()
            if audio.startswith(b"RIFF") and audio[8:12] == b"WAVE":
                return audio, True, len(chunks)
        cache_path.unlink(missing_ok=True)

    client = client_factory()
    generated: list[bytes] = []
    try:
        for chunk in chunks:
            for attempt in range(2):
                try:
                    generated.append(_generate_chunk(client, chunk, language, voice))
                    break
                except NarrationError:
                    if attempt == 1:
                        raise
                except Exception as error:
                    if attempt == 1:
                        raise _provider_error(error) from error
                    status = getattr(error, "status_code", None) or getattr(error, "code", None)
                    if status and status < 500 and status != 429:
                        raise _provider_error(error) from error
        audio = _combine_wav(generated)
    finally:
        close = getattr(client, "close", None)
        if close:
            close()

    temporary = cache_path.with_name(f".{cache_path.name}.{uuid4().hex}.tmp")
    try:
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        temporary.write_bytes(audio)
        temporary.replace(cache_path)
    finally:
        temporary.unlink(missing_ok=True)
    return audio, False, len(chunks)


def delete_document_cache(root: Path, owner_id: str, document_id: str) -> None:
    """Remove only this owner's cache files for one document."""
    owner_hash = hashlib.sha256(owner_id.encode("utf-8")).hexdigest()
    cache_root = (root.resolve() / ".narration-cache").resolve()
    owner_root = cache_root / owner_hash
    document_root = (owner_root / document_id).resolve()
    if not document_root.is_relative_to(owner_root.resolve()):
        raise RuntimeError("The narration cache path is invalid.")
    if not document_root.exists():
        return
    for path in document_root.rglob("*"):
        if path.is_symlink() or not path.is_file():
            continue
        if path.suffix.lower() not in {".wav", ".tmp"}:
            continue
        resolved = path.resolve()
        if not resolved.is_relative_to(document_root):
            raise RuntimeError("A narration cache file is outside private storage.")
        path.unlink()
    for directory in sorted((path for path in document_root.rglob("*") if path.is_dir()), key=lambda item: len(item.parts), reverse=True):
        directory.rmdir()
    document_root.rmdir()
