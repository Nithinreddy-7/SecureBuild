import os
from pathlib import Path
from dotenv import load_dotenv
from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(_BACKEND_DIR / ".env", override=False)
load_dotenv(_BACKEND_DIR.parent / ".env", override=False)


class Settings(BaseSettings):
    PROJECT_NAME: str = "SecureBuild"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Use SQLite for easy local development
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./securebuild.db")
    
    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
