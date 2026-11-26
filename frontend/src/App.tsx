import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, BarChart3, BellRing, BrainCircuit,
  ChevronDown, CircleHelp, Eye, EyeOff, Gauge, LayoutDashboard, LockKeyhole, Menu,
  Moon, RefreshCw, Search, ShieldCheck, Sun, Table2, TrendingDown, X,
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { api, apiError } from './services/api'
import { AlertResponse, JsonRow, PredictionRequest, PredictionResponse, ReportResponse } from './types'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predictions', label: 'Predictions', icon: BrainCircuit },
  { to: '/model', label: 'Model Performance', icon: BarChart3 },
  { to: '/degradation', label: 'Degradation Analysis', icon: TrendingDown },
  { to: '/drift', label: 'Data Drift', icon: Activity },
  { to: '/monitoring', label: 'Monitoring', icon: Activity },
  { to: '/alerts', label: 'Alerts', icon: BellRing },
  { to: '/reports', label: 'Reports', icon: Table2 },
  { to: '/about', label: 'About Project', icon: CircleHelp },
]

function Loading() {
  return <div className="loading"><span className="spinner" />Loading live data...</div>
}

function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="error-state"><AlertTriangle size={20} /><span>{message}</span>{retry && <button onClick={retry}><RefreshCw size={15} />Retry</button>}</div>
}

function EmptyState({ message }: { message: string }) {
  return <div className="empty-state"><Table2 size={24} /><span>{message}</span></div>
}

function MetricCard({ label, value, tone = 'blue', subtitle }: { label: string; value: string; tone?: 'blue'|'green'|'amber'|'red'; subtitle?: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}><Activity size={18} /></div><div><p>{label}</p><strong>{value}</strong>{subtitle && <small>{subtitle}</small>}</div></div>
}

function StatusBadge({ status }: { status: unknown }) {
  const value = String(status ?? 'Unavailable')
  const normalized = value.toLowerCase()
  const tone = ['stable', 'ready', 'ok', 'healthy', 'no drift'].some(v => normalized.includes(v)) ? 'green'
    : ['warning', 'degraded'].some(v => normalized.includes(v)) ? 'amber' : 'red'
  return <span className={`badge ${tone}`}><span />{value}</span>
}

function TrendChart({ data, keys, title }: { data: JsonRow[]; keys: string[]; title: string }) {
  if (!data.length) return <EmptyState message="No trend data is available." />
  const colors = ['#a78bfa', '#c084fc', '#38bdf8', '#f59e0b', '#fb7185']
  return <div className="chart-card"><div className="card-heading"><div><h3>{title}</h3><span>Reported historical measurements</span></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey={Object.keys(data[0]).find(k => /month|date/i.test(k)) || Object.keys(data[0])[0]} /><YAxis domain={[0, 'auto']} /><Tooltip contentStyle={{ background: '#171222', border: '1px solid #392950', borderRadius: 10, color: '#f4efff' }} /><Legend />{keys.map((key, i) => <Line key={key} type="monotone" dataKey={key} stroke={colors[i % colors.length]} strokeWidth={2.5} dot={{ r: 3, fill: colors[i % colors.length] }} activeDot={{ r: 5 }} />)}</LineChart></ResponsiveContainer></div></div>
}

function FeatureDriftChart({ rows, title, valueKey }: { rows: JsonRow[]; title: string; valueKey: string }) {
  if (!rows.length) return <EmptyState message="No feature-level drift results are available." />
  const featureKey = Object.keys(rows[0]).find(key => /feature/i.test(key)) || Object.keys(rows[0])[0]
  const chartRows = rows.filter(row => typeof row[valueKey] === 'number').slice(0, 12)
  if (!chartRows.length) return <EmptyState message={`The report does not include numeric ${valueKey} values for a chart.`} />
  return <div className="chart-card"><div className="card-heading"><div><h3>{title}</h3><span>Feature-level results; not a time series</span></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartRows} margin={{ bottom: 34 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey={featureKey} angle={-22} textAnchor="end" interval={0} height={60} /><YAxis /><Tooltip contentStyle={{ background: '#171222', border: '1px solid #392950', borderRadius: 10, color: '#f4efff' }} /><Bar dataKey={valueKey} fill="#a78bfa" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
}

function DataTable({ rows, limit }: { rows: JsonRow[]; limit?: number }) {
  const [sortKey, setSortKey] = useState('')
  const [ascending, setAscending] = useState(true)
  if (!rows.length) return <EmptyState message="No records are available." />
  const columns = Object.keys(rows[0])
  const sorted = useMemo(() => {
    if (!sortKey) return rows
    return [...rows].sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey]
      if (typeof av === 'number' && typeof bv === 'number') return ascending ? av - bv : bv - av
      return ascending ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av))
    })
  }, [rows, sortKey, ascending])
  return <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c} onClick={() => { if (sortKey === c) setAscending(v => !v); else { setSortKey(c); setAscending(true) } }}><span>{c}<ChevronDown size={12} /></span></th>)}</tr></thead><tbody>{sorted.slice(0, limit).map((row, i) => <tr key={i}>{columns.map(c => <td key={c}>{typeof row[c] === 'number' ? Number(row[c]).toFixed(4).replace(/\.?0+$/, '') : String(row[c] ?? '—')}</td>)}</tr>)}</tbody></table></div>
}

