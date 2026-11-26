from fastapi import APIRouter

from backend.app.api.dependencies import artifacts

router = APIRouter()


@router.get("", summary="API health")
def health() -> dict:
    return {
        "status": "ok",
        "model_artifacts": "ready" if artifacts.ready else "unavailable",
    }