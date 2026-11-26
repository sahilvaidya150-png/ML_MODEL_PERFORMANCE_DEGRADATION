export type JsonRow = Record<string, unknown>

export interface ReportResponse {
  available: boolean
  report: string
  message: string | null
  row_count: number
  data: JsonRow[]
}

export interface AlertResponse extends ReportResponse {
  summary_counts: Record<string, number>
  baseline_comparison: Record<string, number> | null
}

export interface PredictionRequest {
  hotel: string
  lead_time: number
  arrival_date_week_number: number
  stays_in_weekend_nights: number
  stays_in_week_nights: number
  adults: number
  children: number
  babies: number
  meal: string
  country: string
  market_segment: string
  distribution_channel: string
  is_repeated_guest: number
  previous_cancellations: number
  previous_bookings_not_canceled: number
  reserved_room_type: string
  assigned_room_type: string
  booking_changes: number
  deposit_type: string
  agent: string | number
  days_in_waiting_list: number
  customer_type: string
  adr: number
  required_car_parking_spaces: number
  total_of_special_requests: number
  adr_negative_flag: number
  adr_extreme_flag: number
  lead_time_group: string
  arrival_year: number
  arrival_month: string
  arrival_day_of_week: number
}

export interface PredictionResponse {
  predicted_class: number
  predicted_label: string
  cancellation_probability: number | null
}
