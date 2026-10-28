import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SecureBuild"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Use SQLite for easy local development
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./securebuild.db")
    
    class Config:
        env_file = ".env"

settings = Settings()
