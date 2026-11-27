from datetime import datetime, timezone

try:
    from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String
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

    class User(Base):
        __tablename__ = "users"

        id: Mapped[int] = mapped_column(Integer, primary_key=True)
        full_name: Mapped[str] = mapped_column(String(120), nullable=False)
        email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
        username: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
        password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
        created_at: Mapped[datetime] = mapped_column(
            DateTime(timezone=True),
            default=lambda: datetime.now(timezone.utc),
            nullable=False,
        )

    class AuthSession(Base):
        __tablename__ = "auth_sessions"

        id: Mapped[int] = mapped_column(Integer, primary_key=True)
        user_id: Mapped[int] = mapped_column(
            ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        )
        token_hash: Mapped[str] = mapped_column(
            String(64),
            unique=True,
            nullable=False,
        )
        expires_at: Mapped[datetime] = mapped_column(
            DateTime(timezone=True),
            nullable=False,
        )
        created_at: Mapped[datetime] = mapped_column(
            DateTime(timezone=True),
            default=lambda: datetime.now(timezone.utc),
            nullable=False,
        )
except ImportError:
    Base = object