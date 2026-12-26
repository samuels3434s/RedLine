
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
import { Skeleton } from '../components/Skeleton'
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

const splitOrder = ['train', 'validation', 'normal_test']

const splitLabels = {
  train: 'Training',
  validation: 'Validation',
  normal_test: 'Internal normal test',
}

function PerformanceSkeleton() {
  return (
    <div className="page-content performance-page" aria-busy="true" aria-label="Loading evaluation results">
      <div className="performance-intro">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '60%', maxWidth: 420 }}>
          <Skeleton width={130} height={10} />
          <Skeleton width="72%" height={24} />
          <Skeleton width="95%" height={12} />
        </div>
        <Skeleton width={118} height={26} radius={5} />
      </div>

      <div className="performance-metrics-grid">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div className="performance-metric" key={idx}>
            <Skeleton width={38} height={38} radius={9} />
            <Skeleton width="55%" height={10} style={{ marginTop: 6 }} />
            <Skeleton width="68%" height={28} />
            <Skeleton width="78%" height={11} />
          </div>
        ))}
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skeleton width={110} height={10} />
            <Skeleton width={160} height={22} />
          </div>
          <Skeleton width={85} height={14} />
        </div>
        <div className="performance-chart-card">
          <Skeleton width="100%" height={310} radius={8} />
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skeleton width={125} height={10} />
            <Skeleton width={210} height={22} />
          </div>
        </div>
        <div className="performance-chart-card">
          <Skeleton width="100%" height={310} radius={8} />
          <div className="mse-statistics">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx}>
                <Skeleton width="65%" height={10} />
                <Skeleton width="50%" height={18} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '55%', maxWidth: 380 }}>
            <Skeleton width={120} height={10} />
            <Skeleton width="65%" height={22} />
            <Skeleton width="95%" height={12} />
          </div>
          <Skeleton width={95} height={26} radius={5} />
        </div>
        <div className="performance-table-wrap">
          <div style={{ display: 'grid', gap: 14 }}>
            <Skeleton width="100%" height={36} radius={6} />
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} width="100%" height={42} radius={6} />
            ))}
          </div>
        </div>
        <div className="confusion-grid">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div className="confusion-card" key={idx}>
              <Skeleton width={70} height={16} />
              <Skeleton width={135} height={11} />
              <div className="confusion-values">
                {Array.from({ length: 4 }).map((__, cIdx) => (
                  <div key={cIdx}>
                    <Skeleton width="75%" height={10} />
                    <Skeleton width="55%" height={18} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Skeleton width={120} height={10} />
            <Skeleton width={200} height={22} />
          </div>
          <Skeleton width={95} height={14} />
        </div>
        <div className="performance-table-wrap">
          <div style={{ display: 'grid', gap: 14 }}>
            <Skeleton width="100%" height={36} radius={6} />
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} width="100%" height={38} radius={6} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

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
    return <PerformanceSkeleton />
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

  const orderedSplits = [...preprocessing.splits].sort(
    (a, b) => splitOrder.indexOf(a.split) - splitOrder.indexOf(b.split)
  )

  return (
    <div className="page-content performance-page">
      <div className="performance-intro">
        <div>
          <span className="eyebrow">INDEPENDENT EXTERNAL EVALUATION</span>
          <h3>MIT-BIH performance</h3>
          <p>
            Retrospective beat-level results on 6 MIT-BIH Arrhythmia Database records
            (100, 106, 119, 200, 208, 213), resampled from 360 Hz to 128 Hz. These
            recordings were not used for training or threshold calibration.
          </p>
        </div>
        <span className="prototype-tag">EXTERNAL EVAL</span>
      </div>

      <div className="performance-metrics-grid">
        <MetricCard
          icon={Database}
          label="EVALUATED BEATS"
          value={evaluation.total_beats.toLocaleString()}
          detail={`${evaluation.dataset} · 6 external records`}
          color="teal"
        />
        <MetricCard
          icon={HeartPulse}
          label="NORMAL BEATS (N)"
          value={evaluation.normal_beats.toLocaleString()}
          detail="MIT-BIH symbol N annotations"
          color="teal"
        />
        <MetricCard
          icon={Activity}
          label="NON-N (GROUPED)"
          value={evaluation.abnormal_beats.toLocaleString()}
          detail="Mostly V (3,003) and F (736) beats"
          color="crimson"
        />
        <MetricCard
          icon={Target}
          label="ROC-AUC"
          value={evaluation.roc_auc.toFixed(4)}
          detail="Threshold-independent separation"
          color="crimson"
        />
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">DISCRIMINATION</span>
            <h3>ROC curve</h3>
            <p>
              Compares true-positive rate (non-N recall) against false-positive rate
              (normal beats flagged) across all possible MSE thresholds.
            </p>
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
                tick={{ fontSize: 11 }}
                label={{ value: 'False positive rate (%)', position: 'insideBottom', offset: -5, fontSize: 11 }}
              />
              <YAxis
                type="number"
                dataKey="tprPercent"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11 }}
                label={{ value: 'True positive rate (%)', angle: -90, position: 'insideLeft', fontSize: 11 }}
              />
              <Tooltip
                formatter={(value) => `${Number(value).toFixed(2)}%`}
                labelFormatter={(value) => `FPR: ${Number(value).toFixed(2)}%`}
              />
              <Legend verticalAlign="top" height={30} />
              <Line
                type="monotone"
                dataKey="tprPercent"
                stroke={COLORS.crimson}
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 4 }}
                name="RedLine V2 CAE"
              />
              <Line
                type="linear"
                dataKey="fprPercent"
                stroke="#AAB2BC"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                dot={false}
                activeDot={false}
                name="Random baseline (AUC = 0.50)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">ERROR DISTRIBUTION</span>
            <h3>Normal vs non-N grouped MSE</h3>
            <p>
              Distribution of beat-level reconstruction Mean Squared Error (40 histogram bins).
              Greater separation between teal and crimson bars indicates stronger discrimination.
            </p>
          </div>
        </div>

        <div className="performance-chart-card">
          <ResponsiveContainer width="100%" height={310}>
            <BarChart data={distribution}>
              <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" />
              <XAxis
                dataKey="mse"
                type="number"
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => Number(v).toFixed(3)}
                label={{ value: 'Mean squared error (MSE)', position: 'insideBottom', offset: -5, fontSize: 11 }}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                labelFormatter={(v) => `MSE bin center: ${Number(v).toFixed(5)}`}
              />
              <Legend verticalAlign="top" height={30} />
              <Bar dataKey="normal" fill={COLORS.teal} name="Normal (N)" />
              <Bar dataKey="abnormal" fill={COLORS.crimson} name="Non-N grouped" />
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
              <span>Non-N mean MSE</span>
              <strong>{decimal(mse_statistics.abnormal_mean)}</strong>
            </div>
            <div>
              <span>Non-N median MSE</span>
              <strong>{decimal(mse_statistics.abnormal_median)}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="performance-section">
        <div className="performance-section-heading">
          <div>
            <span className="eyebrow">CALIBRATED OPERATING POINTS</span>
            <h3>Threshold comparison on MIT-BIH</h3>
            <p>
              Thresholds were calibrated strictly on clean NSRDB validation beats and applied
              unchanged to MIT-BIH. Lower thresholds increase recall but also raise the
              normal-beat false-positive rate (FPR).
            </p>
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
                <th>Recall (Sensitivity)</th>
                <th>F1 score</th>
                <th>Normal FPR</th>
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
              <span>Threshold MSE: {item.threshold.toFixed(6)}</span>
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
            <span className="eyebrow">NSRDB DEVELOPMENT DATA</span>
            <h3>Preprocessing summary by split</h3>
            <p>
              Recording-level splits from the Normal Sinus Rhythm Database (128 Hz, ECG1,
              10 minutes per recording). Overlapping windows containing another detected R-peak
              were excluded from the clean beats used for training and threshold calibration.
            </p>
          </div>
          <span className="performance-chart-note">
            {preprocessing.total_records} NSRDB recordings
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
                <th>Overlaps excluded</th>
              </tr>
            </thead>
            <tbody>
              {orderedSplits.map((split) => (
                <tr key={split.split}>
                  <td><strong>{splitLabels[split.split] || split.split.replace('_', ' ')}</strong></td>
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
        These are retrospective beat-level benchmark results from six selected MIT-BIH recordings
        using an experiment-specific binary grouping (N vs non-N, dominated by V annotations).
        They do not establish clinical accuracy, episode-level alarm performance, or diagnostic
        reliability.
      </p>
    </div>
  )
}

export default Performance
