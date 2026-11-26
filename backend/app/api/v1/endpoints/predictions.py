from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.api.dependencies import artifacts, prediction_service
from backend.app.schemas.prediction import PredictionRequest, PredictionResponse
from backend.app.db.repository import PredictionRepository
from backend.app.db.session import get_db

router = APIRouter()


@router.post(
    "",
    response_model=PredictionResponse,
    summary="Predict hotel booking cancellation",
)
def predict(request: PredictionRequest, db=Depends(get_db)) -> PredictionResponse:
    if not artifacts.ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=artifacts.load_error or "ML artifacts are unavailable",
        )
    try:
        response = PredictionResponse(**prediction_service.predict(request.model_dump()))
        PredictionRepository(db).add_prediction(
            response.predicted_class,
            response.cancellation_probability,
            request.model_dump(),
        )
        return response
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Prediction could not be completed.",
        )


@router.get("/health", summary="Prediction service health")
def prediction_health() -> dict:
    return {
        "status": "ready" if artifacts.ready else "unavailable",
        "model_loaded": artifacts.model is not None,
        "preprocessor_loaded": artifacts.preprocessor is not None,
        "feature_count": len(artifacts.feature_list.get("features", [])),
    }