function useAsync<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = () => {
    setLoading(true); setError('')
    loader().then(setData).catch(e => setError(apiError(e))).finally(() => setLoading(false))
  }
  useEffect(() => { reload() }, [])
  return { data, loading, error, reload }
}

function Dashboard() {
  const metrics = useAsync(async () => (await api.get<{available:boolean;metrics:Record<string,number>}>('/models/metrics')).data)
  const health = useAsync(async () => (await api.get('/models/health')).data)
  const apiHealth = useAsync(async () => (await api.get('/health')).data)
  const predictionHealth = useAsync(async () => (await api.get('/predictions/health')).data)
  const performance = useAsync(async () => (await api.get<ReportResponse>('/monitoring/performance')).data)
  const drift = useAsync(async () => (await api.get<ReportResponse>('/drift')).data)
  const numerical = useAsync(async () => (await api.get<ReportResponse>('/drift/numerical')).data)
  const categorical = useAsync(async () => (await api.get<ReportResponse>('/drift/categorical')).data)
  const alerts = useAsync(async () => (await api.get<AlertResponse>('/alerts')).data)
  const requests = [metrics, health, apiHealth, predictionHealth, performance, drift, numerical, categorical, alerts]
  const loading = requests.some(v => v.loading)
  const firstError = requests.find(v => v.error)?.error
  if (loading) return <Loading />
  if (firstError) return <ErrorState message={firstError} retry={() => requests.forEach(v => v.reload())} />
  const m = metrics.data?.metrics || {}
  const perf = performance.data
  const alertCounts = alerts.data?.summary_counts || {}
  const warning = Object.entries(alertCounts).find(([k]) => k.toLowerCase().includes('warning'))?.[1] ?? '—'
  const stable = Object.entries(alertCounts).find(([k]) => k.toLowerCase().includes('stable'))?.[1] ?? '—'
  const driftRows = [...(numerical.data?.data || []), ...(categorical.data?.data || [])]
  const correctedDrift = driftRows.filter(r => r['Drift After Correction'] === true || r['Drift Detected'] === true).length
  const driftTotal = driftRows.length
  return <><div className="page-heading"><div><p className="eyebrow">Overview</p><h1>Model monitoring dashboard</h1></div><StatusBadge status={health.data?.status} /></div>
    <div className="metrics-grid">
      <MetricCard label="Model accuracy" value={typeof m.Accuracy === 'number' ? `${(m.Accuracy * 100).toFixed(1)}%` : 'Unavailable'} subtitle="Saved model baseline" />
      <MetricCard label="Precision" value={typeof m.Precision === 'number' ? `${(m.Precision * 100).toFixed(1)}%` : 'Unavailable'} tone="green" />
      <MetricCard label="Recall" value={typeof m.Recall === 'number' ? `${(m.Recall * 100).toFixed(1)}%` : 'Unavailable'} tone="amber" />
      <MetricCard label="F1 score" value={typeof m['F1 Score'] === 'number' ? `${(m['F1 Score'] * 100).toFixed(1)}%` : 'Unavailable'} tone="red" />
      <MetricCard label="ROC-AUC" value={typeof m['ROC-AUC'] === 'number' ? `${(m['ROC-AUC'] * 100).toFixed(1)}%` : 'Unavailable'} />
      <MetricCard label="Degradation risk" value={`${warning} warning months`} tone="amber" subtitle="Historical warning periods; no risk score API" />
      <MetricCard label="Data drift" value={driftTotal ? `${correctedDrift} / ${driftTotal}` : 'Unavailable'} subtitle="FDR-corrected feature findings" />
      <MetricCard label="Active alerts" value="Unavailable" tone="red" subtitle="API provides historical alert periods only" />
    </div>
    <div className="summary-grid"><TrendChart data={perf?.data || []} keys={['Accuracy','F1 Score','ROC-AUC']} title="Model performance over time" />
      <div className="chart-card"><div className="card-heading"><div><h3>System status</h3><span>Service health from the API</span></div></div><div className="alert-summary"><div><span>Backend API</span><StatusBadge status={apiHealth.data?.status} /></div><div><span>Model service</span><StatusBadge status={health.data?.status} /></div><div><span>Prediction service</span><StatusBadge status={predictionHealth.data?.status} /></div><div><span>Stable / Warning periods</span><strong><span className="green-text">{stable}</span> / <span className="amber-text">{warning}</span></strong></div><div><span>Corrected drift findings</span><strong>{driftTotal ? `${correctedDrift} of ${driftTotal}` : 'Unavailable'}</strong></div></div></div></div>
    <div className="notice">The reports are historical. Data drift describes a change in input distributions and does not by itself prove that model performance has degraded.</div>
    <div className="quick-links"><Link to="/predictions" className="quick-link"><BrainCircuit size={18}/><span><strong>Run a prediction</strong><small>Use the saved model with booking details</small></span><ArrowRight size={17}/></Link><Link to="/drift" className="quick-link"><Activity size={18}/><span><strong>Review feature drift</strong><small>Inspect corrected statistical findings</small></span><ArrowRight size={17}/></Link></div>
  </>
}

