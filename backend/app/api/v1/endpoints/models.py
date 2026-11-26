from fastapi import APIRouter

import pandas as pd

from backend.app.api.dependencies import artifacts
from backend.app.core.config import settings

router = APIRouter()


@router.get("", summary="List available model")
def list_models() -> dict:
    model_name = type(artifacts.model).__name__ if artifacts.model is not None else None
    return {
        "available": artifacts.ready,
        "models": [
            {
                "name": "baseline_random_forest",
                "model_type": model_name,
                "artifact": str(settings.model_path),
                "feature_count": len(artifacts.feature_list.get("features", [])),
            }
        ] if artifacts.ready else [],
        "load_error": artifacts.load_error,
    }


@router.get("/health", summary="Baseline model health")
def model_health() -> dict:
    return {
        "status": "ready" if artifacts.ready else "unavailable",
        "model_loaded": artifacts.model is not None,
        "preprocessor_loaded": artifacts.preprocessor is not None,
        "feature_list_loaded": bool(artifacts.feature_list),
    }


@router.get("/metrics", summary="Baseline model metrics")
def model_metrics() -> dict:
    path = settings.reports_dir / "baseline_model_performance.csv"
    if not path.is_file():
        return {"available": False, "message": "Baseline metrics report is missing.", "metrics": {}}
    frame = pd.read_csv(path).where(pd.notna(pd.read_csv(path)), None)
    metrics = {str(row["Metric"]): row["Score"] for _, row in frame.iterrows()}
    return {"available": True, "message": None, "metrics": metrics}