from pydantic import BaseModel
from typing import Any


class ReportResponse(BaseModel):
    available: bool
    report: str
    message: str | None = None
    row_count: int = 0
    data: list[dict[str, Any]] = []