const initialBooking: PredictionRequest = {
  hotel: 'Resort Hotel', lead_time: 342, arrival_date_week_number: 27,
  stays_in_weekend_nights: 0, stays_in_week_nights: 0, adults: 2, children: 0, babies: 0,
  meal: 'BB', country: 'PRT', market_segment: 'Direct', distribution_channel: 'Direct',
  is_repeated_guest: 0, previous_cancellations: 0, previous_bookings_not_canceled: 0,
  reserved_room_type: 'C', assigned_room_type: 'C', booking_changes: 3, deposit_type: 'No Deposit',
  agent: 'Unknown', days_in_waiting_list: 0, customer_type: 'Transient', adr: 0,
  required_car_parking_spaces: 0, total_of_special_requests: 0, adr_negative_flag: 0,
  adr_extreme_flag: 0, lead_time_group: '181+ Days', arrival_year: 2015, arrival_month: 'July', arrival_day_of_week: 3,
}

function Predictions() {
  const [form, setForm] = useState<PredictionRequest>(initialBooking)
  const [result, setResult] = useState<PredictionResponse>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const numericKeys = new Set(['lead_time','arrival_date_week_number','stays_in_weekend_nights','stays_in_week_nights','adults','children','babies','is_repeated_guest','previous_cancellations','previous_bookings_not_canceled','booking_changes','days_in_waiting_list','adr','required_car_parking_spaces','total_of_special_requests','adr_negative_flag','adr_extreme_flag','arrival_year','arrival_day_of_week'])
  const binaryKeys = new Set(['is_repeated_guest','adr_negative_flag','adr_extreme_flag'])
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setResult(undefined)
    try { setResult((await api.post<PredictionResponse>('/predictions', form)).data) }
    catch (e) { setError(apiError(e)) }
    finally { setLoading(false) }
  }
  const set = (key: keyof PredictionRequest, value: string) => setForm(v => ({...v, [key]: numericKeys.has(key) ? Number(value) : value}))
  return <><div className="page-heading"><div><p className="eyebrow">Inference</p><h1>Cancellation prediction</h1></div></div><div className="prediction-layout"><form className="form-card" onSubmit={submit}><h3>Booking details</h3><div className="form-grid">{(Object.keys(form) as (keyof PredictionRequest)[]).map(key => <label key={key}><span>{key.replace(/_/g,' ')}</span>{binaryKeys.has(key) ? <select value={form[key]} onChange={e => set(key,e.target.value)}><option value="0">0</option><option value="1">1</option></select> : numericKeys.has(key) ? <input required type="number" step={key === 'adr' ? '0.01' : '1'} value={form[key]} onChange={e => set(key,e.target.value)} /> : <input required type="text" value={String(form[key])} onChange={e => set(key,e.target.value)} />}</label>)}</div><button className="primary-button" disabled={loading} type="submit">{loading ? <><span className="spinner small" />Predicting...</> : 'Predict cancellation'}</button>{error && <ErrorState message={error} />}</form><aside className="result-card"><h3>Prediction result</h3>{loading ? <Loading /> : result ? <><div className={`prediction-result ${result.predicted_class === 1 ? 'danger' : 'safe'}`}><span>{result.predicted_label}</span><strong>{result.predicted_class}</strong></div>{result.cancellation_probability !== null && <><p>Cancellation probability</p><div className="probability-bar"><span style={{width:`${result.cancellation_probability*100}%`}} /></div><strong>{(result.cancellation_probability*100).toFixed(1)}%</strong></>}</> : <EmptyState message="Submit the booking form to receive a live prediction." />}</aside></div></>
}

