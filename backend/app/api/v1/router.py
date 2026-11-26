from fastapi import APIRouter

from .endpoints import (
    alerts,
    degradation,
    drift,
    health,
    models,
    monitoring,
    predictions,
)

router = APIRouter()
router.include_router(health.router, prefix="/health", tags=["Health"])
router.include_router(predictions.router, prefix="/predictions", tags=["Predictions"])
router.include_router(models.router, prefix="/models", tags=["Models"])
router.include_router(monitoring.router, prefix="/monitoring", tags=["Monitoring"])
router.include_router(drift.router, prefix="/drift", tags=["Drift"])
router.include_router(alerts.router, prefix="/alerts", tags=["Alerts"])
router.include_router(degradation.router, prefix="/degradation", tags=["Degradation"])