from pydantic import BaseModel, ConfigDict, Field


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_extra={
        "example": {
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
            "arrival_day_of_week": 3,
        }
    })

    hotel: str
    lead_time: float = Field(ge=0)
    arrival_date_week_number: int = Field(ge=1, le=53)
    stays_in_weekend_nights: float = Field(ge=0)
    stays_in_week_nights: float = Field(ge=0)
    adults: float = Field(ge=0)
    children: float = Field(ge=0)
    babies: float = Field(ge=0)
    meal: str
    country: str
    market_segment: str
    distribution_channel: str
    is_repeated_guest: int = Field(ge=0, le=1)
    previous_cancellations: float = Field(ge=0)
    previous_bookings_not_canceled: float = Field(ge=0)
    reserved_room_type: str
    assigned_room_type: str
    booking_changes: float = Field(ge=0)
    deposit_type: str
    agent: str | float
    days_in_waiting_list: float = Field(ge=0)
    customer_type: str
    adr: float
    required_car_parking_spaces: float = Field(ge=0)
    total_of_special_requests: float = Field(ge=0)
    adr_negative_flag: int = Field(ge=0, le=1)
    adr_extreme_flag: int = Field(ge=0, le=1)
    lead_time_group: str
    arrival_year: int = Field(ge=2000)
    arrival_month: str
    arrival_day_of_week: int = Field(ge=0, le=6)


class PredictionResponse(BaseModel):
    predicted_class: int
    predicted_label: str
    cancellation_probability: float | None = None