function ModelPerformance() {
  const models = useAsync(async () => (await api.get('/models')).data)
  const health = useAsync(async () => (await api.get('/models/health')).data)
  const metrics = useAsync(async () => (await api.get<{available:boolean;metrics:Record<string,number>;message?:string}>('/models/metrics')).data)
  const performance = useAsync(async () => (await api.get<ReportResponse>('/monitoring/performance')).data)
  if (models.loading || health.loading || metrics.loading || performance.loading) return <Loading />
  const error = models.error || health.error || metrics.error || performance.error
  if (error) return <ErrorState message={error} retry={() => { models.reload(); health.reload(); metrics.reload(); performance.reload() }} />
  const m = metrics.data?.metrics || {}
  const history = performance.data?.data || []
  const latest = history.length ? history[history.length - 1] : undefined
  const comparisonRows: JsonRow[] = [['Accuracy', 'Accuracy'], ['Precision', 'Precision'], ['Recall', 'Recall'], ['F1 Score', 'F1 Score'], ['ROC-AUC', 'ROC-AUC']]
    .filter(([key]) => typeof m[key] === 'number' && typeof latest?.[key] === 'number')
    .map(([key, label]) => ({ Metric: label, Baseline: m[key], 'Latest reported month': latest?.[key] }))
  return <><div className="page-heading"><div><p className="eyebrow">Saved model</p><h1>Model performance</h1><p className="page-description">Baseline evaluation alongside the latest available monthly monitoring report.</p></div><StatusBadge status={health.data?.status} /></div><div className="metrics-grid">{[['Accuracy','Accuracy'],['Precision','Precision'],['Recall','Recall'],['F1 Score','F1 score'],['ROC-AUC','ROC-AUC']].map(([key,label]) => <MetricCard key={key} label={label} value={typeof m[key] === 'number' ? `${(m[key]*100).toFixed(1)}%` : 'Unavailable'} />)}</div>
    <TrendChart data={history} keys={['Accuracy','Precision','Recall','F1 Score','ROC-AUC']} title="Model performance over time" />
    {comparisonRows.length > 0 && <div className="chart-card"><div className="card-heading"><div><h3>Baseline vs latest report</h3><span>Latest monthly report is not a live inference metric</span></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={comparisonRows}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="Metric" /><YAxis domain={[0, 1]} /><Tooltip contentStyle={{ background: '#171222', border: '1px solid #392950', borderRadius: 10, color: '#f4efff' }} /><Legend /><Bar dataKey="Baseline" fill="#a78bfa" radius={[4, 4, 0, 0]} /><Bar dataKey="Latest reported month" fill="#38bdf8" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>}
    <div className="info-grid"><div className="chart-card"><div className="card-heading"><div><h3>Model information</h3><span>Artifacts reported by the backend</span></div></div>{models.data?.models?.length ? <DataTable rows={models.data.models} /> : <EmptyState message="No model artifacts are available." />}</div><div className="chart-card"><div className="card-heading"><div><h3>Artifact health</h3><span>Saved model readiness</span></div></div><div className="health-list">{health.data && Object.entries(health.data).filter(([k])=>k!=='status').map(([k,v])=><div key={k}><span>{k.replace(/_/g,' ')}</span><StatusBadge status={v ? 'ready' : 'unavailable'} /></div>)}</div></div></div></>
}

function Monitoring() {
  const summary = useAsync(async () => (await api.get<ReportResponse>('/monitoring/summary')).data)
  const performance = useAsync(async () => (await api.get<ReportResponse>('/monitoring/performance')).data)
  const drift = useAsync(async () => (await api.get<ReportResponse>('/monitoring/drift')).data)
  if (summary.loading || performance.loading || drift.loading) return <Loading />
  const error = summary.error || performance.error || drift.error
  if (error) return <ErrorState message={error} retry={() => { summary.reload(); performance.reload(); drift.reload() }} />
  const rows = performance.data?.data || []
  return <><div className="page-heading"><div><p className="eyebrow">Operations</p><h1>Performance monitoring</h1></div></div>{rows.length ? <><TrendChart data={rows} keys={['Accuracy','Precision','Recall','F1 Score','ROC-AUC']} title="Monthly metric trends" /><div className="chart-card"><div className="card-heading"><h3>Monthly performance table</h3><span>{rows.length} months</span></div><DataTable rows={rows} /></div></> : <EmptyState message={performance.data?.message || 'No monthly performance report is available.'}/>}<div className="chart-card"><div className="card-heading"><h3>Monitoring drift summary</h3></div>{drift.data?.available ? <DataTable rows={drift.data.data} /> : <EmptyState message={drift.data?.message || 'Drift report unavailable.'}/>}</div></>
}

