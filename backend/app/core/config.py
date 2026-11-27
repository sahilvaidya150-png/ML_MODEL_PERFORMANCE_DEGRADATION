from dataclasses import dataclass, field
from pathlib import Path
import os


def _load_env_files() -> None:
    """Load simple KEY=VALUE settings without overriding process variables."""
    for path in (
        Path(__file__).resolve().parents[3] / ".env",
        Path(__file__).resolve().parents[2] / ".env",
    ):
        if not path.exists():
            continue
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env_files()
PROJECT_ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Settings:
    app_name: str = "ML Model Performance Degradation API"
    app_version: str = "2.0.0"
    api_v1_prefix: str = "/api/v1"
    environment: str = field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    cors_origins: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            origin.strip()
            for origin in os.getenv(
                "CORS_ORIGINS",
                "http://localhost,http://127.0.0.1,http://localhost:3000,"
                "http://127.0.0.1:3000,http://localhost:8501",
            ).split(",")
            if origin.strip()
        )
    )
    log_level: str = field(default_factory=lambda: os.getenv("LOG_LEVEL", "INFO"))
    database_url: str | None = field(
        default_factory=lambda: os.getenv("DATABASE_URL") or None
    )
    model_path: Path = field(
        default_factory=lambda: PROJECT_ROOT / "artifacts" / "baseline_model.joblib"
    )
    preprocessor_path: Path = field(
        default_factory=lambda: PROJECT_ROOT / "artifacts" / "preprocessor.joblib"
    )
    feature_list_path: Path = field(
        default_factory=lambda: PROJECT_ROOT / "artifacts" / "feature_list.json"
    )
    reports_dir: Path = field(default_factory=lambda: PROJECT_ROOT / "reports")


settings = Settings()