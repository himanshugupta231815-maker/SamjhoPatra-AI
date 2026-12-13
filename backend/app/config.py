from functools import lru_cache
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

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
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