function DataDrift() {
  const summary = useAsync(async () => (await api.get<ReportResponse>('/drift')).data)
  const numerical = useAsync(async () => (await api.get<ReportResponse>('/drift/numerical')).data)
  const categorical = useAsync(async () => (await api.get<ReportResponse>('/drift/categorical')).data)
  if (summary.loading || numerical.loading || categorical.loading) return <Loading />
  const error = summary.error || numerical.error || categorical.error
  if (error) return <ErrorState message={error} retry={() => { summary.reload(); numerical.reload(); categorical.reload() }} />
  const numRows = numerical.data?.data || []
  const catRows = categorical.data?.data || []
  const driftCount = [...numRows,...catRows].filter(r => r['Drift After Correction'] === true || r['Drift Detected'] === true).length
  return <><div className="page-heading"><div><p className="eyebrow">Distribution analysis</p><h1>Data drift</h1><p className="page-description">Feature-level statistical comparisons from the available drift report.</p></div><StatusBadge status={driftCount ? 'Drift detected' : 'No drift'} /></div><div className="notice">Statistical drift indicates a change in input distributions. It does not by itself prove model performance degradation; assess it together with performance and degradation metrics.</div><div className="metrics-grid"><MetricCard label="Numerical features" value={String(numRows.length)} /><MetricCard label="Categorical features" value={String(catRows.length)} tone="green" /><MetricCard label="FDR-corrected findings" value={`${driftCount} / ${numRows.length + catRows.length}`} tone="amber" /></div><div className="chart-card"><div className="card-heading"><div><h3>Drift trend</h3><span>Requires dated repeated drift reports</span></div></div><EmptyState message="No dated drift time series is provided by the current API. The feature-level reports below are shown as individual statistical results, not a trend." /></div><div className="chart-card"><div className="card-heading"><div><h3>Numerical feature drift</h3><span>Corrected findings and test statistics from the API</span></div></div>{numRows.length ? <><FeatureDriftChart rows={numRows} valueKey="KS Statistic" title="Numerical feature KS statistics" /><DataTable rows={numRows} /></> : <EmptyState message={numerical.data?.message || 'No numerical drift report.'}/>}</div><div className="chart-card"><div className="card-heading"><div><h3>Categorical feature drift</h3><span>Corrected findings and test statistics from the API</span></div></div>{catRows.length ? <><FeatureDriftChart rows={catRows} valueKey="Chi2 Statistic" title="Categorical feature chi-squared statistics" /><DataTable rows={catRows} /></> : <EmptyState message={categorical.data?.message || 'No categorical drift report.'}/>}</div></>
}

function Alerts() {
  const alerts = useAsync(async () => (await api.get<AlertResponse>('/alerts')).data)
  const degradation = useAsync(async () => (await api.get<AlertResponse>('/degradation/summary')).data)
  if (alerts.loading || degradation.loading) return <Loading />
  const error = alerts.error || degradation.error
  if (error) return <ErrorState message={error} retry={() => { alerts.reload(); degradation.reload() }} />
  const data = alerts.data?.data || degradation.data?.data || []
  const counts = alerts.data?.summary_counts || degradation.data?.summary_counts || {}
  const warning = Object.entries(counts).find(([k])=>k.toLowerCase().includes('warning'))?.[1] ?? 0
  const stable = Object.entries(counts).find(([k])=>k.toLowerCase().includes('stable'))?.[1] ?? 0
  const baseline = alerts.data?.baseline_comparison
  return <><div className="page-heading"><div><p className="eyebrow">Degradation</p><h1>Degradation alerts</h1></div></div><div className="metrics-grid"><MetricCard label="Stable months" value={String(stable)} tone="green"/><MetricCard label="Warning months" value={String(warning)} tone="amber"/><MetricCard label="Baseline F1" value={typeof baseline?.['F1 Score'] === 'number' ? `${(baseline['F1 Score']*100).toFixed(1)}%` : 'Unavailable'} tone="red"/><MetricCard label="Baseline ROC-AUC" value={typeof baseline?.['ROC-AUC'] === 'number' ? `${(baseline['ROC-AUC']*100).toFixed(1)}%` : 'Unavailable'}/></div><TrendChart data={data} keys={['F1 Score','ROC-AUC']} title="Monthly F1 and ROC-AUC" /><div className="chart-card"><div className="card-heading"><h3>Alert history</h3></div>{data.length ? <DataTable rows={data}/> : <EmptyState message={alerts.data?.message || 'No degradation alert history is available.'}/>}</div></>
}

