from datetime import datetime, timezone

try:
    from sqlalchemy import DateTime, Float, Integer, JSON, String
    from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

    class Base(DeclarativeBase):
        pass

    class PredictionHistory(Base):
        __tablename__ = "prediction_history"
        id: Mapped[int] = mapped_column(Integer, primary_key=True)
        predicted_class: Mapped[int] = mapped_column(Integer, nullable=False)
        probability: Mapped[float | None] = mapped_column(Float, nullable=True)
        input_payload: Mapped[dict] = mapped_column(JSON, nullable=False)
        created_at: Mapped[datetime] = mapped_column(
            DateTime(timezone=True),
            default=lambda: datetime.now(timezone.utc),
            nullable=False,
        )

    class MonitoringEvent(Base):
        __tablename__ = "monitoring_events"
        id: Mapped[int] = mapped_column(Integer, primary_key=True)
        event_type: Mapped[str] = mapped_column(String(64), nullable=False)
        status: Mapped[str] = mapped_column(String(64), nullable=False)
        payload: Mapped[dict] = mapped_column(JSON, nullable=False)
        created_at: Mapped[datetime] = mapped_column(
            DateTime(timezone=True),
            default=lambda: datetime.now(timezone.utc),
            nullable=False,
        )
except ImportError:
    Base = object