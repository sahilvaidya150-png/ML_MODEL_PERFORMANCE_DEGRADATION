import axios, { AxiosError } from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const api = axios.create({
  baseURL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

export function apiError(error: unknown): string {
  if (error instanceof AxiosError) {
    if (error.code === 'ECONNABORTED') return 'The request timed out.'
    if (!error.response) return 'Backend is unreachable. Start FastAPI on port 8000.'
    const data = error.response.data as { detail?: unknown; error?: string }
    if (typeof data?.detail === 'string') return data.detail
    if (Array.isArray(data?.detail)) return 'Please correct the highlighted input values.'
    if (data?.error) return data.error
  }
  return 'An unexpected API error occurred.'
}