function DegradationAnalysis() {
  const alerts = useAsync(async () => (await api.get<AlertResponse>('/alerts')).data)
  const degradation = useAsync(async () => (await api.get<AlertResponse>('/degradation/summary')).data)
  if (alerts.loading || degradation.loading) return <Loading />
  const error = alerts.error || degradation.error
  if (error) return <ErrorState message={error} retry={() => { alerts.reload(); degradation.reload() }} />
  const rows = alerts.data?.data || degradation.data?.data || []
  const baseline = alerts.data?.baseline_comparison || degradation.data?.baseline_comparison
  const counts = alerts.data?.summary_counts || degradation.data?.summary_counts || {}
  const warning = Object.entries(counts).find(([key]) => key.toLowerCase().includes('warning'))?.[1] ?? 0
  const stable = Object.entries(counts).find(([key]) => key.toLowerCase().includes('stable'))?.[1] ?? 0
  const monthKey = rows.length ? Object.keys(rows[0]).find(key => /month|date/i.test(key)) : undefined
  const baselineF1 = baseline?.['F1 Score']
  const chartRows = rows.filter(row => typeof row['F1 Score'] === 'number').map(row => ({
    Month: monthKey ? row[monthKey] : 'Reported period',
    'Reported F1': row['F1 Score'],
    ...(typeof baselineF1 === 'number' ? { 'Baseline F1': baselineF1 } : {}),
  }))
  return <><div className="page-heading"><div><p className="eyebrow">Performance degradation</p><h1>Degradation analysis</h1><p className="page-description">Compare historical reported metrics with the saved model baseline.</p></div><StatusBadge status={warning ? 'Warning periods reported' : 'Stable'} /></div>
    <div className="notice">Warning and stable counts describe historical report periods, not a live alert queue or a model-generated risk score.</div>
    <div className="metrics-grid"><MetricCard label="Warning periods" value={String(warning)} tone="amber" /><MetricCard label="Stable periods" value={String(stable)} tone="green" /><MetricCard label="Baseline F1" value={typeof baselineF1 === 'number' ? `${(baselineF1 * 100).toFixed(1)}%` : 'Unavailable'} /></div>
    {chartRows.length ? <div className="chart-card"><div className="card-heading"><div><h3>Reported F1 vs baseline</h3><span>Monthly report values from the backend</span></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartRows}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="Month" /><YAxis domain={[0, 1]} /><Tooltip contentStyle={{ background: '#171222', border: '1px solid #392950', borderRadius: 10, color: '#f4efff' }} /><Legend /><Line type="monotone" dataKey="Reported F1" stroke="#c084fc" strokeWidth={2.5} /><Line type="monotone" dataKey="Baseline F1" stroke="#38bdf8" strokeDasharray="5 5" /></LineChart></ResponsiveContainer></div></div> : <EmptyState message="No monthly F1 series is available to compare against the baseline." />}
    <div className="chart-card"><div className="card-heading"><div><h3>Degradation report</h3><span>Threshold status and performance fields returned by the API</span></div></div>{rows.length ? <DataTable rows={rows} /> : <EmptyState message={alerts.data?.message || 'No degradation report rows are available.'} />}</div>
  </>
}

function Reports() {
  const summary = useAsync(async () => (await api.get<ReportResponse>('/monitoring/summary')).data)
  const performance = useAsync(async () => (await api.get<ReportResponse>('/monitoring/performance')).data)
  const numerical = useAsync(async () => (await api.get<ReportResponse>('/drift/numerical')).data)
  const categorical = useAsync(async () => (await api.get<ReportResponse>('/drift/categorical')).data)
  const alerts = useAsync(async () => (await api.get<AlertResponse>('/alerts')).data)
  const requests = [summary, performance, numerical, categorical, alerts]
  if (requests.some(request => request.loading)) return <Loading />
  const failed = requests.find(request => request.error)?.error
  if (failed) return <ErrorState message={failed} retry={() => requests.forEach(request => request.reload())} />
  const reportSections = [
    { title: 'Monitoring summary', response: summary.data },
    { title: 'Monthly performance', response: performance.data },
    { title: 'Numerical drift', response: numerical.data },
    { title: 'Categorical drift', response: categorical.data },
    { title: 'Degradation and alert history', response: alerts.data },
  ]
  return <><div className="page-heading"><div><p className="eyebrow">Report library</p><h1>Reports</h1><p className="page-description">Source tables from the monitoring and analysis API.</p></div></div>
    {reportSections.map(({ title, response }) => {
      const rows = response?.data || []
      return <section className="chart-card" key={title}><div className="card-heading"><div><h3>{title}</h3><span>{response?.available ? `${response.row_count} reported rows` : 'Report status returned by API'}</span></div></div>{rows.length ? <DataTable rows={rows} /> : <EmptyState message={response?.message || 'No report rows are available.'} />}</section>
    })}
  </>
}

