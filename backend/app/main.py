from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

import pymupdf as fitz
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from sqlalchemy.orm import Session

from .config import get_settings
from .database import Base, engine, get_db
from .migrations import migrate_database
from .models import ChatMessage, ChecklistItem, Document
from .schemas import ChatReply, ChatRequest, ChecklistItemOut, ChecklistUpdate, ConsentRequest, DocumentOut, LanguageRequest, NarrationRequest, PreferencesRequest, UploadIntentRequest, UploadTokenRequest
from .narration import NarrationError, delete_document_cache, generate_narration
from .services import analyze_document, answer_question, translate_analysis
from .storage import StorageError, delete_blob, inspect_document, read_document, save_document, stage_blob_for_deletion

Base.metadata.create_all(bind=engine)
migrate_database(engine)
settings = get_settings()
app = FastAPI(title="SamjhoPatra AI API", version="1.0.0", description="Private document understanding API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.frontend_url.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
    expose_headers=["X-Narration-Cache", "X-Narration-Chunk-Count"],
)
app.add_middleware(
    SessionMiddleware,
    secret_key=settings.session_secret,
    session_cookie="samjho_session",
    max_age=60 * 60 * 24 * 30,
    same_site="none" if settings.frontend_url.startswith("https://") else "lax",
    https_only=settings.frontend_url.startswith("https://"),
)

ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
CONSENT_POLICY_VERSION = "2026-12-13"


def current_owner(request: Request) -> str:
    owner_id = request.session.get("owner_id")
    if not owner_id:
        raise HTTPException(status_code=401, detail="Start a browser session before accessing documents.")
    return owner_id


def get_owned_document(db: Session, document_id: str, owner_id: str) -> Document:
    document = db.query(Document).filter_by(id=document_id, owner_id=owner_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found.")
    return document


def document_out(document: Document) -> DocumentOut:
    return DocumentOut(
        id=document.id,
        filename=document.filename,
        media_type=document.media_type,
        file_size=document.file_size,
        category=document.category,
        status=document.status,
        error_message=document.error_message,
        language=document.language,
        simple_mode=document.simple_mode,
        consented_at=document.consented_at,
        analysis=document.analysis,
        created_at=document.created_at,
        page_count=len(document.pages),
        checklist=[ChecklistItemOut.model_validate(item) for item in sorted(document.checklist, key=lambda item: item.order_index)],
    )


def _validate_file(filename: str, data: bytes, claimed_type: str) -> tuple[str, str]:
    safe_name, media_type = _validate_upload_metadata(filename, len(data), claimed_type)
    if not data:
        raise HTTPException(status_code=400, detail="The selected file is empty.")
    if media_type == "application/pdf":
        if not data.startswith(b"%PDF-"):
            raise HTTPException(status_code=415, detail="This file is not a valid PDF.")
        try:
            pdf = fitz.open(stream=data, filetype="pdf")
            if pdf.page_count < 1 or pdf.page_count > 60:
                raise HTTPException(status_code=413, detail="PDFs must contain between 1 and 60 pages.")
        except HTTPException:
            raise
        except Exception as error:
            raise HTTPException(status_code=415, detail="The PDF could not be opened.") from error
    else:
        signatures = {
            "image/jpeg": data.startswith(b"\xff\xd8\xff"),
            "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
            "image/webp": len(data) > 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP",
        }
        if not signatures[media_type]:
            raise HTTPException(status_code=415, detail="The image content does not match its file type.")
    return safe_name, media_type


def _validate_upload_metadata(filename: str, size: int, claimed_type: str) -> tuple[str, str]:
    safe_name = Path(filename.replace("\\", "/")).name[:255]
    suffix = Path(safe_name).suffix.lower()
    media_type = ALLOWED_TYPES.get(suffix)
    if not media_type:
        raise HTTPException(status_code=415, detail="Choose a PDF, JPG, JPEG, PNG, or WEBP document.")
    if claimed_type and claimed_type not in {media_type, "application/octet-stream"}:
        raise HTTPException(status_code=415, detail="The selected file type does not match its extension.")
    if size <= 0:
        raise HTTPException(status_code=400, detail="The selected file is empty.")
    if size > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Files must be 15 MB or smaller.")
    return safe_name, media_type


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.exec_driver_sql("SELECT 1")
        database_ok = True
    except Exception:
        database_ok = False
    return {
        "status": "ok" if database_ok else "error",
        "ai_configured": bool(settings.gemini_api_key.strip()),
        "database_configured": database_ok,
        "persistent_file_storage": settings.uses_vercel_blob if settings.is_vercel_runtime else True,
    }


@app.post("/api/v1/session", status_code=204)
def create_session(request: Request):
    if not request.session.get("owner_id"):
        request.session["owner_id"] = uuid4().hex
    return None


@app.post("/api/v1/documents", response_model=DocumentOut, status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    consent: bool = Form(...),
    owner_id: str = Depends(current_owner),
    db: Session = Depends(get_db),
):
    if settings.uses_vercel_blob:
        raise HTTPException(status_code=400, detail="Use the secure direct-upload flow for this deployment.")
    if consent is not True:
        raise HTTPException(status_code=400, detail="Consent is required before uploading a document.")
    data = await file.read(settings.max_upload_bytes + 1)
    filename, media_type = _validate_file(file.filename or "document", data, file.content_type or "")
    storage_key = f"{uuid4().hex}{Path(filename).suffix.lower()}"
    try:
        save_document(settings.upload_directory, storage_key, data, media_type)
    except StorageError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    document = Document(
        owner_id=owner_id,
        filename=filename,
        media_type=media_type,
        file_size=len(data),
        storage_key=storage_key,
        status="uploaded",
        consented_at=datetime.now(timezone.utc),
        consent_policy_version=CONSENT_POLICY_VERSION,
    )
    db.add(document)
    try:
        db.commit()
        db.refresh(document)
    except Exception:
        db.rollback()
        (settings.upload_directory / storage_key).unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="The document could not be saved.")
    return document_out(document)


