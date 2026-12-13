"""Private document storage for local development and Vercel production."""

from pathlib import Path

from .config import get_settings


class StorageError(RuntimeError):
    pass


def _local_path(root: Path, storage_key: str) -> Path:
    if Path(storage_key).name != storage_key or not storage_key or storage_key in {".", ".."}:
        raise StorageError("A stored document path is invalid.")
    resolved_root = root.resolve()
    target = (resolved_root / storage_key).resolve()
    if target.parent != resolved_root:
        raise StorageError("A stored document path is outside private storage.")
    return target


def _blob_path(storage_key: str) -> str:
    if not storage_key.startswith("documents/") or ".." in Path(storage_key).parts:
        raise StorageError("A stored document path is invalid.")
    return storage_key


def _blob_sdk():
    try:
        from vercel.blob import sync as blob
    except ImportError as error:
        raise StorageError("Private Vercel Blob storage is unavailable. Install the backend requirements and connect a Blob store.") from error
    return blob


def read_document(root: Path, storage_key: str) -> bytes:
    settings = get_settings()
    if settings.uses_vercel_blob:
        try:
            return _blob_sdk().get_blob(_blob_path(storage_key), access="private").body
        except Exception as error:
            raise StorageError("The private document could not be read from Vercel Blob.") from error
    try:
        return _local_path(root, storage_key).read_bytes()
    except OSError as error:
        raise StorageError("The private document file could not be read.") from error


def save_document(root: Path, storage_key: str, content: bytes, media_type: str) -> None:
    settings = get_settings()
    if settings.uses_vercel_blob:
        try:
            _blob_sdk().put_blob(_blob_path(storage_key), content, access="private", content_type=media_type)
        except Exception as error:
            raise StorageError("The document could not be saved to private Vercel Blob storage.") from error
        return
    try:
        _local_path(root, storage_key).write_bytes(content)
    except OSError as error:
        raise StorageError("The private document file could not be saved.") from error


def inspect_document(storage_key: str) -> tuple[int, str | None]:
    try:
        metadata = _blob_sdk().head_blob(_blob_path(storage_key))
        return metadata.size, metadata.content_type
    except Exception as error:
        raise StorageError("The uploaded document could not be verified in private Vercel Blob storage.") from error


def stage_blob_for_deletion(storage_key: str, quarantine_key: str) -> None:
    blob = _blob_sdk()
    try:
        blob.copy_blob(_blob_path(storage_key), _blob_path(quarantine_key), access="private")
    except Exception as error:
        raise StorageError("Private documents could not be staged safely; no document records were deleted.") from error


def delete_blob(storage_key: str) -> None:
    try:
        _blob_sdk().delete_blob(_blob_path(storage_key))
    except Exception as error:
        raise StorageError("Private document cleanup did not finish.") from error
