# ML Model Performance Degradation

An end-to-end Machine Learning monitoring project for hotel booking cancellation prediction. The project combines a saved Random Forest classifier, a FastAPI backend, a React + TypeScript monitoring dashboard, model performance reports, data drift analysis, FDR-corrected drift findings, and degradation alerts.

The system uses the Hotel Booking Demand dataset and separates two concerns:

1. **Prediction:** estimate whether a hotel booking will be canceled.
2. **Monitoring:** measure model performance over time and detect changes in input feature distributions.

> Data drift indicates that feature distributions have changed. It does not automatically prove that model performance has degraded. Drift should be interpreted together with monthly model metrics and degradation alerts.

---

## 1. Problem Statement

ML models can lose effectiveness after deployment even when the original training code remains unchanged. Input data may change, booking behavior may shift, or the relationship between features and cancellations may evolve.

This project addresses the problem in the context of hotel booking cancellations:

- Predict cancellation for an individual booking.
- Compare model performance across monthly monitoring windows.
- Detect numerical and categorical distribution drift.
- Apply statistical correction for multiple drift tests.
- Raise a degradation warning when selected performance metrics fall below defined thresholds.

---

## 2. Project Objectives

- Build a binary classification model for `is_canceled`.
- Preserve and serve the trained model and preprocessing pipeline through an API.
- Expose model health and baseline evaluation metrics.
- Create monthly performance reports.
- Detect numerical drift with the two-sample Kolmogorov-Smirnov test.
- Detect categorical drift with chi-squared contingency tests.
- Apply Benjamini-Hochberg false discovery rate correction.
- Display corrected findings and degradation status in a web dashboard.
- Provide loading, error, empty, and retry states in the frontend.
- Verify backend behavior with pytest and frontend behavior with TypeScript/build checks.

---

## 3. Key Features

### Prediction

- 31-feature booking cancellation prediction form.
- Saved Random Forest model and preprocessor loading.
- Cancellation label (`Canceled` or `Not Canceled`).
- Cancellation probability from the model's `predict_proba` output.
- Pydantic validation and HTTP 422 responses for invalid input.
- HTTP 503 responses when required ML artifacts are unavailable.
- Email/username login, registration, logout, and protected ML APIs.

### Monitoring Dashboard

- Baseline accuracy, precision, recall, F1, and ROC-AUC cards.
- Monthly performance charts and sortable tables.
- Model artifact and API health views.
- Numerical and categorical drift tables and charts.
- Corrected drift counts and percentages.
- Stable versus warning alert history.
- Light and dark themes.

### Backend and Reporting

- FastAPI versioned API under `/api/v1`.
- CSV-based monitoring report services.
- Optional database integration; database persistence is disabled unless `DATABASE_URL` is configured.
- CORS configuration for local frontend and dashboard origins.

---

## 4. Technology Stack

| Area | Technologies |
|---|---|
| Data and analysis | Python, Pandas, NumPy |
| Machine learning | scikit-learn, SciPy |
| Drift correction | statsmodels FDR BH support in the analysis workflow |
| Model persistence | Joblib |
| Backend API | FastAPI, Pydantic, Uvicorn |
| Authentication | Argon2 password hashing, database-backed sessions, HttpOnly cookies |
| Database integration | SQLAlchemy, optional SQLite/database URL |
| Backend testing | pytest, FastAPI TestClient, httpx |
| Frontend | React 18, TypeScript, Vite |
| Frontend HTTP client | Axios |
| Charts | Recharts |
| Icons | Lucide React |
| Optional dashboard | Streamlit, Plotly |

---

## 5. Project Folder Structure

```text
.
├── artifacts/
│   ├── baseline_model.joblib
│   ├── preprocessor.joblib
│   └── feature_list.json
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/
│   │   ├── core/
│   │   ├── db/
│   │   ├── ml/
│   │   ├── schemas/
│   │   └── services/
│   ├── scripts/
│   ├── tests/
│   └── requirements.txt
├── dashboard/
│   └── app.py
├── data/
│   ├── raw/
│   │   └── hotel_bookings.csv
│   └── processed/
│       └── hotel_bookings_cleaned.csv
├── deployment/
│   ├── Dockerfile.backend
│   └── Dockerfile.frontend
├── frontend/
│   ├── src/
│   │   ├── services/api.ts
│   │   ├── App.tsx
│   │   ├── types.ts
│   │   └── index.css
│   └── package.json
├── notebooks/
├── reports/
├── requirements.txt
└── README.md
```

---

## 6. Dataset Description

