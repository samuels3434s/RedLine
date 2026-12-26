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
  {
    name: 'P95',
    value: '0.010840',
    description: '95th percentile of clean NSRDB validation-set beat MSEs (normal-test flag rate: 2.66%).',
  },
  {
    name: 'Mean + 3σ',
    value: '0.020059',
    description: 'Validation mean (0.002801) plus three standard deviations (3 × 0.005753).',
  },
  {
    name: 'P99',
    value: '0.029848',
    description: '99th percentile of clean NSRDB validation-set beat MSEs (normal-test flag rate: 0.15%).',
    isDefault: true,
  },
]

const pipeline = [
  {
    icon: Activity,
    number: '01',
    title: 'Validation & rate conversion',
    description:
      'Checks CSV format, single-channel mV input, 10 s–10 min duration, and detects source frequency (100–2000 Hz) before polyphase resampling to 128 Hz.',
  },
  {
    icon: AudioWaveform,
    number: '02',
    title: 'R-peak detection',
    description:
      'WFDB XQRS (xqrs_detect) locates heartbeat reference points directly on the 128 Hz signal. Recordings with fewer than 10 peaks are rejected.',
  },
  {
    icon: Filter,
    number: '03',
    title: 'Bandpass filtering',
    description:
      'A fourth-order Butterworth bandpass filter (0.5–40 Hz) is applied with zero-phase forward-backward filtering (scipy.signal.sosfiltfilt).',
  },
  {
    icon: GitBranch,
    number: '04',
    title: 'Beat segmentation',
    description:
      'Extracts 600 ms windows (0.2 s before to 0.4 s after each R-peak, ~77 samples at 128 Hz) and linearly interpolates each beat to 140 samples.',
  },
  {
    icon: BrainCircuit,
    number: '05',
    title: 'Normalization & reconstruction',
    description:
      'Each beat is Z-score normalized using saved training statistics and passed through the 1D convolutional autoencoder to reconstruct the waveform.',
  },
  {
    icon: ChartNoAxesCombined,
    number: '06',
    title: 'MSE scoring & flagging',
    description:
      'Computes per-beat Mean Squared Error on the normalized 140-sample waveforms and flags beats with MSE ≥ selected threshold.',
  },
]

const architectureLayers = [
  { stage: 'Input', layer: 'InputLayer', config: 'Single-channel beat waveform', outputShape: '(140, 1)' },
  { stage: 'Encoder', layer: 'Conv1D + ReLU', config: '32 filters, kernel 7, padding=same', outputShape: '(140, 32)' },
  { stage: 'Encoder', layer: 'MaxPooling1D', config: 'Pool size 2, padding=same', outputShape: '(70, 32)' },
  { stage: 'Encoder', layer: 'Conv1D + ReLU', config: '16 filters, kernel 5, padding=same', outputShape: '(70, 16)' },
  { stage: 'Encoder', layer: 'MaxPooling1D', config: 'Pool size 2, padding=same', outputShape: '(35, 16)' },
  { stage: 'Encoder', layer: 'Conv1D + ReLU', config: '8 filters, kernel 3, padding=same', outputShape: '(35, 8)' },
  { stage: 'Bottleneck', layer: 'MaxPooling1D', config: 'Pool size 2, padding=same (name: bottleneck)', outputShape: '(18, 8)' },
  { stage: 'Decoder', layer: 'Conv1D + ReLU', config: '8 filters, kernel 3, padding=same', outputShape: '(18, 8)' },
  { stage: 'Decoder', layer: 'UpSampling1D', config: 'Size 2', outputShape: '(36, 8)' },
  { stage: 'Decoder', layer: 'Conv1D + ReLU', config: '16 filters, kernel 5, padding=same', outputShape: '(36, 16)' },
  { stage: 'Decoder', layer: 'UpSampling1D', config: 'Size 2', outputShape: '(72, 16)' },
  { stage: 'Decoder', layer: 'Conv1D + ReLU', config: '32 filters, kernel 7, padding=same', outputShape: '(72, 32)' },
  { stage: 'Decoder', layer: 'UpSampling1D', config: 'Size 2', outputShape: '(144, 32)' },
  { stage: 'Decoder', layer: 'Cropping1D', config: 'Crop (2, 2) to restore exact length', outputShape: '(140, 32)' },
  { stage: 'Output', layer: 'Conv1D (linear)', config: '1 filter, kernel 3, padding=same', outputShape: '(140, 1)' },
]