function AboutProject() {
  const repositoryUrl = import.meta.env.VITE_GITHUB_REPOSITORY_URL?.trim()
  return <><div className="page-heading"><div><p className="eyebrow">Project showcase</p><h1>About this project</h1><p className="page-description">An end-to-end demonstration of model inference, performance monitoring, and statistical drift analysis.</p></div></div>
    <section className="about-hero"><div className="about-orb"><BrainCircuit size={34} /></div><div><span className="eyebrow">ML observability</span><h2>Make model health easier to inspect.</h2><p>The system serves a saved hotel booking cancellation model through FastAPI and presents its baseline metrics, historical monitoring reports, FDR-corrected drift findings, and degradation alerts in a React dashboard.</p></div></section>
    <div className="about-grid"><section className="chart-card about-card"><h3>Key features</h3><ul><li>Prediction requests using the saved model</li><li>Baseline model metrics and artifact health</li><li>Monthly performance monitoring reports</li><li>Numerical and categorical drift results with corrected findings</li><li>Historical degradation threshold statuses</li></ul></section><section className="chart-card about-card"><h3>Technology stack</h3><div className="tag-list">{['React', 'TypeScript', 'Vite', 'FastAPI', 'scikit-learn', 'Pandas', 'Recharts'].map(item => <span key={item}>{item}</span>)}</div></section></div>
    <section className="chart-card architecture-card"><div className="card-heading"><div><h3>System architecture</h3><span>Request and report flow</span></div></div><div className="architecture-flow"><div><strong>React + TypeScript</strong><small>Dashboard, charts, prediction form</small></div><ArrowRight /><div><strong>FastAPI</strong><small>Prediction and report endpoints</small></div><ArrowRight /><div><strong>Saved model + reports</strong><small>Inference artifact and analysis outputs</small></div></div></section>
    <section className="poster-card"><div><span className="eyebrow">Project poster</span><h2>Monitoring from prediction to drift analysis</h2><p>Overview · saved-model inference · performance metrics · drift tests · alert reporting</p></div><div className="poster-mark"><Gauge size={54} /><span>MODEL<br/>OBSERVABILITY</span></div></section>
    <div className="repository-card"><div><h3>Source repository</h3><p>{repositoryUrl ? 'Repository URL configured in frontend environment.' : 'Configure VITE_GITHUB_REPOSITORY_URL in the frontend environment to link your repository.'}</p></div>{repositoryUrl ? <a className="secondary-button" href={repositoryUrl} target="_blank" rel="noreferrer">View repository <ArrowRight size={16}/></a> : <span className="badge">Not configured</span>}</div>
    <div className="notice">Authentication is not implemented by the current backend. The login screen is a visual placeholder and does not send credentials or provide account security.</div>
  </>
}

function Landing() {
  return <div className="public-page"><header className="public-header"><Link to="/" className="brand public-brand"><span className="brand-mark"><BrainCircuit size={22}/></span><span><strong>ModelWatch</strong><small>ML performance observability</small></span></Link><nav><a href="#capabilities">Capabilities</a><a href="#architecture">Architecture</a><Link to="/login" className="secondary-button">Login <ArrowRight size={16}/></Link></nav></header>
    <main className="landing-main"><div className="hero-copy"><span className="hero-kicker"><span className="live-dot"/>MODEL MONITORING & DRIFT ANALYSIS</span><h1>See the signals<br/>behind your <span>model.</span></h1><p>Explore saved-model predictions, historical performance, statistical feature drift, and degradation reports in one focused workspace.</p><div className="hero-actions"><Link to="/dashboard" className="primary-button">Explore dashboard <ArrowRight size={17}/></Link><Link to="/login" className="hero-login">Login <ArrowRight size={15}/></Link></div><div className="hero-footnote"><ShieldCheck size={16}/> Uses project API data. Authentication is not configured.</div></div><div className="hero-visual"><div className="visual-glow"/><div className="mini-window"><div className="mini-window-head"><span/><span/><span/><small>MODEL HEALTH OVERVIEW</small></div><div className="mini-window-body"><div className="mock-label">Illustrative preview · not live report data</div><div className="mock-chart"><svg viewBox="0 0 520 170" role="img" aria-label="Decorative chart illustration"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#a78bfa" stopOpacity=".4"/><stop offset="1" stopColor="#a78bfa" stopOpacity="0"/></linearGradient></defs><path d="M12 135 C60 119 62 91 108 105 S168 142 210 95 S270 113 312 69 S376 87 410 52 S463 75 508 23 L508 170 L12 170 Z" fill="url(#chartFill)"/><path d="M12 135 C60 119 62 91 108 105 S168 142 210 95 S270 113 312 69 S376 87 410 52 S463 75 508 23" fill="none" stroke="#b49aff" strokeWidth="4" strokeLinecap="round"/></svg></div><div className="mock-pills"><span><i className="purple-dot"/>Baseline metrics</span><span><i className="cyan-dot"/>Drift findings</span><span><i className="amber-dot"/>Alert reports</span></div></div></div></div><div className="landing-strip" id="capabilities"><span><BarChart3/>Historical performance</span><span><Activity/>Feature drift reports</span><span><BellRing/>Degradation status</span><span><BrainCircuit/>Saved-model predictions</span></div>
    <section className="landing-details" id="architecture"><div><span className="eyebrow">Built for inspection</span><h2>One view from model output to monitoring evidence.</h2></div><p>Move from baseline metrics to monthly reports, examine FDR-corrected feature findings, and submit booking details to the existing prediction endpoint. Drift is presented as a statistical signal—not proof of degraded model performance.</p></section>
    </main><footer className="public-footer"><span>ModelWatch · ML Model Performance Degradation</span><Link to="/about">About this project <ArrowRight size={14}/></Link></footer>
  </div>
}

