import logging
from typing import Any

import pandas as pd

from backend.app.ml.baseline_model.predict import MLArtifactService

logger = logging.getLogger(__name__)


class PredictionService:
    def __init__(self, artifacts: MLArtifactService) -> None:
        self.artifacts = artifacts

    def predict(self, payload: dict[str, Any]) -> dict[str, Any]:
        if not self.artifacts.ready:
            raise RuntimeError(self.artifacts.load_error or "ML artifacts are not available")

        feature_names = self.artifacts.feature_list["features"]
        missing = [name for name in feature_names if name not in payload]
        unexpected = [name for name in payload if name not in feature_names]
        if missing:
            raise ValueError("Missing required model features: " + ", ".join(missing))
        if unexpected:
            raise ValueError("Target or unsupported model fields are not allowed: " + ", ".join(unexpected))

        frame = pd.DataFrame([{name: payload[name] for name in feature_names}], columns=feature_names)
        transformed = self.artifacts.preprocessor.transform(frame)
        predicted = self.artifacts.model.predict(transformed)
        predicted_class = int(predicted[0])

        cancellation_probability: float | None = None

        if hasattr(self.artifacts.model, "predict_proba"):
            probabilities = self.artifacts.model.predict_proba(transformed)
            classes = list(self.artifacts.model.classes_)

            if 1 in classes:
                cancellation_probability = float(
                    probabilities[0, classes.index(1)]
        )

        return {
            "predicted_class": predicted_class,
            "predicted_label": "Canceled" if predicted_class == 1 else "Not Canceled",
            "cancellation_probability": cancellation_probability,
        }