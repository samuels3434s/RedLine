import {
  Activity,
  BrainCircuit,
  AlertTriangle,
  Download,
  ExternalLink,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react'
import './HowToUse.css'

const workflowSteps = [
  {
    number: 'STEP 01',
    title: 'Open ECG Analyzer',
    description: 'Select ECG Analyzer from the left sidebar to open the upload and inspection workspace.',
  },
  {
    number: 'STEP 02',
    title: 'Select a compatible CSV',
    description: 'Choose a single-channel ECG CSV file (in mV, 10 s to 10 min, max 10 MB) with timestamps or frequency metadata.',
  },
  {
    number: 'STEP 03',
    title: 'Choose an anomaly threshold',
    description: 'Pick P99 (default, conservative), Mean + 3σ (intermediate), or P95 (more sensitive).',
  },
  {
    number: 'STEP 04',
    title: 'Start the analysis',
    description: 'Click Analyze ECG to upload the recording to the RedLine V2 FastAPI backend.',
  },
  {
    number: 'STEP 05',
    title: 'Wait for processing',
    description: 'The backend detects the sampling rate, resamples to 128 Hz if needed, detects R-peaks, filters, and runs inference.',
  },
  {
    number: 'STEP 06',
    title: 'Review the summary',
    description: 'Check detected R-peaks, valid beats, flagged beats, flag rate, overlaps, and sampling-frequency metadata.',
  },
  {
    number: 'STEP 07',
    title: 'Inspect beat reconstructions',
    description: 'Use the previous/next arrows or click View beat in the table to compare original and reconstructed waveforms.',
  },
  {
    number: 'STEP 08',
    title: 'Filter beats by result',
    description: 'Switch between All, Normal (below threshold), and Anomaly (flagged) to focus on specific beats.',
  },
]

const sampleFiles = [
  {
    filename: 'mitdb_208_mlii_360hz_60s.csv',
    href: '/samples/mitdb_208_mlii_360hz_60s.csv',
    title: 'MIT-BIH Record 208 (60 s)',
    badge: 'QUICK DEMO',
    badgeClass: '',
    size: '~512 KB',
    description:
      'First 60 seconds of MIT-BIH record 208. Compact file for fast upload, resampling verification, and comparing threshold sensitivity.',
    duration: '60 s (1 min)',
    fs: '360 Hz → 128 Hz',
    channel: 'MLII (ch. 0)',
    units: 'mV',
    purpose: 'Independent external evaluation excerpt — not used to train RedLine V2.',
  },
  {
    filename: 'mitdb_213_mlii_360hz_60s.csv',
    href: '/samples/mitdb_213_mlii_360hz_60s.csv',
    title: 'MIT-BIH Record 213 (60 s)',
    badge: 'QUICK DEMO',
    badgeClass: 'crimson',
    size: '~515 KB',
    description:
      'Excerpt from 2:00 to 3:00 of MIT-BIH record 213 containing frequent multiform ventricular and fusion beats alongside normal sinus beats.',
    duration: '60 s (1 min)',
    fs: '360 Hz → 128 Hz',
    channel: 'MLII (ch. 0)',
    units: 'mV',
    purpose: 'Independent external evaluation excerpt — not used to train RedLine V2.',
  },
  {
    filename: 'test_real_ecg_208.csv',
    href: '/samples/test_real_ecg_208.csv',
    title: 'MIT-BIH Record 208 (10 min)',
    badge: 'FULL RECORD',
    badgeClass: '',
    size: '~5.0 MB',
    description:
      'The project’s original 10-minute verification recording (216,000 samples) extracted from MIT-BIH record 208.',
    duration: '600 s (10 min)',
    fs: '360 Hz → 128 Hz',
    channel: 'MLII (ch. 0)',
    units: 'mV',
    purpose: 'Independent external evaluation recording — not used to train RedLine V2.',
  },
]

const glossaryTerms = [
  {
    term: 'Detected R-peaks',
    definition:
      'Total number of heartbeat reference peaks found by WFDB XQRS on the resampled 128 Hz ECG signal.',
  },
  {
    term: 'Valid beats',
    definition:
      'Detected R-peaks that have a complete 600 ms window (200 ms before and 400 ms after the peak) inside the recording boundaries.',
  },
  {
    term: 'Flagged beats',
    definition:
      'Valid beats whose reconstruction error (MSE) is greater than or equal to the selected experimental threshold.',
  },
  {
    term: 'Flag rate',
    definition:
      'Percentage of valid beats flagged above the selected threshold (flagged beats ÷ valid beats × 100%).',
  },
  {
    term: 'Reconstruction error (MSE)',
    definition:
      'Mean Squared Error between the normalized 140-sample input beat and the autoencoder’s reconstructed output. Higher MSE means a larger mismatch.',
  },
  {
    term: 'Selected threshold',
    definition:
      'The numerical MSE cutoff (P95, Mean + 3σ, or P99) calibrated from the clean NSRDB validation split used to decide which beats are flagged.',
  },
  {
    term: 'Original waveform',
    definition:
      'The bandpass-filtered (0.5–40 Hz) ECG beat segment interpolated to 140 samples, shown as the teal line in the Analyzer chart.',
  },
  {
    term: 'Reconstructed waveform',
    definition:
      'The autoencoder’s output mapped back to millivolts using training normalization statistics, shown as the crimson line in the Analyzer chart.',
  },
  {
    term: 'Overlapping heartbeat windows',
    definition:
      'Beat windows that contain another detected R-peak within their 600 ms span. During analysis these beats are retained and explicitly labeled as overlapping.',
  },
  {
    term: 'Edge-rejected peaks',
    definition:
      'R-peaks detected too close to the start (under 200 ms) or end (under 400 ms) of the recording to form a complete beat window.',
  },
  {
    term: 'Original sampling frequency',
    definition:
      'The recording’s source sampling rate in Hz, automatically inferred from numeric timestamps or CSV header metadata (must be between 100 Hz and 2000 Hz).',
  },
  {
    term: 'Analysis sampling frequency',
    definition:
      'The fixed 128 Hz rate required by the RedLine V2 preprocessing pipeline and convolutional autoencoder.',
  },
  {
    term: 'Resampling',
    definition:
      'Polyphase rate conversion (with anti-aliasing filtering) applied automatically whenever the original sampling frequency is not already 128 Hz.',
  },
]

const thresholdOptions = [
  {
    name: 'P95',
    value: '0.010840',
    isDefault: false,
    description:
      '95th percentile of clean NSRDB validation-set beat MSEs. More sensitive: catches a larger share of unusual waveforms, but flags more normal beats.',
  },
  {
    name: 'Mean + 3σ',
    value: '0.020059',
    isDefault: false,
    description:
      'Validation MSE mean (0.002801) plus three standard deviations (3 × 0.005753). Offers an intermediate trade-off between sensitivity and false flags.',
  },
  {
    name: 'P99',
    value: '0.029848',
    isDefault: true,
    description:
      '99th percentile of clean NSRDB validation-set beat MSEs. Conservative default designed to keep false flags low on normal sinus rhythm beats.',
  },
]

function HowToUse({ onNavigate }) {
  return (
    <div className="page-content howto-page">
      <div className="howto-intro">
        <div>
          <span className="eyebrow">USER GUIDE</span>
          <h3>How to use RedLine</h3>
          <p>
            A practical walkthrough for preparing single-channel ECG CSV files, running an analysis,
            downloading verified sample recordings, and interpreting reconstruction-error results.
          </p>
        </div>
        <span className="prototype-tag">RESEARCH GUIDE</span>
      </div>

      <section className="howto-section">
        <div className="howto-heading">
          <div className="howto-heading-text">
            <span className="eyebrow">SECTION A · GETTING STARTED</span>
            <h3>What RedLine does</h3>
            <p>
              RedLine investigates reconstruction-based ECG anomaly detection. Instead of classifying
              arrhythmias by label, the model learns what typical heartbeats look like in normal
              sinus rhythm recordings and measures how faithfully it can redraw each new beat.
            </p>
          </div>
        </div>

        <div className="howto-concept-grid">
          <div className="howto-card">
            <span className="howto-card-icon teal">
              <BrainCircuit size={19} />
            </span>
            <h4>Convolutional autoencoder</h4>
            <p>
              A compact 1D neural network trained on clean beats from the PhysioNet Normal Sinus
              Rhythm Database (NSRDB). It compresses each 140-sample beat through a bottleneck and
              attempts to reconstruct the same waveform.
            </p>
          </div>

          <div className="howto-card">
            <span className="howto-card-icon teal">
              <Activity size={19} />
            </span>
            <h4>Reconstruction error (MSE)</h4>
            <p>
              After reconstruction, Mean Squared Error compares the normalized input beat against
              the model’s output. Familiar heartbeat shapes usually produce low error; unfamiliar
              shapes, artifacts, or timing shifts produce higher error.
            </p>
          </div>

          <div className="howto-card">
            <span className="howto-card-icon crimson">
              <AlertTriangle size={19} />
            </span>
            <h4>Flagged heartbeats</h4>
            <p>
              A heartbeat is flagged when its MSE meets or exceeds your chosen experimental
              threshold. Flagging marks a beat as statistically unusual relative to the
              validation baseline; it is not a clinical diagnosis.
            </p>
          </div>
        </div>

        <div className="howto-getting-started-note">
          <ShieldAlert size={19} />
          <div>
            <strong>Experimental research prototype</strong>
            <p>
              RedLine is not a clinically validated medical device and must not be used to diagnose,
              screen, monitor, or guide treatment decisions for any cardiac condition.
            </p>
          </div>
        </div>
      </section>

      <section className="howto-section">
        <div className="howto-heading">
          <div className="howto-heading-text">
            <span className="eyebrow">SECTION B · PREPARING AN ECG FILE</span>
            <h3>Supported CSV format and backend limits</h3>
            <p>
              The RedLine web analyzer accepts UTF-8 CSV files only. Formats such as EDF, WFDB
              (.dat/.hea), PDF, or multi-channel recordings are not supported directly in the
              upload interface.
            </p>
          </div>
        </div>

        <div className="howto-req-grid">
          <div className="howto-req-item">
            <span>FILE TYPE & SIZE</span>
            <strong>CSV · Max 10 MB</strong>
            <p>Plain UTF-8 .csv file containing numeric samples only.</p>
          </div>
          <div className="howto-req-item">
            <span>DURATION</span>
            <strong>10 s to 10 min</strong>
            <p>Recordings shorter than 10 s or longer than 600 s are rejected.</p>
          </div>
          <div className="howto-req-item">
            <span>CHANNEL & UNITS</span>
            <strong>1 channel · mV</strong>
            <p>Exactly one ECG signal column assumed to be in millivolts.</p>
          </div>
          <div className="howto-req-item">
            <span>SAMPLING RATE</span>
            <strong>100–2000 Hz → 128 Hz</strong>
            <p>Auto-detected from timestamps or metadata, then resampled to 128 Hz.</p>
          </div>
        </div>

        <div className="howto-csv-grid">
          <div className="howto-code-card">
            <div className="howto-code-header">
              <strong>Option 1: Timestamp + ECG columns</strong>
              <span>RECOMMENDED</span>
            </div>
            <pre className="howto-code-block">{`timestamp,ecg
0.0,-0.105
0.0027777778,-0.105
0.0055555556,-0.105
0.0083333333,-0.105
0.0111111111,-0.105`}</pre>
            <p className="howto-code-caption">
              Accepted timestamp headers: <code>time</code>, <code>timestamp</code>,{' '}
              <code>time_s</code>, <code>time_seconds</code>, <code>seconds</code> (in seconds) or{' '}
              <code>time_ms</code>, <code>timestamp_ms</code> (in milliseconds). Timestamps must be
              strictly increasing and uniformly spaced (within 5% deviation).
            </p>
          </div>

          <div className="howto-code-card">
            <div className="howto-code-header">
              <strong>Option 2: Metadata comment + single ECG column</strong>
              <span>SUPPORTED</span>
            </div>
            <pre className="howto-code-block">{`# sampling_frequency: 360
ecg
-0.105
-0.105
-0.105
-0.105`}</pre>
            <p className="howto-code-caption">
              Also accepts <code># fs: 360</code> or <code>=</code> instead of <code>:</code>. The
              header row on the signal column is optional. If there are no timestamps and no
              comment metadata, the web analyzer cannot determine the sampling frequency
              automatically.
            </p>
          </div>
        </div>

        <div className="howto-format-note">
          <strong>Important:</strong> Multi-channel CSVs (more than one signal column), missing or
          non-numeric values, flat signals, or files with fewer than 10 detectable R-peaks are
          rejected by the backend with an explanatory error message.
        </div>
      </section>

      <section className="howto-section">
        <div className="howto-heading">
          <div className="howto-heading-text">
            <span className="eyebrow">SECTION C · ANALYZING AN ECG</span>
            <h3>Step-by-step workflow</h3>
            <p>
              Follow these eight steps to run an analysis and inspect individual heartbeat
              reconstructions.
            </p>
          </div>

          {onNavigate && (
            <button
              type="button"
              className="howto-action-btn"
              onClick={() => onNavigate('analyzer')}
            >
              Open ECG Analyzer
              <ArrowRight size={15} />
            </button>
          )}
        </div>

        <div className="howto-steps-grid">
          {workflowSteps.map((step) => (
            <div className="howto-step-card" key={step.number}>
              <span className="howto-step-num">{step.number}</span>
              <h4>{step.title}</h4>
              <p>{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="howto-section" id="sample-data">
        <div className="howto-heading">
          <div className="howto-heading-text">
            <span className="eyebrow">TRY REDLINE WITH SAMPLE DATA</span>
            <h3>Download verified sample ECG CSV files</h3>
            <p>
              Each file below is exported directly from the PhysioNet MIT-BIH Arrhythmia Database
              in RedLine’s exact <code>timestamp,ecg</code> format. Download any file and upload it
              directly in the ECG Analyzer.
            </p>
          </div>
        </div>

        <div className="howto-samples-grid">
          {sampleFiles.map((sample) => (
            <div className="howto-sample-card" key={sample.filename}>
              <div className="howto-sample-top">
                <span className={`howto-sample-badge ${sample.badgeClass}`}>
                  {sample.badge}
                </span>
                <span className="howto-sample-size">{sample.size}</span>
              </div>

              <h4>{sample.title}</h4>
              <p>{sample.description}</p>

              <div className="howto-sample-meta">
                <div>
                  <span>Duration</span>
                  <strong>{sample.duration}</strong>
                </div>
                <div>
                  <span>Sampling rate</span>
                  <strong>{sample.fs}</strong>
                </div>
                <div>
                  <span>Channel</span>
                  <strong>{sample.channel}</strong>
                </div>
                <div>
                  <span>Units</span>
                  <strong>{sample.units}</strong>
                </div>
              </div>

              <p className="howto-sample-purpose">{sample.purpose}</p>

              <a
                className="howto-download-btn"
                href={sample.href}
                download={sample.filename}
              >
                <Download size={15} />
                Download CSV
              </a>
            </div>
          ))}
        </div>

        <div className="howto-attribution-bar">
          <span>
            <strong>Attribution:</strong> Real ECG segments from the MIT-BIH Arrhythmia Database
            (Moody &amp; Mark, 2001), redistributed under{' '}
            <strong>ODC-By 1.0</strong>. Not used for RedLine V2 training.
          </span>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
            <a href="/samples/ATTRIBUTION.txt" download="ATTRIBUTION.txt">
              Attribution notice
            </a>
            <a
              href="https://physionet.org/content/mitdb/1.0.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              PhysioNet source
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      <section className="howto-section">
        <div className="howto-heading">
          <div className="howto-heading-text">
            <span className="eyebrow">SECTION D · UNDERSTANDING RESULTS</span>
            <h3>Key terms and threshold options</h3>
            <p>
              Reference definitions for every summary metric, waveform plot, and processing label
              shown after an ECG analysis completes.
            </p>
          </div>
        </div>

        <div className="howto-glossary-grid">
          {glossaryTerms.map((item) => (
            <div className="howto-glossary-card" key={item.term}>
              <strong>{item.term}</strong>
              <p>{item.definition}</p>
            </div>
          ))}
        </div>

        <div className="howto-threshold-grid">
          {thresholdOptions.map((option) => (
            <div
              className={`howto-threshold-card ${option.isDefault ? 'is-default' : ''}`}
              key={option.name}
            >
              <div className="howto-threshold-top">
                <strong>{option.name}</strong>
                {option.isDefault && <span>DEFAULT</span>}
              </div>
              <div className="howto-threshold-val">{option.value}</div>
              <p>{option.description}</p>
            </div>
          ))}
        </div>

        <div className="howto-disclaimer">
          <ShieldAlert size={20} />
          <div>
            <strong>What a flagged beat means and does not mean</strong>
            <p>
              A flagged beat indicates that its reconstruction MSE is equal to or above the selected
              experimental threshold. Noise, baseline drift, electrode motion, unfamiliar normal
              morphology, and ectopic beats can all raise reconstruction error. It does not confirm
              an arrhythmia or establish clinical abnormality.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

export default HowToUse