@app.post("/api/v1/documents/upload-intents", status_code=201)
def create_upload_intent(body: UploadIntentRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    if not settings.uses_vercel_blob:
        raise HTTPException(status_code=404, detail="Direct upload is available only in the production storage environment.")
    if body.consent is not True:
        raise HTTPException(status_code=400, detail="Consent is required before uploading a document.")
    filename, media_type = _validate_upload_metadata(body.filename, body.file_size, body.media_type)
    document_id = str(uuid4())
    storage_key = f"documents/{document_id}{Path(filename).suffix.lower()}"
    document = Document(
        id=document_id,
        owner_id=owner_id,
        filename=filename,
        media_type=media_type,
        file_size=body.file_size,
        storage_key=storage_key,
        status="uploading",
        consented_at=datetime.now(timezone.utc),
        consent_policy_version=CONSENT_POLICY_VERSION,
    )
    db.add(document)
    try:
        db.commit()
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=503, detail="The upload could not be prepared. Please retry.") from error
    return {"id": document.id, "pathname": storage_key, "filename": filename, "media_type": media_type, "file_size": body.file_size}


@app.post("/api/v1/documents/{document_id}/upload-token")
def authorize_direct_upload(document_id: str, body: UploadTokenRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    if not settings.uses_vercel_blob:
        raise HTTPException(status_code=404, detail="Direct upload is available only in the production storage environment.")
    document = get_owned_document(db, document_id, owner_id)
    if document.status != "uploading" or not document.consented_at:
        raise HTTPException(status_code=409, detail="This upload is no longer available.")
    if body.pathname != document.storage_key:
        raise HTTPException(status_code=403, detail="The upload path does not match this document.")
    return {"media_type": document.media_type, "file_size": document.file_size}


@app.post("/api/v1/documents/{document_id}/complete-upload", response_model=DocumentOut)
def complete_direct_upload(document_id: str, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    if not settings.uses_vercel_blob:
        raise HTTPException(status_code=404, detail="Direct upload is available only in the production storage environment.")
    document = get_owned_document(db, document_id, owner_id)
    if document.status != "uploading" or not document.consented_at:
        raise HTTPException(status_code=409, detail="This upload is no longer available.")
    try:
        size, media_type = inspect_document(document.storage_key)
        if size != document.file_size or media_type not in {document.media_type, "application/octet-stream"}:
            raise HTTPException(status_code=415, detail="The uploaded file does not match the selected document type or size.")
        data = read_document(settings.upload_directory, document.storage_key)
        _validate_file(document.filename, data, media_type or document.media_type)
    except StorageError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except HTTPException:
        raise
    document.status = "uploaded"
    db.commit()
    return document_out(get_owned_document(db, document_id, owner_id))


@app.get("/api/v1/documents", response_model=list[DocumentOut])
def list_documents(owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    documents = db.query(Document).filter_by(owner_id=owner_id).order_by(Document.created_at.desc()).all()
    return [document_out(document) for document in documents]


@app.get("/api/v1/documents/{document_id}", response_model=DocumentOut)
def get_document(document_id: str, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    return document_out(get_owned_document(db, document_id, owner_id))


@app.post("/api/v1/documents/{document_id}/analyze", response_model=DocumentOut)
def run_analysis(document_id: str, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if not document.consented_at:
        raise HTTPException(status_code=403, detail="Confirm document-processing consent before analysis.")
    if document.status == "processing":
        raise HTTPException(status_code=409, detail="This document is already being processed.")
    document.status = "processing"
    document.error_message = None
    db.commit()
    try:
        analyze_document(db, document)
    except Exception as error:
        db.rollback()
        document = get_owned_document(db, document_id, owner_id)
        document.status = "failed"
        message = str(error) if isinstance(error, (ValueError, RuntimeError)) else "Document processing failed. Check the backend configuration and try again."
        document.error_message = message[:500]
        db.commit()
        raise HTTPException(status_code=422 if isinstance(error, ValueError) else 503, detail=message)
    return document_out(get_owned_document(db, document_id, owner_id))


@app.post("/api/v1/documents/{document_id}/consent", response_model=DocumentOut)
def record_document_consent(document_id: str, body: ConsentRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if body.consent is not True:
        raise HTTPException(status_code=400, detail="Consent is required before document processing.")
    document.consented_at = datetime.now(timezone.utc)
    document.consent_policy_version = CONSENT_POLICY_VERSION
    db.commit()
    return document_out(get_owned_document(db, document_id, owner_id))


@app.get("/api/v1/documents/{document_id}/analysis", response_model=DocumentOut)
def get_analysis(document_id: str, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if document.status != "completed" or not document.analysis:
        raise HTTPException(status_code=409, detail="Analysis is not complete yet.")
    return document_out(document)


@app.post("/api/v1/documents/{document_id}/language", response_model=DocumentOut)
def set_language(document_id: str, body: LanguageRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if document.language == body.language:
        return document_out(document)
    try:
        translate_analysis(db, document, language=body.language)
        db.commit()
    except Exception as error:
        db.rollback()
        message = str(error) if isinstance(error, (ValueError, RuntimeError)) else "Translation failed. Please try again."
        raise HTTPException(status_code=422 if isinstance(error, ValueError) else 503, detail=message)
    return document_out(get_owned_document(db, document_id, owner_id))


@app.patch("/api/v1/documents/{document_id}/preferences", response_model=DocumentOut)
def set_preferences(document_id: str, body: PreferencesRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if document.simple_mode == body.simple_mode:
        return document_out(document)
    try:
        translate_analysis(db, document, simple_mode=body.simple_mode)
    except Exception as error:
        db.rollback()
        message = str(error) if isinstance(error, RuntimeError) else "Display preferences could not be applied. Please try again."
        raise HTTPException(status_code=422 if isinstance(error, ValueError) else 503, detail=message)
    document.simple_mode = body.simple_mode
    db.commit()
    return document_out(get_owned_document(db, document_id, owner_id))


@app.post("/api/v1/documents/{document_id}/chat", response_model=ChatReply)
def chat(document_id: str, body: ChatRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if document.status != "completed":
        raise HTTPException(status_code=409, detail="Analyze this document before asking questions.")
    history = db.query(ChatMessage).filter_by(document_id=document.id).order_by(ChatMessage.created_at.asc()).all()
    previous = [{"role": item.role, "content": item.content} for item in history[-8:]]
    try:
        answer, citations = answer_question(
            body.question.strip(),
            document.pages,
            previous,
            document.language,
            document.simple_mode,
            document.analysis or {},
        )
    except Exception as error:
        message = str(error) if isinstance(error, RuntimeError) else "The answer could not be generated. Please try again."
        raise HTTPException(status_code=422 if isinstance(error, ValueError) else 503, detail=message)
    user_message = ChatMessage(document_id=document.id, role="user", content=body.question.strip())
    assistant_message = ChatMessage(document_id=document.id, role="assistant", content=answer, citations=citations)
    db.add_all([user_message, assistant_message])
    db.commit()
    db.refresh(assistant_message)
    return ChatReply(
        id=assistant_message.id,
        role="assistant",
        content=assistant_message.content,
        citations=assistant_message.citations or [],
        created_at=assistant_message.created_at,
    )


@app.post("/api/v1/documents/{document_id}/narration")
def narrate_document(document_id: str, body: NarrationRequest, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    if document.status != "completed" or not document.analysis:
        raise HTTPException(status_code=409, detail="Complete document analysis before requesting narration.")
    if not document.consented_at:
        raise HTTPException(status_code=403, detail="Document-processing consent is required before narration.")
    if body.language != document.language or body.simple_mode != document.simple_mode:
        raise HTTPException(status_code=409, detail="The explanation settings changed. Refresh the document and try again.")

    if body.message_id:
        answer = db.query(ChatMessage).filter_by(
            id=body.message_id,
            document_id=document.id,
            role="assistant",
        ).first()
        if not answer:
            raise HTTPException(status_code=404, detail="Saved assistant answer not found.")
        transcript = answer.content
    else:
        transcript = (document.analysis or {}).get("explanation") or (document.analysis or {}).get("summary") or ""
    if not transcript.strip():
        raise HTTPException(status_code=409, detail="There is no completed explanation available to narrate.")

    try:
        audio, cached, chunk_count = generate_narration(
            root=settings.upload_directory,
            owner_id=owner_id,
            document_id=document.id,
            language=body.language,
            transcript=transcript,
            voice=body.voice,
            style=body.style,
            simple_mode=body.simple_mode,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except NarrationError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
    return Response(
        content=audio,
        media_type="audio/wav",
        headers={
            "Cache-Control": "private, no-store",
            "X-Narration-Cache": "hit" if cached else "miss",
            "X-Narration-Chunk-Count": str(chunk_count),
        },
    )


@app.get("/api/v1/documents/{document_id}/messages", response_model=list[ChatReply])
def get_messages(document_id: str, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    messages = db.query(ChatMessage).filter_by(document_id=document.id).order_by(ChatMessage.created_at.asc()).all()
    return [ChatReply(id=item.id, role=item.role, content=item.content, citations=item.citations or [], created_at=item.created_at) for item in messages]


@app.patch("/api/v1/checklist/{item_id}", response_model=ChecklistItemOut)
def update_checklist(item_id: str, body: ChecklistUpdate, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    item = db.query(ChecklistItem).join(Document).filter(ChecklistItem.id == item_id, Document.owner_id == owner_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Checklist item not found.")
    item.completed = body.completed
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/v1/documents/{document_id}", status_code=204)
def delete_document(document_id: str, owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    document = get_owned_document(db, document_id, owner_id)
    _delete_documents_safely(db, [document])
    return None


@app.delete("/api/v1/documents")
def delete_all_documents(owner_id: str = Depends(current_owner), db: Session = Depends(get_db)):
    documents = db.query(Document).filter_by(owner_id=owner_id).all()
    deleted_count = len(documents)
    _delete_documents_safely(db, documents)
    return {"deleted_count": deleted_count}


def _delete_documents_safely(db: Session, documents: list[Document]) -> None:
    """Stage files, commit the scoped DB deletion, then remove staged private files."""
    if not documents:
        return
    root = settings.upload_directory.resolve()
    if settings.uses_vercel_blob:
        staged_blobs: list[tuple[str, str]] = []
        try:
            for document in documents:
                if not document.storage_key.startswith("documents/"):
                    raise RuntimeError("A stored document path is invalid; deletion stopped safely.")
                quarantine_key = f"documents/.deleting-{uuid4().hex}{Path(document.filename).suffix.lower()}"
                stage_blob_for_deletion(document.storage_key, quarantine_key)
                staged_blobs.append((document.storage_key, quarantine_key))
        except Exception as error:
            for _, quarantine_key in reversed(staged_blobs):
                try:
                    delete_blob(quarantine_key)
                except StorageError:
                    pass
            raise HTTPException(status_code=500, detail="Private files could not be staged safely; no documents were deleted.") from error
        try:
            for document in documents:
                db.delete(document)
            db.commit()
        except Exception as error:
            db.rollback()
            cleanup_error = False
            for _, quarantine_key in reversed(staged_blobs):
                try:
                    delete_blob(quarantine_key)
                except StorageError:
                    cleanup_error = True
            message = "Document records could not be deleted; the operation was rolled back."
            if cleanup_error:
                message += " A private quarantine copy may need cleanup."
            raise HTTPException(status_code=500, detail=message) from error
        cleanup_failures = []
        for original_key, quarantine_key in staged_blobs:
            for key in (original_key, quarantine_key):
                try:
                    delete_blob(key)
                except StorageError:
                    cleanup_failures.append("private document file")
        for document in documents:
            try:
                delete_document_cache(root, document.owner_id, document.id)
            except (OSError, RuntimeError):
                cleanup_failures.append("narration cache")
        if cleanup_failures:
            raise HTTPException(status_code=500, detail="Document records were removed, but private-file or narration-cache cleanup did not finish. The operation is not reported as complete.")
        return

    staged: list[tuple[Path, Path]] = []
    try:
        for document in documents:
            if Path(document.storage_key).name != document.storage_key:
                raise RuntimeError("A stored document path is invalid; deletion stopped safely.")
            original = (root / document.storage_key).resolve()
            if original.parent != root:
                raise RuntimeError("A stored document path is outside private storage; deletion stopped safely.")
            if original.exists():
                quarantine = root / f".deleting-{uuid4().hex}"
                original.replace(quarantine)
                staged.append((original, quarantine))
    except Exception as error:
        for original, quarantine in reversed(staged):
            if quarantine.exists():
                quarantine.replace(original)
        raise HTTPException(status_code=500, detail="Private files could not be staged safely; no documents were deleted.") from error
    try:
        for document in documents:
            db.delete(document)
        db.commit()
    except Exception as error:
        db.rollback()
        for original, quarantine in reversed(staged):
            if quarantine.exists():
                quarantine.replace(original)
        raise HTTPException(status_code=500, detail="Document records could not be deleted; the operation was rolled back.") from error
    cleanup_failures = []
    for _, quarantine in staged:
        try:
            quarantine.unlink(missing_ok=True)
        except OSError:
            cleanup_failures.append(quarantine.name)
    for document in documents:
        try:
            delete_document_cache(root, document.owner_id, document.id)
        except (OSError, RuntimeError):
            cleanup_failures.append(f"narration cache for {document.id}")
    if cleanup_failures:
        raise HTTPException(status_code=500, detail="Document records were removed, but private-file or narration-cache cleanup did not finish. The operation is not reported as complete.")
