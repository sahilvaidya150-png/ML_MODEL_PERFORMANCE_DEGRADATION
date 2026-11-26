from typing import Any


class PredictionRepository:
    def __init__(self, db: Any | None) -> None:
        self.db = db

    def add_prediction(
        self,
        predicted_class: int,
        probability: float | None,
        input_payload: dict[str, Any],
    ) -> bool:
        if self.db is None:
            return False
        try:
            from .models import PredictionHistory
            record = PredictionHistory(
                predicted_class=predicted_class,
                probability=probability,
                input_payload=input_payload,
            )
            self.db.add(record)
            self.db.commit()
            return True
        except Exception:
            self.db.rollback()
            return False