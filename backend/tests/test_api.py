from dataclasses import replace

import pytest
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


@pytest.fixture
def client(tmp_path, monkeypatch):
    from backend.app.db import session as database

    database_url = f"sqlite:///{tmp_path.as_posix()}/auth-test.sqlite3"
    monkeypatch.setattr(
        database,
        "settings",
        replace(settings, database_url=database_url),
    )
    with TestClient(app) as test_client:
        yield test_client
    if database.engine is not None:
        database.engine.dispose()
    database.engine = None
    database.SessionLocal = None


def register_and_login(client):
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "test@example.com",
            "username": "test_user",
            "password": "a-very-long-test-password",
        },
    )
    assert registration.status_code == 201
    return client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "test_user",
            "password": "a-very-long-test-password",
        },
    )


def test_application_startup_and_health(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_registration_login_and_password_hashing(client):
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "Test@Example.com",
            "username": "Test_User",
            "password": "a-very-long-test-password",
        },
    )
    assert registration.status_code == 201
    assert registration.json()["email"] == "test@example.com"
    assert "password" not in registration.json()

    login = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "TEST@EXAMPLE.COM",
            "password": "a-very-long-test-password",
        },
    )
    assert login.status_code == 200
    assert login.json()["username"] == "test_user"
    assert "ml_monitor_session" in client.cookies
    assert client.get("/api/v1/auth/me").status_code == 200

    from backend.app.db.session import SessionLocal
    from backend.app.db.models import User

    with SessionLocal() as db:
        user = db.query(User).one()
        assert user.password_hash.startswith("$argon2")
        assert user.password_hash != "a-very-long-test-password"


def test_login_rejects_incorrect_password(client):
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "test@example.com",
            "username": "test_user",
            "password": "a-very-long-test-password",
        },
    )
    assert registration.status_code == 201

    response = client.post(
        "/api/v1/auth/login",
        json={"identifier": "test_user", "password": "incorrect-password"},
    )
    assert response.status_code == 401
    assert "ml_monitor_session" not in client.cookies


def test_duplicate_registration_is_rejected_case_insensitively(client):
    first = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "test@example.com",
            "username": "test_user",
            "password": "a-very-long-test-password",
        },
    )
    duplicate = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Another User",
            "email": "TEST@example.com",
            "username": "another_user",
            "password": "another-long-password",
        },
    )
    duplicate_username = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Another User",
            "email": "another@example.com",
            "username": "TEST_USER",
            "password": "another-long-password",
        },
    )
    assert first.status_code == 201
    assert duplicate.status_code == 409
    assert duplicate_username.status_code == 409


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("full_name", " "),
        ("email", "not-an-email"),
        ("username", "invalid username"),
        ("password", "short"),
    ],
)
def test_registration_rejects_invalid_fields(client, field, value):
    payload = {
        "full_name": "Test User",
        "email": "test@example.com",
        "username": "test_user",
        "password": "a-very-long-test-password",
    }
    payload[field] = value
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422
    assert "a-very-long-test-password" not in response.text


def test_private_endpoints_require_login_and_logout_revokes_session(client):
    assert client.get("/api/v1/models").status_code == 401
    login = register_and_login(client)
    assert login.status_code == 200
    assert client.get("/api/v1/models").status_code == 200

    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/models").status_code == 401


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


def test_prediction_endpoint(client):
    assert register_and_login(client).status_code == 200
    response = client.post("/api/v1/predictions", json=VALID_BOOKING)
    assert response.status_code == 200
    body = response.json()
    assert body["predicted_class"] in (0, 1)
    assert body["predicted_label"] in ("Canceled", "Not Canceled")
    assert body["cancellation_probability"] is None or 0 <= body["cancellation_probability"] <= 1


def test_invalid_prediction_input(client):
    assert register_and_login(client).status_code == 200
    payload = dict(VALID_BOOKING)
    payload["lead_time"] = -1
    payload["is_canceled"] = 1
    response = client.post("/api/v1/predictions", json=payload)
    assert response.status_code == 422


def test_model_endpoints(client):
    assert register_and_login(client).status_code == 200
    assert client.get("/api/v1/models").status_code == 200
    assert client.get("/api/v1/models/health").status_code == 200
    metrics = client.get("/api/v1/models/metrics")
    assert metrics.status_code == 200
    assert "Accuracy" in metrics.json()["metrics"]


def test_monitoring_endpoints(client):
    assert register_and_login(client).status_code == 200
    for path in (
        "/api/v1/monitoring/summary",
        "/api/v1/monitoring/performance",
        "/api/v1/monitoring/drift",
    ):
        response = client.get(path)
        assert response.status_code == 200
        assert "available" in response.json()


def test_drift_endpoint(client):
    assert register_and_login(client).status_code == 200
    for path in (
        "/api/v1/drift",
        "/api/v1/drift/numerical",
        "/api/v1/drift/categorical",
    ):
        response = client.get(path)
        assert response.status_code == 200


def test_corrected_drift_results_are_reported(client):
    assert register_and_login(client).status_code == 200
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


def test_alert_endpoints(client):
    assert register_and_login(client).status_code == 200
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