The project uses the local **Hotel Booking Demand** CSV at `data/raw/hotel_bookings.csv`.

- Raw dataset shape: **119,390 rows × 32 columns**
- Cleaned dataset shape: **87,396 rows × 31 columns**
- Target: `is_canceled`
- Raw target distribution:
  - `0` — 75,166
  - `1` — 44,224
- Arrival data spans **2015–2017**.
- Example features include hotel type, lead time, arrival date details, guest counts, booking channel, room types, deposit type, agent, customer type, and average daily rate.

The project excludes the `company` and `reservation_status` fields and uses 31 model input features.

---

## 7. Data Preprocessing and Feature Engineering

The cleaned dataset was created with the following verified steps:

- Removed the `company` column because it was missing in about 94.31% of raw rows.
- Filled missing `country` values with `Unknown`.
- Filled missing `agent` values with `Unknown`.
- Filled missing `children` values with `0`.
- Added `adr_negative_flag` for negative average daily rate values.
- Added `adr_extreme_flag` for average daily rates greater than 1,000.
- Added `lead_time_group` as a categorical feature derived from lead time.
- Created time features for arrival year, month, and day of week during the analysis workflow.
- Removed target and original date fields from the model input matrix.

The saved preprocessor is a `ColumnTransformer` with:

- **17 numerical features:** passed through without additional scaling.
- **11 categorical features:** transformed with `OneHotEncoder(handle_unknown="ignore")`.
- Any columns outside the named preprocessing groups are dropped.

The resulting model input feature count is **31**.

---

## 8. Machine Learning Model and Training Process

The saved classifier is a scikit-learn `RandomForestClassifier` named `baseline_random_forest`.

Verified model parameters include:

| Parameter | Value |
|---|---:|
| Estimator count | 100 |
| Maximum depth | 15 |
| Minimum samples split | 5 |
| Class weight | `balanced` |
| Random state | 42 |
| Parallel jobs | `-1` |

The project uses a **chronological split**, not a random train-test split:

- Cutoff date: **2017-03-26**
- Training rows: **64,785**
- Testing rows: **22,611**
- Training period: **2015-07-01 to 2017-03-25**
- Testing period: **2017-03-26 to 2017-08-31**

The model processes 31 features through the saved preprocessor and predicts the cancellation class with `predict`.

---

## 9. Model Evaluation Metrics

Actual baseline metrics from `reports/baseline_model_performance.csv`:

| Metric | Score |
|---|---:|
| Accuracy | 72.82% |
| Precision | 56.49% |
| Recall | 88.74% |
| F1 Score | 69.03% |
| ROC-AUC | 83.85% |

The report is a baseline, point-in-time result. It is distinct from the monthly performance report, where the testing period is divided into March through August 2017.

The monthly report covers 22,611 monitored test records:

| Month | Records | Accuracy | F1 Score | ROC-AUC |
|---|---:|---:|---:|---:|
| 2017-03 | 737 | 70.15% | 57.85% | 82.30% |
| 2017-04 | 4,138 | 75.11% | 70.94% | 86.35% |
| 2017-05 | 4,575 | 74.36% | 68.91% | 85.27% |
| 2017-06 | 4,248 | 72.08% | 68.10% | 82.64% |
| 2017-07 | 4,532 | 70.54% | 68.25% | 81.63% |
| 2017-08 | 4,381 | 72.56% | 70.57% | 83.54% |

---

## 10. Data Drift Detection and Monitoring

### Numerical drift

- The two-sample Kolmogorov-Smirnov test compares training and testing distributions.
- A feature is initially significant when its raw p-value is below `0.05`.
- The report includes:
  - train mean
  - test mean
  - KS statistic
  - raw p-value
  - initial drift result
  - adjusted p-value
  - FDR-corrected drift result

### Categorical drift

- Chi-squared contingency tests compare category frequencies.
- The report includes:
  - chi-squared statistic
  - raw p-value
  - initial drift result
  - adjusted p-value
  - FDR-corrected drift result

### Monitoring counts

| Feature type | Total features | Corrected drift findings | Drift percentage |
|---|---:|---:|---:|
| Numerical | 17 | 11 | 64.71% |
| Categorical | 11 | 10 | 90.91% |
| Total | 28 | 21 | 75.00% |

Examples of corrected numerical findings include `arrival_date_week_number`, `adr`, `lead_time`, and `total_of_special_requests`. Examples of corrected categorical findings include `agent`, `lead_time_group`, `country`, `market_segment`, and `meal`.

Data drift is a warning signal, not proof of model failure. Its importance depends on whether the changed variables affect model predictions and whether performance metrics also decline.

