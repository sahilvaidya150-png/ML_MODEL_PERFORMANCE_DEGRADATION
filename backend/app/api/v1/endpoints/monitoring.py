from fastapi import APIRouter

from backend.app.api.dependencies import monitoring_service
from backend.app.schemas.monitoring import ReportResponse

router = APIRouter()


@router.get("/summary", response_model=ReportResponse)
def monitoring_summary() -> dict:
    return monitoring_service.summary()


@router.get("/performance", response_model=ReportResponse)
def monitoring_performance() -> dict:
    return monitoring_service.performance()


@router.get("/drift", response_model=ReportResponse)
def monitoring_drift() -> dict:
    return monitoring_service.drift()