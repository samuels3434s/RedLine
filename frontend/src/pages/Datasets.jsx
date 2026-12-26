import {
  Database,
  ExternalLink,
  BookOpen,
  ShieldAlert,
} from 'lucide-react'
import './Datasets.css'

const nsrdbSplits = [
  {
    split: 'Training',
    recordings: 12,
    ids: '16265, 16272, 16273, 16420, 16483, 16539, 16773, 16786, 16795, 17052, 17453, 18177',
    validWindows: '10,310',
    excludedOverlaps: 28,
    cleanBeats: '10,282',
  },
  {
    split: 'Validation',
    recordings: 3,
    ids: '18184, 19088, 19090',
    validWindows: '2,711',
    excludedOverlaps: 3,
    cleanBeats: '2,708',
  },
  {
    split: 'Internal normal test',
    recordings: 3,
    ids: '19093, 19140, 19830',
    validWindows: '2,801',
    excludedOverlaps: 56,
    cleanBeats: '2,745',
  },
]

const mitdbRecords = [
  { id: '100', total: '2,272', normal: '2,238', nonN: '34' },
  { id: '106', total: '2,027', normal: '1,507', nonN: '520' },
  { id: '119', total: '1,987', normal: '1,543', nonN: '444' },
  { id: '200', total: '2,600', normal: '1,742', nonN: '858' },
  { id: '208', total: '2,953', normal: '1,585', nonN: '1,368' },
  { id: '213', total: '3,250', normal: '2,640', nonN: '610' },
]

const mitdbSymbols = [
  { symbol: 'N', group: 'Normal', count: '11,255', meanMse: '0.00348' },
  { symbol: 'V', group: 'Non-N (grouped)', count: '3,003', meanMse: '0.03395' },
  { symbol: 'F', group: 'Non-N (grouped)', count: '736', meanMse: '0.01910' },
  { symbol: 'A', group: 'Non-N (grouped)', count: '88', meanMse: '0.00710' },
  { symbol: 'a', group: 'Non-N (grouped)', count: '3', meanMse: '0.03438' },
  { symbol: 'S', group: 'Non-N (grouped)', count: '2', meanMse: '0.00174' },
  { symbol: 'Q', group: 'Non-N (grouped)', count: '2', meanMse: '0.10161' },
]

const technicalReferences = [
  {
    category: 'SIGNAL PROCESSING & R-PEAK DETECTION',
    title: 'WFDB Python Package & XQRS Detector',
    description:
      'Used to read PhysioNet ECG records and detect candidate R-peak locations on the signal with wfdb.processing.xqrs_detect.',
    url: 'https://wfdb.readthedocs.io/',
    linkLabel: 'WFDB documentation',
  },
  {
    category: 'FILTERING & RESAMPLING',
    title: 'SciPy Signal Processing',
    description:
      'Provides fourth-order Butterworth bandpass filtering (butter, zero-phase sosfiltfilt) and anti-aliased polyphase resampling (resample_poly).',
    url: 'https://docs.scipy.org/doc/scipy/reference/signal.html',
    linkLabel: 'SciPy signal docs',
  },
  {
    category: 'CONVOLUTIONAL AUTOENCODER',
    title: 'TensorFlow / Keras',
    description:
      'Implements and trains the 1D convolutional autoencoder using Mean Squared Error loss, Adam optimization, and early stopping.',
    url: 'https://www.tensorflow.org/',
    linkLabel: 'TensorFlow documentation',
  },
  {
    category: 'EVALUATION METRICS',
    title: 'scikit-learn Metrics',
    description:
      'Computes ROC curves, ROC-AUC, confusion matrices, accuracy, precision, recall, and F1 score on the external MIT-BIH evaluation CSV.',
    url: 'https://scikit-learn.org/stable/modules/model_evaluation.html',
    linkLabel: 'scikit-learn docs',
  },
  {
    category: 'PHYSIONET PLATFORM',
    title: 'Goldberger et al. (2000) — PhysioBank, PhysioToolkit, and PhysioNet',
    description:
      'Circulation 101(23):e215–e220. Describes the open research archive hosting both NSRDB and the MIT-BIH Arrhythmia Database.',
    url: 'https://physionet.org/',
    linkLabel: 'PhysioNet',
  },
  {
    category: 'MIT-BIH DATABASE',
    title: 'Moody & Mark (2001) — The Impact of the MIT-BIH Arrhythmia Database',
    description:
      'IEEE Engineering in Medicine and Biology 20(3):45–50. Primary reference describing the MIT-BIH Arrhythmia Database recordings and beat annotations.',
    url: 'https://physionet.org/content/mitdb/1.0.0/',
    linkLabel: 'MIT-BIH on PhysioNet',
  },
]

