from pathlib import Path
from typing import Any

from .monitoring_service import read_csv_report


def interpret_p_value(p_value: float, alpha: float = 0.05) -> str:
    if p_value < alpha:
        return "Significant drift"
    return "No significant drift"


class DriftService:
    def __init__(self, reports_dir: Path) -> None:
        self.reports_dir = reports_dir

    def numerical(self) -> dict[str, Any]:
        corrected = read_csv_report(
            self.reports_dir, "numerical_feature_drift_report_corrected.csv"
        )
        if corrected["available"]:
            return corrected
        return read_csv_report(self.reports_dir, "numerical_feature_drift_report.csv")

    def categorical(self) -> dict[str, Any]:
        corrected = read_csv_report(
            self.reports_dir, "categorical_feature_drift_report_corrected.csv"
        )
        if corrected["available"]:
            return corrected
        return read_csv_report(self.reports_dir, "categorical_feature_drift_report.csv")

    def summary(self) -> dict[str, Any]:
        corrected = read_csv_report(self.reports_dir, "corrected_drift_summary.csv")
        if corrected["available"]:
            return corrected
        return read_csv_report(self.reports_dir, "combined_drift_summary.csv")