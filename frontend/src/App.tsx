import { FormEvent, useEffect, useMemo, useState } from 'react'
import { NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import {
  Activity, AlertTriangle, BarChart3, BellRing, BrainCircuit, ChevronDown,
  LayoutDashboard, Menu, Moon, RefreshCw, Sun, Table2, X,
} from 'lucide-react'
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { api, apiError } from './services/api'
import { useAuth } from './auth/AuthContext'
import { LoginPage, SignupPage } from './auth/AuthPages'
import { AlertResponse, JsonRow, PredictionRequest, PredictionResponse, ReportResponse } from './types'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/predictions', label: 'Predictions', icon: BrainCircuit },
  { to: '/model', label: 'Model Performance', icon: BarChart3 },
  { to: '/monitoring', label: 'Monitoring', icon: Activity },
  { to: '/drift', label: 'Data Drift', icon: Table2 },
  { to: '/alerts', label: 'Degradation Alerts', icon: BellRing },
]

function Loading({ message = 'Loading live data...' }: { message?: string }) {
  return <div className="loading"><span className="spinner" />{message}</div>
}

function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="error-state"><AlertTriangle size={20} /><span>{message}</span>{retry && <button onClick={retry}><RefreshCw size={15} />Retry</button>}</div>
}

function EmptyState({ message }: { message: string }) {
  return <div className="empty-state"><Table2 size={24} /><span>{message}</span></div>
}

function MetricCard({ label, value, tone = 'blue' }: { label: string; value: string; tone?: 'blue'|'green'|'amber'|'red' }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}><Activity size={18} /></div><div><p>{label}</p><strong>{value}</strong></div></div>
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
  const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
  return <div className="chart-card"><div className="card-heading"><h3>{title}</h3></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey={Object.keys(data[0]).find(k => /month|date/i.test(k)) || Object.keys(data[0])[0]} /><YAxis domain={[0, 'auto']} /><Tooltip /><Legend />{keys.map((key, i) => <Line key={key} type="monotone" dataKey={key} stroke={colors[i % colors.length]} strokeWidth={2} dot={{ r: 3 }} />)}</LineChart></ResponsiveContainer></div></div>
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
  const alerts = useAsync(async () => (await api.get<AlertResponse>('/alerts')).data)
  const loading = [metrics, health, apiHealth, predictionHealth, performance, drift, alerts].some(v => v.loading)
  const firstError = [metrics, health, apiHealth, predictionHealth, performance, drift, alerts].find(v => v.error)?.error
  if (loading) return <Loading />
  if (firstError) return <ErrorState message={firstError} retry={() => [metrics, health, apiHealth, predictionHealth, performance, drift, alerts].forEach(v => v.reload())} />
  const m = metrics.data?.metrics || {}
  const perf = performance.data
  const alertCounts = alerts.data?.summary_counts || {}
  const warning = Object.entries(alertCounts).find(([k]) => k.toLowerCase().includes('warning'))?.[1] ?? '—'
  const stable = Object.entries(alertCounts).find(([k]) => k.toLowerCase().includes('stable'))?.[1] ?? '—'
  return <><div className="page-heading"><div><p className="eyebrow">Overview</p><h1>Model monitoring dashboard</h1></div><StatusBadge status={health.data?.status} /></div>
    <div className="metrics-grid">
      <MetricCard label="Baseline accuracy" value={typeof m.Accuracy === 'number' ? `${(m.Accuracy * 100).toFixed(1)}%` : 'Unavailable'} />
      <MetricCard label="Precision" value={typeof m.Precision === 'number' ? `${(m.Precision * 100).toFixed(1)}%` : 'Unavailable'} tone="green" />
      <MetricCard label="Recall" value={typeof m.Recall === 'number' ? `${(m.Recall * 100).toFixed(1)}%` : 'Unavailable'} tone="amber" />
      <MetricCard label="F1 score" value={typeof m['F1 Score'] === 'number' ? `${(m['F1 Score'] * 100).toFixed(1)}%` : 'Unavailable'} tone="red" />
      <MetricCard label="ROC-AUC" value={typeof m['ROC-AUC'] === 'number' ? `${(m['ROC-AUC'] * 100).toFixed(1)}%` : 'Unavailable'} />
      <MetricCard label="Monitored records" value={perf?.data?.reduce((n, r) => n + (typeof r.Records === 'number' ? r.Records : 0), 0).toLocaleString() || 'Unavailable'} tone="green" />
    </div>
    <div className="summary-grid"><div className="chart-card"><div className="card-heading"><h3>Monthly performance trends</h3></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={perf?.data || []}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="Month" /><YAxis domain={[0,1]} /><Tooltip /><Legend /><Line type="monotone" dataKey="Accuracy" stroke="#2563eb" /><Line type="monotone" dataKey="F1 Score" stroke="#10b981" /><Line type="monotone" dataKey="ROC-AUC" stroke="#8b5cf6" /></LineChart></ResponsiveContainer></div></div>
      <div className="chart-card"><div className="card-heading"><h3>System status</h3></div><div className="alert-summary"><div><span>Backend API</span><StatusBadge status={apiHealth.data?.status} /></div><div><span>Model service</span><StatusBadge status={health.data?.status} /></div><div><span>Prediction service</span><StatusBadge status={predictionHealth.data?.status} /></div><div><span>Stable / Warning</span><strong><span className="green-text">{stable}</span> / <span className="amber-text">{warning}</span></strong></div><div><span>Drift report</span><strong>{drift.data?.available ? `${drift.data.row_count} rows` : 'Unavailable'}</strong></div></div></div></div>
    <img
      src="/ml-monitoring-poster.svg"
      alt="Illustration of model performance monitoring, data drift signals, and connected AI nodes"
      loading="lazy"
      decoding="async"
      style={{
        display: 'block',
        width: 'min(100%, 640px)',
        height: 'auto',
        margin: '18px auto 0',
        borderRadius: '12px',
      }}
    />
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
  if (models.loading || health.loading || metrics.loading) return <Loading />
  const error = models.error || health.error || metrics.error
  if (error) return <ErrorState message={error} retry={() => { models.reload(); health.reload(); metrics.reload() }} />
  const m = metrics.data?.metrics || {}
  return <><div className="page-heading"><div><p className="eyebrow">Baseline model</p><h1>Model performance</h1></div><StatusBadge status={health.data?.status} /></div><div className="metrics-grid">{[['Accuracy','Accuracy'],['Precision','Precision'],['Recall','Recall'],['F1 Score','F1 score'],['ROC-AUC','ROC-AUC']].map(([key,label]) => <MetricCard key={key} label={label} value={typeof m[key] === 'number' ? `${(m[key]*100).toFixed(1)}%` : 'Unavailable'} />)}</div><div className="info-grid"><div className="chart-card"><div className="card-heading"><h3>Model information</h3></div>{models.data?.models?.length ? <DataTable rows={models.data.models} /> : <EmptyState message="No model artifacts are available." />}</div><div className="chart-card"><div className="card-heading"><h3>Artifact health</h3></div><div className="health-list">{health.data && Object.entries(health.data).filter(([k])=>k!=='status').map(([k,v])=><div key={k}><span>{k.replace(/_/g,' ')}</span><StatusBadge status={v ? 'ready' : 'unavailable'} /></div>)}</div></div></div></>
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
  return <><div className="page-heading"><div><p className="eyebrow">Distribution analysis</p><h1>Data drift</h1></div><StatusBadge status={driftCount ? 'Drift detected' : 'No drift'} /></div><div className="notice">Statistical drift indicates a change in input distributions. It does not by itself prove model failure; assess it together with performance and degradation metrics.</div><div className="metrics-grid"><MetricCard label="Numerical findings" value={String(numRows.length)} /><MetricCard label="Categorical findings" value={String(catRows.length)} tone="green" /><MetricCard label="Drift findings" value={String(driftCount)} tone="amber" /></div><div className="chart-card"><div className="card-heading"><h3>Numerical feature drift</h3></div>{numRows.length ? <><TrendChart data={numRows.slice(0,12)} keys={['KS Statistic']} title="Top reported KS statistics" /><DataTable rows={numRows} /></> : <EmptyState message={numerical.data?.message || 'No numerical drift report.'}/>}</div><div className="chart-card"><div className="card-heading"><h3>Categorical feature drift</h3></div>{catRows.length ? <><TrendChart data={catRows} keys={['Chi2 Statistic']} title="Categorical chi-squared statistics" /><DataTable rows={catRows} /></> : <EmptyState message={categorical.data?.message || 'No categorical drift report.'}/>}</div></>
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