function Datasets() {
  return (
    <div className="page-content datasets-page">
      <div className="datasets-intro">
        <div>
          <span className="eyebrow">DATA PROVENANCE & ATTRIBUTION</span>
          <h3>Datasets and references for RedLine V2</h3>
          <p>
            Documentation of the PhysioNet databases, recording-level splits, preprocessing counts,
            annotation groupings, and software libraries used to build and evaluate RedLine V2.
          </p>
        </div>
        <span className="prototype-tag">ODC-BY 1.0</span>
      </div>

      <section className="datasets-section">
        <div className="datasets-heading">
          <span className="eyebrow">DATA ROLES</span>
          <h3>How each split is used</h3>
          <p>
            Model development and external evaluation are separated at both the recording level and
            the database level so that reconstruction thresholds are not tuned on evaluation data.
          </p>
        </div>

        <div className="role-grid">
          <div className="role-card">
            <span className="role-card-badge teal">TRAINING</span>
            <strong>10,282 clean beats</strong>
            <span className="role-source">NSRDB · 12 recordings</span>
            <p>Fits the 1D convolutional autoencoder weights and the global Z-score normalization mean and standard deviation.</p>
          </div>

          <div className="role-card">
            <span className="role-card-badge teal">VALIDATION</span>
            <strong>2,708 clean beats</strong>
            <span className="role-source">NSRDB · 3 recordings</span>
            <p>Monitors generalization during training (early stopping and learning-rate reduction) and calibrates P95, Mean + 3σ, and P99 thresholds.</p>
          </div>

          <div className="role-card">
            <span className="role-card-badge teal">INTERNAL TEST</span>
            <strong>2,745 clean beats</strong>
            <span className="role-source">NSRDB · 3 recordings</span>
            <p>Held-out recordings from the same database used to check false-flag rates on normal sinus rhythm data after training.</p>
          </div>

          <div className="role-card">
            <span className="role-card-badge crimson">EXTERNAL EVAL</span>
            <strong>15,089 annotated beats</strong>
            <span className="role-source">MIT-BIH · 6 records</span>
            <p>Independent database resampled from 360 Hz to 128 Hz. Never used for training, normalization fitting, or threshold calibration.</p>
          </div>
        </div>
      </section>

      <section className="datasets-section">
        <div className="dataset-card">
          <div className="dataset-card-header">
            <div className="dataset-card-title">
              <div className="dataset-icon teal">
                <Database size={20} />
              </div>
              <div>
                <span className="eyebrow">DATASET 1 · MODEL DEVELOPMENT</span>
                <h4>MIT-BIH Normal Sinus Rhythm Database (NSRDB)</h4>
                <p>
                  Long-term ECG recordings from PhysioNet used exclusively for training, validation,
                  threshold calibration, and internal normal-rhythm testing of RedLine V2.
                </p>
              </div>
            </div>

            <a
              className="dataset-source-link"
              href="https://physionet.org/content/nsrdb/1.0.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              PhysioNet NSRDB
              <ExternalLink size={13} />
            </a>
          </div>

          <div className="dataset-specs-grid">
            <div className="dataset-spec-item">
              <span>RECORDINGS USED</span>
              <strong>18 (12 / 3 / 3)</strong>
            </div>
            <div className="dataset-spec-item">
              <span>SAMPLING FREQUENCY</span>
              <strong>128 Hz</strong>
            </div>
            <div className="dataset-spec-item">
              <span>CHANNEL & DURATION</span>
              <strong>ECG1 · 10 min each</strong>
            </div>
            <div className="dataset-spec-item">
              <span>CLEAN BEATS RETAINED</span>
              <strong>15,735 beats</strong>
            </div>
          </div>

          <div className="dataset-prose">
            <p>
              <strong>Why normal sinus rhythm data?</strong> RedLine uses a reconstruction-based
              anomaly detection setup. Rather than training a supervised classifier on labeled
              arrhythmia classes, the autoencoder learns to compress and reconstruct typical
              waveform shapes found in normal sinus rhythm recordings. Beats whose waveforms differ
              substantially from the learned patterns tend to yield higher Mean Squared Error (MSE).
            </p>
            <p>
              Recordings were split by recording ID rather than randomly shuffling beats, ensuring
              that beats from the same individual recording do not appear in both training and
              validation or test splits. Out of <strong>15,822</strong> extracted beat windows,
              <strong> 87</strong> overlapping windows (0.55%) containing a second detected R-peak
              were excluded before training and threshold calibration.
            </p>
          </div>

          <div className="datasets-table-wrap">
            <table className="datasets-table">
              <thead>
                <tr>
                  <th>Split</th>
                  <th>Records</th>
                  <th>Recording IDs</th>
                  <th>Valid windows</th>
                  <th>Overlaps excluded</th>
                  <th>Clean beats</th>
                </tr>
              </thead>
              <tbody>
                {nsrdbSplits.map((row) => (
                  <tr key={row.split}>
                    <td><strong>{row.split}</strong></td>
                    <td>{row.recordings}</td>
                    <td className="record-ids-cell">{row.ids}</td>
                    <td>{row.validWindows}</td>
                    <td>{row.excludedOverlaps}</td>
                    <td><strong>{row.cleanBeats}</strong></td>
                  </tr>
                ))}
                <tr className="total-row">
                  <td>Total</td>
                  <td>18</td>
                  <td className="record-ids-cell">180 minutes total (10 min × 18)</td>
                  <td>15,822</td>
                  <td>87</td>
                  <td>15,735</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="dataset-callout">
            <strong>Important nuance:</strong> Although NSRDB consists of recordings without
            significant arrhythmias, individual heartbeats in this dataset are not clinically
            guaranteed to be free of ectopy, noise, or morphological variation. Clean-beat filtering
            in V2 only removed windows containing another detected R-peak.
          </div>

          <div className="dataset-citation">
            <strong>License & citation:</strong> Distributed by PhysioNet under the Open Data
            Commons Attribution License (ODC-By) 1.0. Please refer to{' '}
            <a href="https://physionet.org/content/nsrdb/1.0.0/" target="_blank" rel="noopener noreferrer">
              https://physionet.org/content/nsrdb/1.0.0/
            </a>{' '}
            for recommended citations and terms of reuse.
          </div>
        </div>
      </section>

      <section className="datasets-section">
        <div className="dataset-card">
          <div className="dataset-card-header">
            <div className="dataset-card-title">
              <div className="dataset-icon crimson">
                <Database size={20} />
              </div>
              <div>
                <span className="eyebrow">DATASET 2 · INDEPENDENT EXTERNAL EVALUATION</span>
                <h4>MIT-BIH Arrhythmia Database</h4>
                <p>
                  Annotated ambulatory ECG recordings from PhysioNet used solely to evaluate how
                  well the frozen RedLine V2 model and thresholds generalize to an unseen database.
                </p>
              </div>
            </div>

            <a
              className="dataset-source-link"
              href="https://physionet.org/content/mitdb/1.0.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              PhysioNet MIT-BIH
              <ExternalLink size={13} />
            </a>
          </div>

          <div className="dataset-specs-grid">
            <div className="dataset-spec-item">
              <span>RECORDS EVALUATED</span>
              <strong>6 (100, 106, 119, 200, 208, 213)</strong>
            </div>
            <div className="dataset-spec-item">
              <span>ORIGINAL FREQUENCY</span>
              <strong>360 Hz</strong>
            </div>
            <div className="dataset-spec-item">
              <span>RESAMPLED FOR EVAL</span>
              <strong>128 Hz (16/45 ratio)</strong>
            </div>
            <div className="dataset-spec-item">
              <span>ANNOTATED BEATS</span>
              <strong>15,089 beats</strong>
            </div>
          </div>

          <div className="dataset-prose">
            <p>
              <strong>Why evaluate on a separate dataset?</strong> Testing only on held-out NSRDB
              recordings checks reconstruction error on normal-rhythm data from the same source,
              acquisition hardware, and sampling rate. Evaluating on MIT-BIH tests whether the
              frozen model, training normalization statistics, and validation thresholds transfer to
              a different database with different sampling characteristics (360 Hz resampled to
              128 Hz using polyphase filtering) and expert-annotated ectopic and fusion beats.
            </p>
            <p>
              The MIT-BIH evaluation script reads channel 0 (MLII lead in these six records) and
              groups beat annotations into two experiment-specific categories: <strong>Normal</strong>{' '}
              (<code>N</code>) and <strong>Non-N grouped as abnormal</strong> (symbols{' '}
              <code>V, A, L, R, F, J, a, S, j, E, e, /, f, Q</code>). Non-beat annotations (such as
              rhythm markers) are skipped.
            </p>
          </div>

          <div className="symbol-grid">
            <div className="datasets-table-wrap" style={{ marginBottom: 0 }}>
              <table className="datasets-table">
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Total beats</th>
                    <th>Normal (N)</th>
                    <th>Non-N grouped</th>
                  </tr>
                </thead>
                <tbody>
                  {mitdbRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td><strong>{rec.id}</strong></td>
                      <td>{rec.total}</td>
                      <td>{rec.normal}</td>
                      <td>{rec.nonN}</td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td>Total</td>
                    <td>15,089</td>
                    <td>11,255</td>
                    <td>3,834</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="datasets-table-wrap" style={{ marginBottom: 0 }}>
              <table className="datasets-table">
                <thead>
                  <tr>
                    <th>Symbol</th>
                    <th>Evaluation group</th>
                    <th>Count</th>
                    <th>Mean MSE</th>
                  </tr>
                </thead>
                <tbody>
                  {mitdbSymbols.map((item) => (
                    <tr key={item.symbol}>
                      <td><strong>{item.symbol}</strong></td>
                      <td>{item.group}</td>
                      <td>{item.count}</td>
                      <td>{item.meanMse}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dataset-callout caution">
            <strong>Grouping caveat:</strong> This binary mapping is experiment-specific and is not
            a standard AAMI arrhythmia classification. The non-N group (3,834 beats) is heavily
            dominated by ventricular ectopic beats (<code>V</code>: 3,003) and fusion beats (
            <code>F</code>: 736); symbols such as <code>a</code> (3), <code>S</code> (2), and{' '}
            <code>Q</code> (2) have very small counts. Aggregate binary metrics should not be
            interpreted as balanced performance across every beat type.
          </div>

          <div className="dataset-citation">
            <strong>License & citation:</strong> Distributed by PhysioNet under the Open Data
            Commons Attribution License (ODC-By) 1.0. Citation: Moody GB, Mark RG.{' '}
            <em>The impact of the MIT-BIH Arrhythmia Database.</em> IEEE Eng in Med and Biol
            20(3):45–50 (May–June 2001). Source:{' '}
            <a href="https://physionet.org/content/mitdb/1.0.0/" target="_blank" rel="noopener noreferrer">
              https://physionet.org/content/mitdb/1.0.0/
            </a>
            .
          </div>
        </div>
      </section>

      <section className="datasets-section">
        <div className="datasets-heading">
          <span className="eyebrow">TECHNICAL REFERENCES</span>
          <h3>Software, methods, and citations</h3>
          <p>
            Libraries and published resources directly corresponding to RedLine&apos;s implemented
            preprocessing, autoencoder training, and evaluation pipeline.
          </p>
        </div>

        <div className="reference-grid">
          {technicalReferences.map((ref) => (
            <div className="reference-list-card" key={ref.title}>
              <span className="ref-category">{ref.category}</span>
              <h4>{ref.title}</h4>
              <p>{ref.description}</p>
              <a href={ref.url} target="_blank" rel="noopener noreferrer">
                <BookOpen size={12} />
                {ref.linkLabel}
                <ExternalLink size={11} />
              </a>
            </div>
          ))}
        </div>
      </section>

      <div className="datasets-disclaimer">
        <ShieldAlert size={20} />
        <div>
          <strong>Data availability and licensing notice</strong>
          <p>
            Raw PhysioNet training archives and processed training beat files are not bundled in the
            RedLine repository. Users wishing to reproduce training or full external evaluation
            should download recordings directly from PhysioNet and comply with ODC-By 1.0
            attribution requirements. Dataset licenses apply only to the original recordings and
            derived data, not to the project&apos;s independently written source code or documentation.
          </p>
        </div>
      </div>
    </div>
  )
}

export default Datasets
