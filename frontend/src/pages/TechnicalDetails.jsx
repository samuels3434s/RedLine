import {
  Activity,
  AudioWaveform,
  BrainCircuit,
  ChartNoAxesCombined,
  Database,
  Filter,
  GitBranch,
  Ruler,
  ShieldAlert,
} from 'lucide-react'
import './TechnicalDetails.css'

const thresholds = [
  { name: 'P95', value: '0.010840', description: '95th-percentile threshold' },
  { name: 'P99', value: '0.029848', description: '99th-percentile threshold', isDefault: true },
  { name: 'Mean + 3 SD', value: '0.020059', description: 'Validation mean plus three standard deviations' },
]

const pipeline = [
  {
    icon: Activity,
    number: '01',
    title: 'Signal validation',
    description: 'Checks the uploaded single-channel ECG for valid values, signal length, sampling frequency and millivolt units.',
  },
  {
    icon: AudioWaveform,
    number: '02',
    title: 'R-peak detection',
    description: 'WFDB XQRS identifies heartbeat reference points on the original ECG signal.',
  },
  {
    icon: Filter,
    number: '03',
    title: 'Bandpass filtering',
    description: 'A fourth-order Butterworth bandpass filter (0.5–40 Hz) is applied using zero-phase filtering.',
  },
  {
    icon: GitBranch,
    number: '04',
    title: 'Beat extraction',
    description: 'Each beat window spans 0.2 seconds before and 0.4 seconds after its R-peak, then is interpolated to 140 samples.',
  },
  {
    icon: BrainCircuit,
    number: '05',
    title: 'Reconstruction',
    description: 'Saved normalization statistics prepare each beat for the convolutional autoencoder, which reconstructs the waveform.',
  },
  {
    icon: ChartNoAxesCombined,
    number: '06',
    title: 'Error-based flagging',
    description: 'Mean squared reconstruction error is compared with the selected threshold to flag beats for review.',
  },
]

function TechnicalDetails() {
  return (
    <div className="page-content technical-page">
      <div className="technical-intro">
        <div>
          <span className="eyebrow">SYSTEM DOCUMENTATION</span>
          <h3>Inside the RedLine V2 pipeline</h3>
          <p>Technical overview of signal preparation, model inference and reconstruction-error evaluation.</p>
        </div>
        <span className="prototype-tag">V2.0</span>
      </div>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">PROCESSING WORKFLOW</span>
          <h3>From ECG signal to anomaly flag</h3>
        </div>

        <div className="pipeline-grid">
          {pipeline.map(({ icon: Icon, number, title, description }) => (
            <article className="pipeline-card" key={number}>
              <div className="pipeline-top">
                <span className="pipeline-icon"><Icon size={19} /></span>
                <span className="pipeline-number">{number}</span>
              </div>
              <h4>{title}</h4>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">MODEL SPECIFICATION</span>
          <h3>V2 convolutional autoencoder</h3>
        </div>

        <div className="technical-spec-grid">
          <div className="technical-spec-card">
            <span>MODEL TYPE</span>
            <strong>Convolutional autoencoder</strong>
            <p>Learns to reconstruct the input ECG beat.</p>
          </div>
          <div className="technical-spec-card">
            <span>INPUT SHAPE</span>
            <strong>140 × 1</strong>
            <p>140 time samples, one signal channel.</p>
          </div>
          <div className="technical-spec-card">
            <span>OUTPUT SHAPE</span>
            <strong>140 × 1</strong>
            <p>Reconstructed beat with the same dimensions.</p>
          </div>
          <div className="technical-spec-card">
            <span>MODEL PARAMETERS</span>
            <strong>7,793</strong>
            <p>Parameter count reported by the loaded model.</p>
          </div>
        </div>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">ANOMALY SCORING</span>
          <h3>Mean squared reconstruction error</h3>
          <p>The model compares the normalized input beat with its reconstruction. A larger error indicates a greater difference between the two waveforms.</p>
        </div>

        <div className="mse-explanation-card">
          <div className="mse-formula">
            <span className="formula-label">PER-BEAT MSE</span>
            <div className="formula-expression">MSE = (1 / 140) Σ (xᵢ − x̂ᵢ)²</div>
            <p>where xᵢ is an input sample and x̂ᵢ is its reconstructed counterpart.</p>
          </div>
          <div className="mse-rule">
            <span className="formula-label">DECISION RULE</span>
            <strong>MSE ≥ threshold</strong>
            <p>The beat is flagged when its reconstruction error meets or exceeds the selected threshold.</p>
          </div>
        </div>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">SAVED CONFIGURATION</span>
          <h3>Normalization and thresholds</h3>
        </div>

        <div className="normalization-card">
          <div className="normalization-title">
            <Ruler size={19} />
            <strong>Training normalization statistics</strong>
          </div>
          <p>Saved statistics derived from the clean training split.</p>
          <div className="normalization-values">
            <div>
              <span>Mean</span>
              <strong>0.01488566</strong>
            </div>
            <div>
              <span>Standard deviation</span>
              <strong>0.40195024</strong>
            </div>
          </div>
          <div className="normalization-equation">
            Normalized beat = (beat − mean) / standard deviation
          </div>
        </div>

        <div className="threshold-grid">
          {thresholds.map((item) => (
            <div className={`threshold-card ${item.isDefault ? 'threshold-default' : ''}`} key={item.name}>
              <div className="threshold-card-top">
                <strong>{item.name}</strong>
                {item.isDefault && <span>DEFAULT</span>}
              </div>
              <div className="threshold-value">{item.value}</div>
              <p>{item.description}</p>
            </div>
          ))}
        </div>
        <p className="technical-footnote">P99 is the default threshold used when no alternative is selected. Threshold values are loaded from the saved V2 configuration.</p>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">BENCHMARK EVALUATION</span>
          <h3>MIT-BIH dataset</h3>
        </div>

        <div className="benchmark-card">
          <div className="benchmark-icon"><Database size={22} /></div>
          <div>
            <strong>External benchmark evaluation</strong>
            <p>The performance dashboard reports evaluation results using selected MIT-BIH benchmark recordings, including ROC-AUC, reconstruction-error distributions and threshold comparisons.</p>
          </div>
          <div className="benchmark-count">
            <strong>15,089</strong>
            <span>evaluated beats</span>
          </div>
        </div>
      </section>

      <div className="technical-disclaimer">
        <ShieldAlert size={20} />
        <div>
          <strong>Research prototype — not a diagnostic device</strong>
          <p>A flagged beat indicates elevated reconstruction error under this model and threshold. It does not establish an arrhythmia or any other medical diagnosis. Results require appropriate clinical interpretation and validation.</p>
        </div>
      </div>
    </div>
  )
}

export default TechnicalDetails
