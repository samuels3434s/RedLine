
import { useState } from 'react'
import {
  Upload,
  FileText,
  Activity,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { analyzeECG } from '../services/api'
import './Analyzer.css'

const thresholdOptions = [
  { value: 'p95', label: 'P95' },
  { value: 'p99', label: 'P99' },
  { value: 'mean_plus_3std', label: 'Mean + 3σ' },
]

const formatNumber = (value, digits = 4) =>
  Number(value).toFixed(digits)

function SummaryCard({ label, value, detail, color }) {
  return (
    <div className="analyzer-summary-card">
      <span className="analyzer-summary-label">{label}</span>
      <strong className={color || ''}>{value}</strong>
      <span className="analyzer-summary-detail">{detail}</span>
    </div>
  )
}

function Analyzer() {
  const [file, setFile] = useState(null)
  const [fs, setFs] = useState('128')
  const [threshold, setThreshold] = useState('p99')
  const [result, setResult] = useState(null)
  const [selectedBeat, setSelectedBeat] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0]

    setResult(null)
    setError('')

    if (!selected) {
      setFile(null)
      return
    }

    if (!selected.name.toLowerCase().endsWith('.csv')) {
      setFile(null)
      setError('Please select a CSV file.')
      event.target.value = ''
      return
    }

    if (selected.size > 10 * 1024 * 1024) {
      setFile(null)
      setError('File size must not exceed 10 MB.')
      event.target.value = ''
      return
    }

    setFile(selected)
  }

  const handleAnalyze = async (event) => {
    event.preventDefault()

    if (!file) {
      setError('Please select an ECG CSV file first.')
      return
    }

    if (!Number.isInteger(Number(fs)) || Number(fs) !== 128) {
      setError('The current V2 pipeline requires a sampling frequency of 128 Hz.')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const data = await analyzeECG(file, Number(fs), threshold)

      setResult(data)
      setSelectedBeat(0)
    } catch (err) {
      setError(err.message || 'ECG analysis failed.')
    } finally {
      setLoading(false)
    }
  }

  const selected = result?.beats?.[selectedBeat]

  const chartData = selected
    ? selected.original.map((value, index) => ({
        sample: index,
        original: value,
        reconstructed: selected.reconstructed[index],
      }))
    : []

  const changeBeat = (direction) => {
    if (!result?.beats?.length) return

    setSelectedBeat((current) =>
      Math.max(0, Math.min(result.beats.length - 1, current + direction))
    )
  }

  return (
    <div className="page-content analyzer-page">
      <div className="analyzer-intro">
        <div>
          <span className="eyebrow">SIGNAL PROCESSING</span>
          <h3>ECG analysis</h3>
          <p>
            Upload a single-channel ECG recording to reconstruct heartbeat
            windows and calculate their reconstruction errors.
          </p>
        </div>

        <span className="prototype-tag">V2 AUTOENCODER</span>
      </div>

      <form className="analyzer-upload-card" onSubmit={handleAnalyze}>
        <div className="analyzer-card-heading">
          <div>
            <span className="eyebrow">INPUT CONFIGURATION</span>
            <h3>Upload ECG recording</h3>
          </div>
          <FileText size={22} />
        </div>

        <label className="analyzer-file-drop">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
          />

          <span className="analyzer-upload-icon">
            <Upload size={24} />
          </span>

          <strong>
            {file ? file.name : 'Choose an ECG CSV file'}
          </strong>

          <span>
            {file
              ? `${(file.size / 1024).toFixed(1)} KB`
              : 'Single-column CSV · Maximum 10 MB'}
          </span>
        </label>

        <div className="analyzer-config-grid">
          <div className="analyzer-field">
            <label htmlFor="sampling-frequency">
              Sampling frequency
            </label>
            <div className="analyzer-input-suffix">
              <input
                id="sampling-frequency"
                type="number"
                min="1"
                value={fs}
                onChange={(event) => setFs(event.target.value)}
              />
              <span>Hz</span>
            </div>
          </div>

          <div className="analyzer-field">
            <label htmlFor="threshold-select">
              Anomaly threshold
            </label>
            <select
              id="threshold-select"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
            >
              {thresholdOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="analyzer-input-note">
          Expected input: one ECG signal column in mV, sampled at 128 Hz,
          with a duration between 10 seconds and 10 minutes.
        </p>

        {error && (
          <div className="analyzer-error">
            <AlertCircle size={19} />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          className="analyzer-submit"
          disabled={loading || !file}
        >
          {loading ? (
            <>
              <Activity size={18} />
              Processing ECG...
            </>
          ) : (
            <>
              <Activity size={18} />
              Analyze ECG
            </>
          )}
        </button>
      </form>

      {result && (
        <>
          <div className="analyzer-results-heading">
            <div>
              <span className="eyebrow">ANALYSIS RESULTS</span>
              <h3>Recording summary</h3>
            </div>
            <span className="analyzer-success">
              <CheckCircle2 size={15} />
              Analysis complete
            </span>
          </div>

          <div className="analyzer-summary-grid">
            <SummaryCard
              label="DETECTED R-PEAKS"
              value={result.summary.detected_r_peaks.toLocaleString()}
              detail="Detected in original signal"
            />
            <SummaryCard
              label="VALID BEATS"
              value={result.summary.valid_beats.toLocaleString()}
              detail="Windows processed"
            />
            <SummaryCard
              label="FLAGGED BEATS"
              value={result.summary.flagged_beats.toLocaleString()}
              detail="Above selected threshold"
              color="crimson-text"
            />
            <SummaryCard
              label="FLAG RATE"
              value={`${(result.summary.flag_rate * 100).toFixed(2)}%`}
              detail="Experimental anomaly flags"
              color="crimson-text"
            />
          </div>

          <div className="analyzer-secondary-stats">
            <div>
              <span>Edge-rejected peaks</span>
              <strong>{result.summary.edge_rejected}</strong>
            </div>
            <div>
              <span>Overlapping windows</span>
              <strong>{result.summary.overlap_beats}</strong>
            </div>
            <div>
              <span>Selected threshold</span>
              <strong>{result.threshold.name.toUpperCase()}</strong>
            </div>
            <div>
              <span>Threshold value</span>
              <strong>{formatNumber(result.threshold.value, 6)}</strong>
            </div>
          </div>

          <div className="analyzer-results-heading">
            <div>
              <span className="eyebrow">BEAT INSPECTION</span>
              <h3>Waveform reconstruction</h3>
            </div>
          </div>

          <div className="analyzer-beat-card">
            <div className="analyzer-beat-toolbar">
              <div>
                <span>SELECTED BEAT</span>
                <strong>
                  {selected?.beat_number || 0} / {result.beats.length}
                </strong>
              </div>

              <div className="analyzer-beat-navigation">
                <button
                  type="button"
                  onClick={() => changeBeat(-1)}
                  disabled={selectedBeat === 0}
                  aria-label="Previous beat"
                >
                  <ChevronLeft size={19} />
                </button>

                <button
                  type="button"
                  onClick={() => changeBeat(1)}
                  disabled={selectedBeat >= result.beats.length - 1}
                  aria-label="Next beat"
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>

            {selected && (
              <>
                <div className="analyzer-beat-details">
                  <div>
                    <span>R-peak time</span>
                    <strong>
                      {formatNumber(selected.r_peak_time_seconds, 3)} s
                    </strong>
                  </div>
                  <div>
                    <span>Beat MSE</span>
                    <strong>{formatNumber(selected.mse, 6)}</strong>
                  </div>
                  <div>
                    <span>Threshold</span>
                    <strong>{formatNumber(result.threshold.value, 6)}</strong>
                  </div>
                  <div>
                    <span>Classification</span>
                    <strong className={selected.is_flagged ? 'crimson-text' : 'teal-text'}>
                      {selected.is_flagged ? 'Flagged' : 'Below threshold'}
                    </strong>
                  </div>
                </div>

                <div className="analyzer-chart-legend">
                  <span><i className="legend-original" /> Original ECG</span>
                  <span><i className="legend-reconstructed" /> Reconstructed ECG</span>
                </div>

                <div className="analyzer-waveform">
                  <ResponsiveContainer width="100%" height={320}>
                    <LineChart data={chartData}>
                      <CartesianGrid stroke="#E5E9EE" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="sample"
                        tick={{ fontSize: 11 }}
                        label={{
                          value: 'Sample index',
                          position: 'insideBottom',
                          offset: -5,
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        label={{
                          value: 'Amplitude (mV)',
                          angle: -90,
                          position: 'insideLeft',
                        }}
                      />
                      <Tooltip
                        formatter={(value) => `${Number(value).toFixed(4)} mV`}
                        labelFormatter={(value) => `Sample ${value}`}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="original"
                        name="Original ECG"
                        stroke="#168C91"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="reconstructed"
                        name="Reconstructed ECG"
                        stroke="#D62839"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="analyzer-beat-status">
                  {selected.is_flagged ? (
                    <>
                      <AlertTriangle size={18} />
                      <span>
                        This beat exceeds the selected experimental MSE threshold.
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={18} />
                      <span>
                        This beat is below the selected experimental MSE threshold.
                      </span>
                    </>
                  )}
                </div>

                {selected.contains_other_r_peak && (
                  <div className="analyzer-overlap-note">
                    <AlertCircle size={17} />
                    This window contains another detected R-peak. It is
                    retained in the analysis and marked as overlapping.
                  </div>
                )}
              </>
            )}
          </div>

          <div className="analyzer-results-heading">
            <div>
              <span className="eyebrow">BEAT-LEVEL OUTPUT</span>
              <h3>Individual beat scores</h3>
            </div>
          </div>

          <div className="analyzer-beat-table-wrap">
            <table className="analyzer-beat-table">
              <thead>
                <tr>
                  <th>Beat</th>
                  <th>R-peak time</th>
                  <th>MSE</th>
                  <th>Overlap</th>
                  <th>Status</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {result.beats.map((beat, index) => (
                  <tr
                    key={beat.beat_number}
                    className={selectedBeat === index ? 'selected-beat' : ''}
                  >
                    <td>{beat.beat_number}</td>
                    <td>{formatNumber(beat.r_peak_time_seconds, 3)} s</td>
                    <td>{formatNumber(beat.mse, 6)}</td>
                    <td>{beat.contains_other_r_peak ? 'Yes' : 'No'}</td>
                    <td>
                      <span className={beat.is_flagged ? 'beat-flagged' : 'beat-normal'}>
                        {beat.is_flagged ? 'Flagged' : 'Below threshold'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="inspect-beat-button"
                        onClick={() => setSelectedBeat(index)}
                      >
                        View beat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="analyzer-disclaimer">
            Experimental analysis only. A flagged beat indicates elevated
            reconstruction error relative to the selected threshold; it
            does not establish a clinical diagnosis or identify a specific
            cardiac condition.
          </p>
        </>
      )}
    </div>
  )
}

export default Analyzer
