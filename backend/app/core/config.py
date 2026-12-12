from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    PROJECT_NAME: str = "DashCraft AI"

    # Database credentials as individual env vars (avoids URL-encoding
    # pitfalls when the password contains reserved characters).
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_USER: str = "postgres"
    DB_PASSWORD: str = ""
    DB_NAME: str = "dashcraft"

    CORS_ORIGINS: str = "http://localhost:5173"
    # Any local dev port, so a second Vite app on 5174 still works.
    CORS_ORIGIN_REGEX: str = r"http://(localhost|127\.0\.0\.1)(:\d+)?"
    ENCRYPTION_KEY: str = ""

    # Authentication. JWT_SECRET is optional: when empty it is derived from
    # ENCRYPTION_KEY, so a fresh install only needs one generated secret.
    JWT_SECRET: str = ""
    ACCESS_TOKEN_MINUTES: int = 15
    REFRESH_TOKEN_DAYS: int = 30
    ALLOW_REGISTRATION: bool = True
    COOKIE_SECURE: bool = False
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/auth/google/callback"
    FRONTEND_URL: str = "http://localhost:5173"

    # LLM provider configuration (LiteLLM).
    # Active development default is Groq (free API tier). Ollama is a
    # supported-but-inactive local alternative; only its provider/model
    # naming is wired up. No local model is installed or tested yet.
    LLM_PROVIDER: str = "groq"
    LLM_MODEL: str = "openai/gpt-oss-120b"
    GROQ_API_KEY: str = ""
    OLLAMA_BASE_URL: str = "http://localhost:11434"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