---

## 11. FDR Correction and Corrected Drift Findings

The corrected drift reports use the **Benjamini-Hochberg false discovery rate procedure**:

- Function: `statsmodels.stats.multitest.multipletests`
- Alpha: `0.05`
- Method: `fdr_bh`

This correction reduces false positive drift claims when many hypothesis tests are evaluated together.

Verified corrected findings:

- Numerical: 11 of 17 features remain significant.
- Categorical: 10 of 11 features remain significant.
- Combined: 21 of 28 features remain significant.

The backend prefers corrected reports and falls back to uncorrected reports if corrected files are unavailable:

- Numerical: `numerical_feature_drift_report_corrected.csv`
- Categorical: `categorical_feature_drift_report_corrected.csv`
- Summary: `corrected_drift_summary.csv`

---

## 12. Degradation Alert System

The alert report compares monthly F1 and ROC-AUC values with the baseline model:

- F1 warning threshold: decrease greater than `0.03`
- ROC-AUC warning threshold: decrease greater than `0.02`

`Warning` is assigned when either condition is true:

```text
F1 Change < -0.03
OR
ROC-AUC Change < -0.02
```

Verified alert report counts:

- Stable months: **4**
- Warning months: **2**

The warning months are **2017-03** and **2017-07**.

These thresholds are report-generation rules; they are not dynamic configuration fields in the current API.

---

## 13. Backend Installation and Execution

### Prerequisites

- Python 3.12
- Node.js and npm are required for the frontend.

### Windows setup

From the project root, create a Python 3.12 virtual environment and install the project-level and backend dependencies:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r backend\requirements.txt
```

`requirements.txt` contains the broader data-science, notebook, and dashboard environment. `backend\requirements.txt` contains the FastAPI/model dependencies and the pytest/httpx dependencies used by the backend tests. Some packages overlap intentionally.

### Enable authentication storage

The existing SQLAlchemy integration is disabled when `DATABASE_URL` is unset. Authentication requires it. For local development, create the project-root `.env` from the example if one does not already exist:

```powershell
if (-not (Test-Path .env)) { Copy-Item backend\.env.example .env }
```

The example configures `sqlite:///./backend_monitoring.db`; run the backend from the project root so the SQLite file is created there. On startup, the existing `Base.metadata.create_all()` setup creates the `users` and `auth_sessions` tables alongside the existing prediction/monitoring tables; it does not drop existing tables or data. No separate migration tool is configured. For another database, set `DATABASE_URL` to its SQLAlchemy connection URL and install the matching database driver.

For production, set `ENVIRONMENT=production`, use HTTPS, and configure `CORS_ORIGINS` with the exact trusted frontend origins. Session cookies are HttpOnly, SameSite=Lax, Secure outside development/test, expire after 12 hours, and are revocable on logout. Passwords are stored as Argon2 hashes. There is no password-reset or remember-me flow.

### Run the FastAPI backend

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Open:

- API documentation: `http://127.0.0.1:8000/docs`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

### Backend tests

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests -q
```

The backend tests cover registration, duplicate registration, correct/incorrect login, protected APIs, logout, prediction, monitoring, and model artifact behavior.

### Optional Streamlit dashboard

Run this from the project root:

```powershell
.\.venv\Scripts\python.exe -m streamlit run dashboard\app.py
```

The dashboard uses the CSV files in `reports\`.

### Environment configuration

`backend/.env.example` lists the backend settings:

- `ENVIRONMENT`
- `LOG_LEVEL`
- `CORS_ORIGINS`
- `DATABASE_URL`

`DATABASE_URL` is required for registration, login, and authenticated APIs. If it is unset, the backend can still start, but authentication endpoints return `503` and protected ML endpoints cannot be used.

---

## 14. Frontend Installation and Execution

From the project root:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

`npm.cmd ci` installs the exact dependency tree recorded in `frontend\package-lock.json`. The Vite configuration uses port `3000` and proxies `/api` to `http://127.0.0.1:8000`.

Open:

```text
http://127.0.0.1:3000
```

The frontend accepts `VITE_API_BASE_URL`. Copy `frontend/.env.example` to `frontend/.env` if you need to override the Vite API proxy. The optional `VITE_GITHUB_REPOSITORY_URL` setting configures the repository link shown on the About Project page.

The `/login` and `/signup` pages use the FastAPI authentication endpoints. Session credentials are held only in an HttpOnly cookie; the frontend does not use localStorage for authentication. Registration requires a full name, email, username, and a password of at least 12 characters. Password reset and remember-me are not offered because no corresponding secure flows are configured.

