# ML Model Performance Degradation

An end-to-end machine learning monitoring application for predicting hotel booking cancellations and identifying model performance degradation.

**GitHub:** [sahilvaidya150-png](https://github.com/sahilvaidya150-png)

## Overview

This project combines a trained Random Forest classifier, feature preprocessing, drift analysis, degradation alerts, a FastAPI backend, and a React + TypeScript dashboard.

The system uses the Hotel Booking Demand dataset to:

- Predict whether a hotel booking will be canceled
- Measure baseline and monthly model performance
- Detect numerical and categorical feature drift
- Apply Benjamini-Hochberg FDR correction
- Generate stable and warning degradation alerts
- Provide protected prediction and monitoring APIs

## Key Features

- 31-feature hotel booking cancellation prediction
- Random Forest classifier and saved preprocessing pipeline
- Baseline and monthly classification metrics
- KS-test numerical drift detection
- Chi-squared categorical drift detection
- FDR-corrected drift reports
- FastAPI authentication with Argon2 password hashing
- HttpOnly session-cookie authentication
- React dashboard with dark and light themes
- Streamlit report dashboard

## Technology Stack

| Area | Technologies |
|---|---|
| Data analysis | Python, pandas, NumPy |
| Machine learning | scikit-learn, SciPy, statsmodels |
| Model storage | Joblib |
| Backend | FastAPI, Pydantic, SQLAlchemy, Uvicorn |
| Authentication | Argon2, server-side sessions |
| Frontend | React, TypeScript, Vite |
| Charts | Recharts |
| Alternative dashboard | Streamlit, Plotly |
| Testing | pytest, FastAPI TestClient |

## Project Structure

```text
artifacts/          Saved model and preprocessing pipeline
backend/
  app/              API, database, ML, and monitoring services
  scripts/          Training and monitoring scripts
  tests/            Backend tests
dashboard/          Streamlit dashboard
data/
  raw/              Original dataset
  processed/        Cleaned dataset
deployment/         Docker backend and frontend configurations
frontend/           React + TypeScript dashboard
notebooks/          Data analysis and model-development notebooks
reports/            Baseline, performance, drift, and alert reports
```

## Dataset and Model

The project uses the Hotel Booking Demand dataset:

- Raw dataset: 119,390 rows and 32 columns
- Cleaned dataset: 87,396 rows
- Model input: 31 features
- Target: `is_canceled`
- Training period: 2015-07-01 to 2017-03-25
- Testing period: 2017-03-26 to 2017-08-31
- Classifier: `RandomForestClassifier`

### Baseline Metrics

| Metric | Score |
|---|---:|
| Accuracy | 72.82% |
| Precision | 56.49% |
| Recall | 88.74% |
| F1 | 69.03% |
| ROC-AUC | 83.85% |

## Monitoring Method

### Numerical drift

The two-sample Kolmogorov-Smirnov test compares training and monitoring distributions. A raw p-value below `0.05` identifies an initial drift finding.

### Categorical drift

Chi-squared contingency tests compare category frequencies. Raw p-values are also evaluated for categorical drift.

### False discovery correction

Both report types use the Benjamini-Hochberg false discovery rate procedure with `alpha = 0.05`.

Corrected reports contain:

- 11 significant findings from 17 numerical features
- 10 significant findings from 11 categorical features

### Degradation alerts

An alert is generated when either condition is met:

```text
F1 decrease > 0.03
OR
ROC-AUC decrease > 0.02
```

Drift is a warning signal, not proof of model failure. Drift findings should be interpreted together with monthly performance metrics.

## Local Setup

### Prerequisites

- Python 3.12
- Node.js and npm

### Backend

From the project root:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r backend\requirements.txt
Copy-Item backend\.env.example .env
```

Start FastAPI:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

- API documentation: http://127.0.0.1:8000/docs
- OpenAPI JSON: http://127.0.0.1:8000/openapi.json

The example `.env` uses SQLite and creates `backend_monitoring.db` in the project root.

### Frontend

Open a second terminal:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:3000.

The Vite development server proxies `/api` requests to `http://127.0.0.1:8000`.

### Streamlit dashboard

```powershell
.\.venv\Scripts\python.exe -m streamlit run dashboard\app.py
```

## Authentication

Create an account at `/signup`, then sign in at `/login`.

- Usernames and email addresses must be unique
- Passwords require at least 12 characters
- Passwords are hashed with Argon2
- Sessions are stored server-side
- Session credentials use HttpOnly cookies
- Logout revokes the current session

Without `DATABASE_URL`, authentication is unavailable and protected ML endpoints cannot be used.

## API Overview

All application endpoints use the `/api/v1` prefix.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/health` | Public | API and artifact health |
| POST | `/api/v1/auth/register` | Public | Register a user |
| POST | `/api/v1/auth/login` | Public | Create a session |
| GET | `/api/v1/auth/me` | Protected | Get the current user |
| POST | `/api/v1/auth/logout` | Protected | Revoke the session |
| POST | `/api/v1/predictions` | Protected | Predict cancellation |
| GET | `/api/v1/predictions/health` | Protected | Prediction health |
| GET | `/api/v1/models` | Protected | Model and artifact information |
| GET | `/api/v1/models/health` | Protected | Model health |
| GET | `/api/v1/models/metrics` | Protected | Baseline metrics |
| GET | `/api/v1/monitoring/summary` | Protected | Monitoring summary |
| GET | `/api/v1/monitoring/performance` | Protected | Monthly performance |
| GET | `/api/v1/drift/numerical` | Protected | Numerical drift |
| GET | `/api/v1/drift/categorical` | Protected | Categorical drift |
| GET | `/api/v1/alerts` | Protected | Degradation alerts |
| GET | `/api/v1/degradation/summary` | Protected | Degradation summary |

## Environment Configuration

| Variable | Default | Purpose |
|---|---|---|
| `ENVIRONMENT` | `development` | Runtime environment |
| `LOG_LEVEL` | `INFO` | Application log level |
| `CORS_ORIGINS` | Localhost origins | Allowed frontend origins |
| `DATABASE_URL` | Unset | SQLAlchemy database URL |

Copy `frontend/.env.example` to `frontend/.env` to configure frontend API or repository settings.

## Testing

Backend tests:

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests -q
```

Frontend checks:

```powershell
cd frontend
npm.cmd run typecheck
npm.cmd run build
```

## Limitations

- Reports are CSV files and are not continuously ingested
- Alert thresholds are fixed in report-generation logic
- The numerical preprocessor passes values through without scaling
- There is no model registry or automatic retraining workflow
- No external notification channel is configured
- Docker Compose deployment is not configured

## Author

**Sahil Vaidya**  
GitHub: [@sahilvaidya150-png](https://github.com/sahilvaidya150-png)

## Project Goals

This project demonstrates an end-to-end approach to **machine learning model monitoring**: building a prediction model, measuring baseline performance, checking incoming data for drift, and surfacing potential degradation through an API and dashboards.

## Future Improvements

- Add scheduled ingestion of new production data
- Introduce model versioning and a model registry
- Add automated retraining and model validation workflows
- Support configurable alert thresholds and external notifications
- Expand monitoring with additional data-quality and fairness checks

---

*Created and maintained by Sahil Vaidya.*
