import json
import logging
from pathlib import Path
from typing import Any

import joblib

logger = logging.getLogger(__name__)


class ArtifactLoadError(RuntimeError):
    pass


class MLArtifactService:
    """Loads and exposes the saved baseline model and preprocessing artifacts."""

    def __init__(
        self,
        model_path: Path,
        preprocessor_path: Path,
        feature_list_path: Path,
    ) -> None:
        self.model_path = model_path
        self.preprocessor_path = preprocessor_path
        self.feature_list_path = feature_list_path
        self.model: Any | None = None
        self.preprocessor: Any | None = None
        self.feature_list: dict[str, list[str]] = {}
        self.load_error: str | None = None

    def load(self) -> None:
        missing = [
            str(path)
            for path in (self.model_path, self.preprocessor_path, self.feature_list_path)
            if not path.is_file()
        ]
        if missing:
            self.load_error = "Missing ML artifact(s): " + ", ".join(missing)
            logger.error(self.load_error)
            return

        try:
            self.model = joblib.load(self.model_path)
            self.preprocessor = joblib.load(self.preprocessor_path)
            with self.feature_list_path.open("r", encoding="utf-8") as handle:
                payload = json.load(handle)
            features = payload.get("features")
            if not isinstance(features, list) or not features:
                raise ValueError("feature_list.json does not contain a non-empty features list")
            self.feature_list = payload
            self.load_error = None
            logger.info("Loaded ML artifacts from %s", self.model_path.parent)
        except Exception as exc:
            self.model = None
            self.preprocessor = None
            self.feature_list = {}
            self.load_error = f"Could not load ML artifacts: {type(exc).__name__}: {exc}"
            logger.exception("Failed to load ML artifacts")

    @property
    def ready(self) -> bool:
        return self.model is not None and self.preprocessor is not None and bool(
            self.feature_list.get("features")
        )