To try the flow, start both servers in separate terminals, open `http://localhost:3000/signup`, create an account, then sign in at `/login`. After signing out, opening a dashboard route redirects back to Login.

### Frontend checks

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview
```

The production build output is generated in `frontend/dist`.

---

## 15. API Endpoints

All application endpoints are served below `/api/v1`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/health` | API health and model artifact readiness |
| POST | `/api/v1/auth/register` | Register a user; rejects duplicate email/username |
| POST | `/api/v1/auth/login` | Verify email/username and password; sets an HttpOnly session cookie |
| GET | `/api/v1/auth/me` | Return the authenticated current user |
| POST | `/api/v1/auth/logout` | Revoke the current server-side session and clear the cookie |
| POST | `/api/v1/predictions` | Predict cancellation from a complete booking payload |
| GET | `/api/v1/predictions/health` | Prediction service and loaded-artifact health |
| GET | `/api/v1/models` | List the saved baseline model |
| GET | `/api/v1/models/health` | Model, preprocessor, and feature-list health |
| GET | `/api/v1/models/metrics` | Baseline model metrics |
| GET | `/api/v1/monitoring/summary` | Monthly monitoring summary |
| GET | `/api/v1/monitoring/performance` | Monthly performance report |
| GET | `/api/v1/monitoring/drift` | Combined uncorrected drift summary |
| GET | `/api/v1/drift` | Corrected drift summary |
| GET | `/api/v1/drift/numerical` | Numerical corrected drift report |
| GET | `/api/v1/drift/categorical` | Categorical corrected drift report |
| GET | `/api/v1/alerts` | Degradation alert report and baseline comparison |
| GET | `/api/v1/degradation/summary` | Degradation summary using the alert report |

All `/api/v1` model, prediction, monitoring, drift, alert, and degradation endpoints require a valid session cookie. `/api/v1/health` remains public for service health checks. Authentication endpoints use the configured database and return `503` if `DATABASE_URL` is not set or the database is unavailable.

Example prediction request:

```json
{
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
  "arrival_day_of_week": 3
}
```

Example response:

```json
{
  "predicted_class": 0,
  "predicted_label": "Not Canceled",
  "cancellation_probability": 0.36861640746100177
}
```

The example probability above was verified through a live local API call.

---

## 16. Project Screenshots

Add screenshots to a future `docs/screenshots` folder and replace the placeholders below.

### Dashboard

![Dashboard screenshot](docs/screenshots/dashboard.png)

### Prediction Page

![Prediction screenshot](docs/screenshots/predictions.png)

### Model Performance

![Model performance screenshot](docs/screenshots/model-performance.png)

### Data Drift

![Data drift screenshot](docs/screenshots/data-drift.png)

### Degradation Alerts

![Degradation alerts screenshot](docs/screenshots/degradation-alerts.png)

---

## 17. Limitations

- Monitoring reports are static CSV files rather than a real-time streaming pipeline.
- The drift and performance reports cover the dataset period represented in the repository; they do not continuously ingest production data.
- Database persistence is optional and was not configured in the verified local environment.
- The alert thresholds are fixed at F1 `0.03` and ROC-AUC `0.02`; they are not configurable through API settings.
- The numerical preprocessor passes values through without scaling.
- The saved model does not expose a retraining or model registry workflow.
- Three of the notebook files in `notebooks/` are currently empty or contain no verified content.
- No screenshot files are currently stored in the repository.
- The project demonstrates monitoring concepts but does not provide an external notification channel such as email or messaging.

---

## 18. Future Improvements

- Schedule automated report refreshes.
- Add a prediction and monitoring database with persistent history.
- Add model retraining and artifact versioning.
- Add configurable alert thresholds per deployment environment.
- Integrate drift and performance alerts with Slack, email, or an incident system.
- Add authentication and role-based access control.
- Add automated feature schema validation.
- Add frontend component and end-to-end browser tests.
- Add CI/CD pipelines for backend tests and frontend builds.
- Add Docker Compose deployment.
- Replace CSV-only monitoring with a persistent database or monitoring platform.
- Add real-time or batch ingestion for new production booking records.
- Compare additional classifiers and document cross-validation results.
- Add drift response actions rather than reporting drift alone.

---

## 19. Author

**Author:** [@sahilvaidya150-png](https://github.com/sahilvaidya150-png)

**Project focus:** Machine learning, model monitoring, data drift, FastAPI, React, TypeScript, and data science application engineering.#   M L _ M O D E L _ P E R F O R M A N C E _ D E G R A D A T I O N  
 