function LoginPage() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setMessage('Authentication is not available: no login endpoint is configured, and your credentials were not sent.')
  }
  return <div className="login-page"><Link to="/" className="login-back"><ArrowDownRight size={16}/> Back to project</Link><section className="login-card"><div className="login-brand"><span className="brand-mark"><BrainCircuit size={23}/></span><span><strong>ModelWatch</strong><small>Model observability workspace</small></span></div><span className="eyebrow">WELCOME</span><h1>Sign in to your workspace</h1><p className="login-intro">Access to project authentication is not configured.</p><form onSubmit={submit}><label>Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@company.com"/></label><label>Password<span className="password-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password"/><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label><div className="login-options"><label className="remember-option"><input type="checkbox"/> Remember me</label><button type="button" className="text-button" onClick={() => setMessage('Password recovery is not available because authentication is not configured.')}>Forgot password?</button></div><button type="submit" className="primary-button login-submit"><LockKeyhole size={16}/> Sign in</button></form>{message && <div className="notice login-notice" role="status">{message}</div>}<div className="login-signup">New to the project? <button type="button" className="text-button" onClick={() => setMessage('Account creation is not supported by the current backend.')}>Sign up</button></div><button className="secondary-button explore-button" onClick={() => navigate('/dashboard')}>Explore the dashboard without signing in <ArrowRight size={15}/></button><div className="login-security"><ShieldCheck size={15}/> Demo UI only · Credentials are never submitted</div></section><div className="login-side"><span className="eyebrow">MODEL HEALTH, MADE VISIBLE</span><h2>Observe performance.<br/><span>Investigate change.</span></h2><p>Explore this project’s saved-model predictions and historical monitoring reports.</p><div className="login-side-art"><Activity size={80}/><div className="art-ring"/></div></div></div>
}

function WorkspaceLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('modelwatch-theme') !== 'light')
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const location = useLocation()
  const currentLabel = navItems.find(item => item.to === location.pathname)?.label || 'Workspace'
  const matchingPages = navItems.filter(item => item.label.toLowerCase().includes(search.toLowerCase()))
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('modelwatch-theme', dark ? 'dark' : 'light') }, [dark])
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInput.current?.focus()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])
  return <div className="app-shell"><aside className={menuOpen ? 'sidebar open' : 'sidebar'}><Link to="/dashboard" className="brand"><div className="brand-mark"><BrainCircuit size={22}/></div><div><strong>ModelWatch</strong><span>ML observability</span></div><button type="button" className="icon-button close-menu" onClick={event => { event.preventDefault(); setMenuOpen(false) }}><X size={18}/></button></Link><div className="nav-caption">WORKSPACE</div><nav>{navItems.map(({to,label,icon:Icon})=><NavLink key={to} to={to} end onClick={()=>setMenuOpen(false)}><Icon size={18}/><span>{label}</span>{label==='Alerts' && <span className="nav-indicator"/>}</NavLink>)}</nav><div className="sidebar-note"><ShieldCheck size={16}/><span><strong>API integration</strong><small>FastAPI service configured</small></span></div><div className="sidebar-footer"><span>ML Model Monitoring</span><span className="version-pill">Workspace</span></div></aside>{menuOpen && <button className="backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}<main className="workspace-main"><header className="workspace-header"><button className="icon-button menu-button" onClick={()=>setMenuOpen(true)} aria-label="Open navigation"><Menu size={20}/></button><div className="header-context"><small>WORKSPACE / {currentLabel.toUpperCase()}</small><strong>{currentLabel}</strong></div><div className="header-search"><Search size={17}/><input ref={searchInput} aria-label="Search pages" value={search} onFocus={() => setSearchOpen(true)} onChange={event => { setSearch(event.target.value); setSearchOpen(true) }} onKeyDown={event => { if (event.key === 'Escape') setSearchOpen(false) }} placeholder="Search pages..."/><kbd>Ctrl K</kbd>{searchOpen && search && <div className="search-results">{matchingPages.length ? matchingPages.map(item => <Link key={item.to} to={item.to} onClick={() => { setSearch(''); setSearchOpen(false) }}><item.icon size={16}/>{item.label}<ArrowRight size={14}/></Link>) : <span>No matching pages</span>}</div>}</div><div className="header-actions"><Link to="/alerts" className="icon-button notification-button" aria-label="Open alert reports"><BellRing size={18}/></Link><button className="icon-button" onClick={()=>setDark(value=>!value)} aria-label="Toggle color theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button><div className="profile-chip"><span className="profile-avatar">ML</span><span><strong>Project</strong><small>Workspace</small></span></div></div></header><div className="content" onClick={() => searchOpen && setSearchOpen(false)}><Outlet/></div></main></div>
}

function App() {
  return <Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={<LoginPage/>}/><Route element={<WorkspaceLayout/>}><Route path="/dashboard" element={<Dashboard/>}/><Route path="/predictions" element={<Predictions/>}/><Route path="/model" element={<ModelPerformance/>}/><Route path="/model-performance" element={<Navigate to="/model" replace/>}/><Route path="/degradation" element={<DegradationAnalysis/>}/><Route path="/monitoring" element={<Monitoring/>}/><Route path="/drift" element={<DataDrift/>}/><Route path="/alerts" element={<Alerts/>}/><Route path="/reports" element={<Reports/>}/><Route path="/about" element={<AboutProject/>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes>
}

export default App
