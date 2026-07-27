import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    # Postgres connection. Defaults to a local docker-compose instance.
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://aivoa:aivoa@localhost:5432/aivoa_complaints",
    )
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    EXTRACTION_MODEL: str = os.getenv("EXTRACTION_MODEL", "openai/gpt-oss-20b")
    REASONING_MODEL: str = os.getenv("REASONING_MODEL", "openai/gpt-oss-20b")
    CORS_ORIGINS: list = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

settings = Settings()