function TechnicalDetails() {
  return (
    <div className="page-content technical-page">
      <div className="technical-intro">
        <div>
          <span className="eyebrow">SYSTEM DOCUMENTATION</span>
          <h3>Inside the RedLine V2 pipeline</h3>
          <p>
            Implementation details for signal validation, resampling, preprocessing, the 1D
            convolutional autoencoder architecture, normalization, and threshold calibration.
          </p>
        </div>
        <span className="prototype-tag">V2.0</span>
      </div>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">PROCESSING WORKFLOW</span>
          <h3>From ECG signal to anomaly flag</h3>
          <p>
            End-to-end sequence executed by <code>backend/main.py</code> on uploaded CSV recordings.
          </p>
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

        <div className="technical-detail-note">
          <strong>Overlap &amp; edge handling:</strong> Peaks within 200 ms of the start or 400 ms
          of the end are edge-rejected. Windows containing another detected R-peak were excluded
          from NSRDB training and threshold calibration (87 of 15,822 windows), whereas during live
          CSV analysis overlapping windows are retained and marked <code>contains_other_r_peak</code>.
        </div>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">MODEL SPECIFICATION</span>
          <h3>V2 convolutional autoencoder</h3>
          <p>
            Trained strictly on 10,282 clean NSRDB training beats with Adam (initial learning rate
            1e-3, ReduceLROnPlateau factor 0.5), batch size 64, MSE loss, and early stopping
            (patience 6, restoring best validation weights at epoch 39).
          </p>
        </div>

        <div className="technical-spec-grid">
          <div className="technical-spec-card">
            <span>MODEL TYPE</span>
            <strong>1D CAE</strong>
            <p>Symmetric encoder–decoder trained to reconstruct input beats.</p>
          </div>
          <div className="technical-spec-card">
            <span>INPUT / OUTPUT</span>
            <strong>140 × 1</strong>
            <p>140 interpolated samples covering 600 ms around the R-peak.</p>
          </div>
          <div className="technical-spec-card">
            <span>BOTTLENECK</span>
            <strong>18 × 8</strong>
            <p>Compressed latent representation (144 feature values).</p>
          </div>
          <div className="technical-spec-card">
            <span>TRAINABLE PARAMS</span>
            <strong>7,793</strong>
            <p>0 non-trainable · 15 Keras layers (final loss 0.00249).</p>
          </div>
          <div className="technical-spec-card">
            <span>SAVED MODEL FILE</span>
            <strong>157.22 KB</strong>
            <p>redline_v2_cae.keras (160,994 bytes on disk).</p>
          </div>
          <div className="technical-spec-card">
            <span>RAW WEIGHT SIZE</span>
            <strong>30.44 KB</strong>
            <p>7,793 float32 weights (31,172 bytes uncompressed).</p>
          </div>
          <div className="technical-spec-card">
            <span>TRAINING RUN</span>
            <strong>40 epochs</strong>
            <p>Batch 64 · Adam lr=1e-3 · best val loss 0.00280 (ep. 39).</p>
          </div>
          <div className="technical-spec-card">
            <span>CONFIG ARTIFACTS</span>
            <strong>578 bytes</strong>
            <p>norm_stats.json (112 B) · v2_thresholds.json (466 B).</p>
          </div>
        </div>

        <div className="model-artifacts-bar">
          <div>
            <span>ARCHIVE ENTRY</span>
            <strong>model.weights.h5</strong>
            <small>147,600 bytes (144.14 KB)</small>
          </div>
          <div>
            <span>ARCHIVE ENTRY</span>
            <strong>config.json</strong>
            <small>13,000 bytes (12.70 KB)</small>
          </div>
          <div>
            <span>ARCHIVE ENTRY</span>
            <strong>metadata.json</strong>
            <small>64 bytes</small>
          </div>
          <div>
            <span>TOTAL ARCHIVE</span>
            <strong>redline_v2_cae.keras</strong>
            <small>160,994 bytes (0.15 MB)</small>
          </div>
        </div>

        <div className="architecture-table-wrap">
          <table className="architecture-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Layer</th>
                <th>Configuration</th>
                <th>Output shape</th>
              </tr>
            </thead>
            <tbody>
              {architectureLayers.map((row, idx) => (
                <tr key={idx} className={row.stage === 'Bottleneck' ? 'bottleneck-row' : ''}>
                  <td><strong>{row.stage}</strong></td>
                  <td><code>{row.layer}</code></td>
                  <td>{row.config}</td>
                  <td><code>{row.outputShape}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">ANOMALY SCORING</span>
          <h3>Mean squared reconstruction error</h3>
          <p>
            MSE is computed on the normalized input beat and its normalized reconstruction before
            converting the reconstructed waveform back to millivolts for visualization.
          </p>
        </div>

        <div className="mse-explanation-card">
          <div className="mse-formula">
            <span className="formula-label">PER-BEAT MSE</span>
            <div className="formula-expression">MSE = (1 / 140) Σ (xᵢ − x̂ᵢ)²</div>
            <p>where xᵢ is a normalized input sample and x̂ᵢ is its reconstructed counterpart.</p>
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
          <h3>Normalization and threshold calibration</h3>
          <p>
            Global Z-score statistics are fitted only on clean NSRDB training beats. Thresholds are
            derived strictly from the 2,708 clean NSRDB validation beats (mean 0.002801, std
            0.005753, median 0.001048) and saved in <code>v2_thresholds.json</code>.
          </p>
        </div>

        <div className="normalization-card">
          <div className="normalization-title">
            <Ruler size={19} />
            <strong>Training normalization statistics</strong>
          </div>
          <p>Source split: <code>train_clean_only</code> (10,282 NSRDB beats).</p>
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
            Normalized beat = (beat − mean) / standard deviation &nbsp;|&nbsp; Displayed mV = reconstruction × std + mean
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
        <p className="technical-footnote">
          P99 is the default threshold used when no alternative is selected. Resampling uses{' '}
          <code>scipy.signal.resample_poly</code> with <code>Fraction(128 / source_fs).limit_denominator(10000)</code>{' '}
          (exact ratio 16/45 for 360 Hz recordings).
        </p>
      </section>

      <section className="technical-section">
        <div className="technical-heading">
          <span className="eyebrow">BENCHMARK EVALUATION</span>
          <h3>MIT-BIH external dataset</h3>
        </div>

        <div className="benchmark-card">
          <div className="benchmark-icon"><Database size={22} /></div>
          <div>
            <strong>External benchmark evaluation</strong>
            <p>
              Six records (100, 106, 119, 200, 208, 213) resampled from 360 Hz to 128 Hz and
              evaluated with the frozen V2 model, normalization stats, and validation thresholds.
              See Datasets &amp; References for exact beat-symbol counts and attribution.
            </p>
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
          <p>
            A flagged beat indicates elevated reconstruction error under this model and threshold.
            It does not establish an arrhythmia or any other medical diagnosis. Results require
            appropriate clinical interpretation and validation.
          </p>
        </div>
      </div>
    </div>
  )
}

export default TechnicalDetails
