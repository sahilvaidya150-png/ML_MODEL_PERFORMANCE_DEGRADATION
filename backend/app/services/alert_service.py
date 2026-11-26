from pathlib import Path
from typing import Any

import pandas as pd

from .monitoring_service import read_csv_report


class AlertService:
    def __init__(self, reports_dir: Path) -> None:
        self.reports_dir = reports_dir

    def alert_report(self) -> dict[str, Any]:
        result = read_csv_report(self.reports_dir, "model_degradation_alerts.csv")
        if not result["available"]:
            return result

        frame = pd.DataFrame(result["data"])
        status_column = "Monitoring Status" if "Monitoring Status" in frame else "Alert Status"
        counts: dict[str, int] = {}
        if status_column in frame:
            counts = {str(key): int(value) for key, value in frame[status_column].value_counts().items()}

        baseline: dict[str, float] | None = None
        baseline_path = self.reports_dir / "baseline_model_performance.csv"
        if baseline_path.is_file():
            baseline_frame = pd.read_csv(baseline_path)
            baseline_frame = baseline_frame.set_index("Metric")
            baseline = {
                str(metric): float(score)
                for metric, score in baseline_frame["Score"].items()
            }

        result["summary_counts"] = counts
        result["baseline_comparison"] = baseline
        return result