
import streamlit as st
import pandas as pd
import plotly.express as px
from pathlib import Path


# ---------------------------------
# PAGE CONFIGURATION
# ---------------------------------

st.set_page_config(
    page_title="ML Model Performance Degradation",
    page_icon="📊",
    layout="wide"
)

# ---------------------------------
# LOAD PROJECT REPORTS
# ---------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent
REPORTS_DIR = PROJECT_ROOT / "reports"


def load_report(filename):
    file_path = REPORTS_DIR / filename

    if not file_path.exists():
        st.error(f"Report not found: {filename}")
        st.stop()

    return pd.read_csv(file_path)


baseline = load_report("baseline_model_performance.csv")
monthly = load_report("monthly_monitoring_report.csv")
alerts = load_report("model_degradation_alerts.csv")
drift_summary = load_report("corrected_drift_summary.csv")

numerical_drift = load_report(
    "numerical_feature_drift_report_corrected.csv"
)

categorical_drift = load_report(
    "categorical_feature_drift_report_corrected.csv"
)

# ---------------------------------
# DASHBOARD HEADER
# ---------------------------------

st.title("📊 ML Model Performance Degradation")
st.subheader("Machine Learning Model Monitoring Dashboard")

st.markdown(
    "Monitor model performance, feature drift, "
    "and degradation alerts over time."
)

st.divider()

# ---------------------------------
# BASELINE METRICS
# ---------------------------------

st.header("1. Baseline Model Performance")

baseline_scores = dict(
    zip(baseline["Metric"], baseline["Score"])
)

col1, col2, col3, col4, col5 = st.columns(5)

col1.metric("Accuracy", f"{baseline_scores['Accuracy']:.2%}")
col2.metric("Precision", f"{baseline_scores['Precision']:.2%}")
col3.metric("Recall", f"{baseline_scores['Recall']:.2%}")
col4.metric("F1 Score", f"{baseline_scores['F1 Score']:.2%}")
col5.metric("ROC-AUC", f"{baseline_scores['ROC-AUC']:.2%}")

st.divider()

# MONTHLY MODEL PERFORMANCE CHART

st.subheader("Monthly Model Performance")

# Sort months chronologically
monthly["Month"] = monthly["Month"].astype(str)
monthly = monthly.sort_values("Month")

# Create line chart
fig = px.line(
    monthly,
    x="Month",
    y=["Accuracy", "F1 Score", "ROC-AUC"],
    markers=True,
    title="Monthly Model Performance Trends",
    labels={
        "value": "Performance Score",
        "Month": "Monitoring Month",
        "variable": "Performance Metric"
    }
)

# Set Y-axis range
fig.update_yaxes(range=[0, 1])

# Improve chart appearance
fig.update_layout(
    height=450,
    hovermode="x unified",
    legend_title="Performance Metrics",
    yaxis_title="Performance Score",
    xaxis_title="Month"
)

st.plotly_chart(fig, use_container_width=True)

# ---------------------------------
# DATA DRIFT SUMMARY
# ---------------------------------

st.header("3. Data Drift Analysis")

drift_row = drift_summary[
    drift_summary["Feature Type"] == "Total"
].iloc[0]

col1, col2, col3 = st.columns(3)

col1.metric(
    "Total Features",
    int(drift_row["Total Features"])
)

col2.metric(
    "Features with Drift",
    int(drift_row["Significant Drift"])
)

col3.metric(
    "Drift Percentage",
    f"{drift_row['Drift Percentage']:.2f}%"
)

st.subheader("Numerical Feature Drift")

st.dataframe(
    numerical_drift.sort_values(
        "Adjusted P-value"
    ),
    use_container_width=True,
    hide_index=True
)

st.subheader("Categorical Feature Drift")

st.dataframe(
    categorical_drift.sort_values(
        "Adjusted P-value"
    ),
    use_container_width=True,
    hide_index=True
)

st.divider()

# ---------------------------------
# DEGRADATION ALERTS
# ---------------------------------

st.header("4. Model Degradation Alerts")

warning_count = (
    alerts["Monitoring Status"] == "Warning"
).sum()

stable_count = (
    alerts["Monitoring Status"] == "Stable"
).sum()

col1, col2 = st.columns(2)

col1.metric("Warning Months", int(warning_count))
col2.metric("Stable Months", int(stable_count))

st.bar_chart(
    alerts.set_index("Month")[
        ["F1 Score", "ROC-AUC"]
    ]
)

st.dataframe(
    alerts,
    use_container_width=True,
    hide_index=True
)

# ---------------------------------
# REPORT DOWNLOAD SECTION
# ---------------------------------

st.divider()

st.header("5. Download Monitoring Reports")

report_files = [
    "baseline_model_performance.csv",
    "monthly_monitoring_report.csv",
    "model_degradation_alerts.csv",
    "corrected_drift_summary.csv",
    "numerical_feature_drift_report_corrected.csv",
    "categorical_feature_drift_report_corrected.csv"
]

for filename in report_files:

    report_path = REPORTS_DIR / filename

    if report_path.exists():

        with open(report_path, "rb") as file:
            st.download_button(
                label=f"Download {filename}",
                data=file,
                file_name=filename,
                mime="text/csv",
                key=filename
            )

st.divider()

st.caption(
    "ML Model Performance Degradation | "
    "Hotel Booking Cancellation Prediction | "
    "Random Forest Monitoring"
)
