from functools import lru_cache
import os
from pathlib import Path
import secrets

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_translation_model: str = "gemini-3.1-flash-lite"
    gemini_thinking_level: str = "MINIMAL"
    database_url: str = "sqlite:///./samjhopatra.db"
    frontend_url: str = "http://localhost:3000"
    upload_directory: Path = Path("./private_uploads")
    max_upload_bytes: int = 15 * 1024 * 1024
    session_secret: str = ""
    storage_backend: str = "filesystem"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    @property
    def is_vercel_runtime(self) -> bool:
        return bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))

    @property
    def uses_vercel_blob(self) -> bool:
        return self.is_vercel_runtime or self.storage_backend == "vercel_blob"


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if settings.is_vercel_runtime:
        if not os.getenv("DATABASE_URL") and settings.database_url.startswith("sqlite"):
            raise ValueError("Set DATABASE_URL to a persistent PostgreSQL database before deploying this backend on Vercel.")
        if settings.database_url.startswith("sqlite"):
            raise ValueError("SQLite cannot persist data across Vercel function instances. Configure DATABASE_URL with PostgreSQL.")
        if settings.session_secret.strip().lower() in {"", "changeme", "replace-me", "generate-a-long-random-value-for-deployment"}:
            raise ValueError("Set a stable SESSION_SECRET in the Vercel Production environment.")
        if not os.getenv("BLOB_READ_WRITE_TOKEN"):
            raise ValueError("Connect a private Vercel Blob store and enable BLOB_READ_WRITE_TOKEN for this project.")
        settings.storage_backend = "vercel_blob"
        if not os.getenv("UPLOAD_DIRECTORY"):
            settings.upload_directory = Path("/tmp/samjhopatra-ai")
        if not settings.frontend_url or settings.frontend_url == "http://localhost:3000":
            host = os.getenv("VERCEL_PROJECT_PRODUCTION_URL") or os.getenv("VERCEL_URL") or "samjhopatra-ai.vercel.app"
            settings.frontend_url = host if host.startswith("http") else f"https://{host}"
    elif not settings.frontend_url:
        settings.frontend_url = "http://localhost:3000"

    is_placeholder = settings.session_secret.strip().lower() in {"", "changeme", "replace-me", "generate-a-long-random-value-for-deployment"}
    settings.upload_directory.mkdir(parents=True, exist_ok=True)
    if is_placeholder:
        if any(origin.strip().startswith("https://") for origin in settings.frontend_url.split(",")):
            raise ValueError("Set SESSION_SECRET to a persistent random value for HTTPS deployment.")
        local_secret_path = settings.upload_directory / ".session-secret"
        if local_secret_path.exists():
            settings.session_secret = local_secret_path.read_text(encoding="utf-8").strip()
        else:
            settings.session_secret = secrets.token_urlsafe(48)
            local_secret_path.write_text(settings.session_secret, encoding="utf-8")
    return settings
