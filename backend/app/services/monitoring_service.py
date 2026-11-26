from pathlib import Path
from typing import Any

import pandas as pd


class ReportReadError(RuntimeError):
    pass


def read_csv_report(reports_dir: Path, filename: str) -> dict[str, Any]:
    path = reports_dir / filename
    if not path.is_file():
        return {
            "available": False,
            "report": filename,
            "message": f"Report file '{filename}' is not available.",
            "row_count": 0,
            "data": [],
        }
    try:
        frame = pd.read_csv(path)
        frame = frame.where(pd.notna(frame), None)
        return {
            "available": True,
            "report": filename,
            "message": None,
            "row_count": len(frame),
            "data": frame.to_dict(orient="records"),
        }
    except Exception as exc:
        raise ReportReadError(f"Could not read report '{filename}': {type(exc).__name__}") from exc


class MonitoringService:
    def __init__(self, reports_dir: Path) -> None:
        self.reports_dir = reports_dir

    def summary(self) -> dict[str, Any]:
        result = read_csv_report(self.reports_dir, "monthly_monitoring_report.csv")
        if not result["available"]:
            result = read_csv_report(self.reports_dir, "monthly_model_performance.csv")
        return result

    def performance(self) -> dict[str, Any]:
        return read_csv_report(self.reports_dir, "monthly_model_performance.csv")

    def drift(self) -> dict[str, Any]:
        return read_csv_report(self.reports_dir, "combined_drift_summary.csv")