from backend.app.core.config import settings
from backend.app.ml.baseline_model.predict import MLArtifactService
from backend.app.services.alert_service import AlertService
from backend.app.services.drift_service import DriftService
from backend.app.services.monitoring_service import MonitoringService
from backend.app.services.prediction_service import PredictionService


artifacts = MLArtifactService(
    settings.model_path,
    settings.preprocessor_path,
    settings.feature_list_path,
)
prediction_service = PredictionService(artifacts)
monitoring_service = MonitoringService(settings.reports_dir)
drift_service = DriftService(settings.reports_dir)
alert_service = AlertService(settings.reports_dir)