from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "comp_application_api"
    database_url: str = "postgresql://postgres:postgres@localhost:5432/app"
    auth0_domain: str = ""
    auth0_audience: str = ""
    auth0_roles_claim: str = "https://bnts.example/roles"
    redis_url: str = "redis://localhost:6379/0"
    market_data_provider: str = ""
    market_data_api_key: str = ""
    market_data_stale_after_minutes: int = 30


settings = Settings()
