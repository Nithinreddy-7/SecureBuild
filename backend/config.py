import os
from pathlib import Path
from typing import List
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from dotenv import load_dotenv
from pydantic import field_validator
from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(_BACKEND_DIR / ".env", override=False)
load_dotenv(_BACKEND_DIR.parent / ".env", override=False)


def resolve_database_url(raw_override: str | None = None) -> str:
    """Resolve DATABASE_URL with Vercel serverless SQLite /tmp fallback and asyncpg normalization."""
    raw = (raw_override if raw_override is not None else os.getenv("DATABASE_URL", "")).strip()
    if not raw:
        if os.getenv("VERCEL"):
            return "sqlite+aiosqlite:////tmp/securebuild.db"
        return "sqlite+aiosqlite:///./securebuild.db"

    if raw.startswith("postgres://") or raw.startswith("postgresql://"):
        parsed = urlparse(raw)
        scheme = "postgresql+asyncpg"
        query_items = []
        for k, v in parse_qsl(parsed.query, keep_blank_values=True):
            if k == "sslmode":
                query_items.append(("ssl", v))
            elif k == "channel_binding":
                continue
            else:
                query_items.append((k, v))
        return urlunparse((scheme, parsed.netloc, parsed.path, parsed.params, urlencode(query_items), parsed.fragment))

    return raw


def get_allowed_origins() -> List[str]:
    """Build exact allowlisted CORS / OAuth origins, including active Vercel deployment hosts."""
    origins = [
        origin.strip().rstrip("/")
        for origin in os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000"
        ).split(",")
        if origin.strip()
    ]
    for vercel_env in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        host = os.getenv(vercel_env, "").strip().rstrip("/")
        if host:
            if host.startswith("http://") or host.startswith("https://"):
                candidate = host
            else:
                candidate = f"https://{host}"
            if candidate not in origins:
                origins.append(candidate)
    return origins


class Settings(BaseSettings):
    PROJECT_NAME: str = "SecureBuild"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    DATABASE_URL: str = ""

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: object) -> str:
        return resolve_database_url(str(v) if v is not None else "")

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
settings.DATABASE_URL = resolve_database_url(settings.DATABASE_URL)
