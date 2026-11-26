from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.api.dependencies import artifacts
from backend.app.core.config import settings
from backend.app.ml.baseline_model.predict import MLArtifactService


VALID_BOOKING = {
    "hotel": "Resort Hotel",
    "lead_time": 342,
    "arrival_date_week_number": 27,
    "stays_in_weekend_nights": 0,
    "stays_in_week_nights": 0,
    "adults": 2,
    "children": 0,
    "babies": 0,
    "meal": "BB",
    "country": "PRT",
    "market_segment": "Direct",
    "distribution_channel": "Direct",
    "is_repeated_guest": 0,
    "previous_cancellations": 0,
    "previous_bookings_not_canceled": 0,
    "reserved_room_type": "C",
    "assigned_room_type": "C",
    "booking_changes": 3,
    "deposit_type": "No Deposit",
    "agent": "Unknown",
    "days_in_waiting_list": 0,
    "customer_type": "Transient",
    "adr": 0,
    "required_car_parking_spaces": 0,
    "total_of_special_requests": 0,
    "adr_negative_flag": 0,
    "adr_extreme_flag": 0,
    "lead_time_group": "181+ Days",
    "arrival_year": 2015,
    "arrival_month": "July",
    "arrival_day_of_week": 3,
}


def test_application_startup_and_health():
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


def test_model_artifacts_load():
    service = MLArtifactService(
        settings.model_path,
        settings.preprocessor_path,
        settings.feature_list_path,
    )
    service.load()
    assert service.ready
    assert service.model is not None
    assert service.preprocessor is not None
    assert len(service.feature_list["features"]) == 31


def test_missing_artifacts_are_reported_gracefully(tmp_path):
    service = MLArtifactService(
        tmp_path / "missing_model.joblib",
        tmp_path / "missing_preprocessor.joblib",
        tmp_path / "missing_features.json",
    )
    service.load()
    assert not service.ready
    assert "Missing ML artifact" in (service.load_error or "")


def test_prediction_endpoint():
    with TestClient(app) as client:
        response = client.post("/api/v1/predictions", json=VALID_BOOKING)
        assert response.status_code == 200
        body = response.json()
        assert body["predicted_class"] in (0, 1)
        assert body["predicted_label"] in ("Canceled", "Not Canceled")
        assert body["cancellation_probability"] is None or 0 <= body["cancellation_probability"] <= 1


def test_invalid_prediction_input():
    with TestClient(app) as client:
        payload = dict(VALID_BOOKING)
        payload["lead_time"] = -1
        payload["is_canceled"] = 1
        response = client.post("/api/v1/predictions", json=payload)
        assert response.status_code == 422


def test_model_endpoints():
    with TestClient(app) as client:
        assert client.get("/api/v1/models").status_code == 200
        assert client.get("/api/v1/models/health").status_code == 200
        metrics = client.get("/api/v1/models/metrics")
        assert metrics.status_code == 200
        assert "Accuracy" in metrics.json()["metrics"]


def test_monitoring_endpoints():
    with TestClient(app) as client:
        for path in (
            "/api/v1/monitoring/summary",
            "/api/v1/monitoring/performance",
            "/api/v1/monitoring/drift",
        ):
            response = client.get(path)
            assert response.status_code == 200
            assert "available" in response.json()


def test_drift_endpoint():
    with TestClient(app) as client:
        for path in (
            "/api/v1/drift",
            "/api/v1/drift/numerical",
            "/api/v1/drift/categorical",
        ):
            response = client.get(path)
            assert response.status_code == 200


def test_corrected_drift_results_are_reported():
    with TestClient(app) as client:
        numerical = client.get("/api/v1/drift/numerical").json()
        categorical = client.get("/api/v1/drift/categorical").json()

        assert numerical["available"]
        assert numerical["row_count"] > 0
        assert "Adjusted P-value" in numerical["data"][0]
        assert "Drift After Correction" in numerical["data"][0]

        assert categorical["available"]
        assert categorical["row_count"] > 0
        assert "Adjusted P-value" in categorical["data"][0]
        assert "Drift After Correction" in categorical["data"][0]


def test_alert_endpoints():
    with TestClient(app) as client:
        alerts = client.get("/api/v1/alerts")
        degradation = client.get("/api/v1/degradation/summary")
        assert alerts.status_code == 200
        assert degradation.status_code == 200
        assert alerts.json()["row_count"] == 6
        assert "F1 Change" in alerts.json()["data"][0]
        assert alerts.json()["summary_counts"] == {"Stable": 4, "Warning": 2}
        assert all(
            row["Monitoring Status"] in ("Stable", "Warning")
            for row in alerts.json()["data"]
        )


def test_missing_report_handling(tmp_path):
    from backend.app.services.monitoring_service import MonitoringService

    service = MonitoringService(tmp_path)
    result = service.performance()
    assert result["available"] is False
    assert "missing" in result["message"].lower() or "not available" in result["message"].lower()
