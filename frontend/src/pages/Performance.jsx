
import { useEffect, useState } from 'react'
import {
  Activity,
  Database,
  HeartPulse,
  Target,
  AlertCircle,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from 'recharts'
import { getDashboard } from '../services/api'
import './Performance.css'

const COLORS = {
  navy: '#142235',
  slate: '#303943',
  crimson: '#D62839',
  teal: '#168C91',
  border: '#E5E9EE',
}

const thresholdLabels = {
  p95: 'P95',
  mean_plus_3std: 'Mean + 3σ',
  p99: 'P99',
}

const percent = (value) => `${(value * 100).toFixed(2)}%`

const decimal = (value) => Number(value).toFixed(4)

function MetricCard({ icon: Icon, label, value, detail, color }) {
  return (
    <div className="performance-metric">
      <div className={`performance-metric-icon ${color}`}>
        <Icon size={20} />
      </div>
      <span className="performance-metric-label">{label}</span>
      <strong>{value}</strong>
      <span className="performance-metric-detail">{detail}</span>
    </div>
  )
}

function Performance() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadDashboard() {
      try {
        const data = await getDashboard()

        if (!cancelled) {
          setDashboard(data)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load performance data.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="page-content">
        <div className="performance-state">
          <Activity size={28} />
          <p>Loading evaluation results...</p>
        </div>
      </div>
    )
  }

  if (error || !dashboard || dashboard.status !== 'success') {
    return (
      <div className="page-content">
        <div className="performance-error">
          <AlertCircle size={22} />
          <div>
            <strong>Unable to load dashboard</strong>
            <p>{error || 'The backend returned an unexpected response.'}</p>
          </div>
        </div>
      </div>
    )
  }

  const { evaluation, roc_curve, threshold_comparison,
    mse_distribution, mse_statistics, preprocessing } = dashboard

  const thresholds = ['p95', 'mean_plus_3std', 'p99'].map((key) => ({
    key,
    label: thresholdLabels[key],
    ...threshold_comparison[key],
  }))

  const distribution = mse_distribution.map((item) => ({
    ...item,
    mse: (item.bin_start + item.bin_end) / 2,
  }))

  const rocData = roc_curve.map((point) => ({
    ...point,
    fprPercent: point.fpr * 100,
    tprPercent: point.tpr * 100,
  }))

  return (
    <div className="page-content performance-page">
      <div className="performance-intro">
        <div>
          <span className="eyebrow">EXTERNAL EVALUATION</span>
          <h3>MIT-BIH performance</h3>
          <p>
            Evaluation results from the selected MIT-BIH benchmark recordings.
          </p>
        </div>
        <span className="prototype-tag">RESEARCH RESULTS</span>
      </div>

      <div className="performance-metrics-grid">
        <MetricCard
          icon={Database}
          label="TOTAL BEATS"
          value={evaluation.total_beats.toLocaleString()}
          detail={evaluation.dataset}
          color="teal"
        />
        <MetricCard
          icon={HeartPulse}
          label="NORMAL BEATS"
          value={evaluation.normal_beats.toLocaleString()}
          detail="Reference labels"
          color="teal"
        />
        <MetricCard
          icon={Activity}
          label="ABNORMAL BEATS"
          value={evaluation.abnormal_beats.toLocaleString()}
          detail="Reference labels"
          color="crimson"
        />
        <MetricCard
          icon={Target}
          label="ROC-AUC"
          value={evaluation.roc_auc.toFixed(4)}
          detail="Threshold-independent metric"
          color="crimson"
        />
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">DISCRIMINATION</span>
            <h3>ROC curve</h3>
          </div>
          <span className="performance-chart-note">
            AUC: {evaluation.roc_auc.toFixed(4)}
          </span>
        </div>

        <div className="performance-chart-card">
          <ResponsiveContainer width="100%" height={310}>
            <LineChart data={rocData}>
              <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="fprPercent"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                label={{ value: 'False positive rate', position: 'insideBottom', offset: -5 }}
              />
              <YAxis
                type="number"
                dataKey="tprPercent"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                label={{ value: 'True positive rate', angle: -90, position: 'insideLeft' }}
              />
              <Tooltip
                formatter={(value) => `${Number(value).toFixed(2)}%`}
                labelFormatter={(value) => `FPR: ${Number(value).toFixed(2)}%`}
              />
              <Line
                type="monotone"
                dataKey="tprPercent"
                stroke={COLORS.crimson}
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 4 }}
                name="ROC curve"
              />
              <Line
                type="linear"
                dataKey="fprPercent"
                stroke="#AAB2BC"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                dot={false}
                activeDot={false}
                name="Random baseline"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">ERROR DISTRIBUTION</span>
            <h3>Normal vs abnormal MSE</h3>
          </div>
        </div>

        <div className="performance-chart-card">
          <ResponsiveContainer width="100%" height={310}>
            <BarChart data={distribution}>
              <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" />
              <XAxis
                dataKey="mse"
                type="number"
                tickFormatter={(v) => Number(v).toFixed(3)}
                label={{ value: 'Mean squared error', position: 'insideBottom', offset: -5 }}
              />
              <YAxis />
              <Tooltip
                labelFormatter={(v) => `MSE: ${Number(v).toFixed(5)}`}
              />
              <Legend />
              <Bar dataKey="normal" fill={COLORS.teal} name="Normal" />
              <Bar dataKey="abnormal" fill={COLORS.crimson} name="Abnormal" />
            </BarChart>
          </ResponsiveContainer>

          <div className="mse-statistics">
            <div>
              <span>Normal mean MSE</span>
              <strong>{decimal(mse_statistics.normal_mean)}</strong>
            </div>
            <div>
              <span>Normal median MSE</span>
              <strong>{decimal(mse_statistics.normal_median)}</strong>
            </div>
            <div>
              <span>Abnormal mean MSE</span>
              <strong>{decimal(mse_statistics.abnormal_mean)}</strong>
            </div>
            <div>
              <span>Abnormal median MSE</span>
              <strong>{decimal(mse_statistics.abnormal_median)}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">OPERATING POINTS</span>
            <h3>Threshold comparison</h3>
            <p>Each threshold produces a different sensitivity and false-positive trade-off.</p>
          </div>
          <span className="prototype-tag">DEFAULT: P99</span>
        </div>

        <div className="performance-table-wrap">
          <table className="performance-table">
            <thead>
              <tr>
                <th>Threshold</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1 score</th>
                <th>FPR</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((item) => (
                <tr key={item.key} className={item.key === 'p99' ? 'default-threshold' : ''}>
                  <td>
                    <strong>{item.label}</strong>
                    {item.key === 'p99' && <span className="default-label">DEFAULT</span>}
                  </td>
                  <td>{percent(item.accuracy)}</td>
                  <td>{percent(item.precision)}</td>
                  <td>{percent(item.recall)}</td>
                  <td>{percent(item.f1_score)}</td>
                  <td>{percent(item.false_positive_rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="confusion-grid">
          {thresholds.map((item) => (
            <div className="confusion-card" key={item.key}>
              <strong>{item.label}</strong>
              <span>Threshold: {item.threshold.toFixed(6)}</span>
              <div className="confusion-values">
                <div><span>True negatives</span><b>{item.true_negative.toLocaleString()}</b></div>
                <div><span>False positives</span><b>{item.false_positive.toLocaleString()}</b></div>
                <div><span>False negatives</span><b>{item.false_negative.toLocaleString()}</b></div>
                <div><span>True positives</span><b>{item.true_positive.toLocaleString()}</b></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">DATA PREPARATION</span>
            <h3>Preprocessing summary</h3>
          </div>
          <span className="performance-chart-note">
            {preprocessing.total_records} recordings
          </span>
        </div>

        <div className="performance-table-wrap">
          <table className="performance-table">
            <thead>
              <tr>
                <th>Split</th>
                <th>Records</th>
                <th>Detected peaks</th>
                <th>Valid windows</th>
                <th>Clean windows</th>
                <th>Overlaps</th>
              </tr>
            </thead>
            <tbody>
              {preprocessing.splits.map((split) => (
                <tr key={split.split}>
                  <td><strong>{split.split.replace('_', ' ')}</strong></td>
                  <td>{split.records}</td>
                  <td>{split.detected_r_peaks.toLocaleString()}</td>
                  <td>{split.valid_windows.toLocaleString()}</td>
                  <td>{split.clean_windows.toLocaleString()}</td>
                  <td>{split.overlap_windows.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="performance-disclaimer">
        These are experimental benchmark results on selected MIT-BIH recordings.
        They do not establish clinical performance or diagnostic reliability.
      </p>
    </div>
  )
}

export default Performance