function RequireAuth() {
  const { user } = useAuth()
  const location = useLocation()
  return user
    ? <Outlet />
    : <Navigate to="/login" replace state={{ from: location }} />
}

function DashboardLayout({ dark, setDark }: { dark: boolean; setDark: (value: (current: boolean) => boolean) => void }) {
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const handleLogout = async () => {
    setLogoutLoading(true)
    setLogoutError('')
    try {
      await logout()
    } catch (error) {
      setLogoutError(apiError(error))
    } finally {
      setLogoutLoading(false)
    }
  }

  return <div className="app-shell"><aside className={menuOpen ? 'sidebar open' : 'sidebar'}><div className="brand"><div className="brand-mark"><BrainCircuit size={22}/></div><div><strong>ML Monitor</strong><span>Performance platform</span></div><button className="icon-button close-menu" onClick={()=>setMenuOpen(false)}><X size={18}/></button></div><nav>{navItems.map(({to,label,icon:Icon})=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setMenuOpen(false)}><Icon size={18}/><span>{label}</span></NavLink>)}</nav><div className="sidebar-footer"><span>Backend</span><StatusBadge status="API: 8000" /></div></aside>{menuOpen && <button className="backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}<main><header><button className="icon-button menu-button" onClick={()=>setMenuOpen(true)}><Menu size={20}/></button><div className="header-status"><span className="live-dot"/>Live monitoring</div><span className="user-name">{user?.full_name}</span><button className="icon-button" onClick={()=>setDark(v=>!v)} aria-label="Toggle theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button><button className="logout-button" onClick={handleLogout} disabled={logoutLoading}>{logoutLoading ? 'Signing out...' : 'Log out'}</button></header>{logoutError && <div className="auth-error logout-error" role="alert">{logoutError}</div>}<div className="content"><Outlet /></div></main></div>
}

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const { loading, user } = useAuth()
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  if (loading) return <Loading message="Checking your session..." />
  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
    <Route path="/signup" element={user ? <Navigate to="/" replace /> : <SignupPage />} />
    <Route element={<RequireAuth />}>
      <Route element={<DashboardLayout dark={dark} setDark={setDark} />}>
        <Route index element={<Dashboard />} />
        <Route path="predictions" element={<Predictions />} />
        <Route path="model" element={<ModelPerformance />} />
        <Route path="monitoring" element={<Monitoring />} />
        <Route path="drift" element={<DataDrift />} />
        <Route path="alerts" element={<Alerts />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}

export default App
