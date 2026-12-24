# REDLINE

## Reconstruction-Based ECG Anomaly Detection

**Learning what normal looks like. Flagging what deviates.**

RedLine is an experimental ECG anomaly detection project exploring normal-pattern learning using 1D Convolutional Autoencoders and reconstruction-based anomaly scoring.

---

## 1. Project Overview

RedLine explores an approach to ECG anomaly detection based on learning normal cardiac waveform patterns.

A 1D Convolutional Autoencoder is trained exclusively on normal ECG segments. It learns to reconstruct these signals through a compressed latent representation.

During evaluation, the original and reconstructed ECG signals are compared using Mean Squared Error (MSE).

Segments with reconstruction errors exceeding a calibrated threshold are flagged as anomaly candidates.

### Core Workflow

```text
ECG Signal
    |
    v
Signal Preprocessing
    |
    v
Beat Segmentation
    |
    v
1D Convolutional Autoencoder
    |
    v
Reconstructed ECG
    |
    v
MSE Calculation
    |
    v
Threshold Comparison
    |
    v
Anomaly Candidate
```

The long-term objective is to develop a software layer that can process ECG signals from compatible hospital bedside monitors and transmit anomaly-candidate events to a central monitoring system.

---

## 2. Development History

RedLine has two major development iterations.

| Version | Objective |
|---|---|
| V1 | Initial reconstruction-based anomaly detection proof of concept |
| V2 | Consistent ECG preprocessing, multi-recording training and external benchmarking |

---

## Presentations

Explore both development iterations of RedLine:

| Version | Description | Presentation |
|---|---|---|
| V1 | Initial reconstruction-based ECG anomaly detection proof of concept | [View V1 PDF](presentation/RedLine_V1.pdf) |
| V2 | Improved preprocessing, multi-recording training and external MIT-BIH evaluation | [View V2 PDF](presentation/RedLine_V2.pdf) |

---

## 3. V1 — Initial Proof of Concept

V1 established the fundamental reconstruction-based anomaly detection approach.

### Dataset

The experiment used the public ECG dataset:

https://storage.googleapis.com/download.tensorflow.org/data/ecg.csv

Dataset statistics:

- Total examples: 4,998
- ECG points per example: 140
- Normal examples: 2,919
- Abnormal examples: 2,079

Normal examples were used for autoencoder training and validation. Abnormal examples were reserved for evaluation.

### Model Architecture

- Architecture: 1D Convolutional Autoencoder
- Input: 140 ECG points
- Latent bottleneck: 16 neurons
- Output: 140 reconstructed points
- Trainable parameters: 11,129

### Training Configuration

- Optimizer: Adaptive Moment Estimation
- Loss function: Mean Squared Error
- Batch size: 32
- Maximum epochs: 40
- Early stopping patience: 5

Final training results:

- Training loss: approximately 0.000431
- Validation loss: approximately 0.000425

### Initial Anomaly Detection Results

Demonstration threshold: `0.0023119291`

- Abnormal examples above threshold: 1,991 / 2,079
- Normal validation examples above threshold: 6 / 584
- Mean normal validation MSE: 0.00042453024
- Mean abnormal MSE: 0.0043407874

These were preliminary results from the initial dataset experiment. The threshold was selected using the same normal validation set on which the normal threshold-exceedance count was measured.

### V1 Limitations

The initial model used already-prepared 140-point ECG examples.

When continuous ECG recordings from another database were introduced, differences in waveform alignment, segmentation and signal distributions became apparent.

This motivated the development of V2.

---

## 4. V2 — Improved Data Pipeline and Model

V2 was developed to improve preprocessing consistency and evaluate the approach across different ECG recordings.

### Dataset

**PhysioNet Normal Sinus Rhythm Database (NSRDB)**

https://physionet.org/content/nsrdb/1.0.0/

Dataset preparation:

- Total recordings inspected: 18
- Training recordings: 12
- Validation recordings: 3
- Normal test recordings: 3
- Duration acquired per recording: 10 minutes
- Sampling frequency: 128 Hz
- Selected channel: ECG1
- Total acquired duration: 180 minutes

### Preprocessing Pipeline

| Stage | Configuration |
|---|---|
| R-peak detection | WFDB XQRS |
| Filter | Fourth-order Butterworth bandpass |
| Frequency range | 0.5–40 Hz |
| Filtering method | Zero-phase forward-backward filtering |
| Window before R-peak | 200 ms |
| Window after R-peak | 400 ms |
| Window duration | 600 ms |
| Interpolation | 140 points |
| Normalization | Global Z-score, fitted on training data only |

Windows containing another detected R-peak were excluded from the clean-beat dataset.

### Preprocessing Results

- Total beat windows extracted: 15,822
- Overlapping windows excluded: 87
- Clean beats retained: 15,735

### Training and Evaluation Split

| Dataset | Clean beats |
|---|---:|
| Training | 10,282 |
| Validation | 2,708 |
| Normal test | 2,745 |
| **Total** | **15,735** |

The recordings were separated into training, validation and normal testing groups to support recording-level separation.

### V2 Model

V2 uses a newly trained 1D Convolutional Autoencoder.

- Trainable parameters: 7,793
- Training epochs: 40
- Final training loss: approximately 0.0025
- Final validation loss: approximately 0.0028

Normalization statistics were fitted exclusively on training data and saved for subsequent inference and evaluation.

---

## 5. V2 Threshold Calibration

Multiple threshold strategies were evaluated using normal validation reconstruction errors.

| Threshold Method | Threshold |
|---|---:|
| 95th percentile (P95) | 0.010840 |
| Mean + 3 standard deviations | 0.020059 |
| 99th percentile (P99) | 0.029848 |

Reported normal-test false-positive rates:

- P95: 2.66%
- P99: 0.15%

The P99 threshold produced a lower observed false-positive rate on the held-out normal test recordings than P95.

These represent alternative operating points. Lower thresholds can provide higher anomaly recall at the cost of more false positives.

---

## 6. External Evaluation — MIT-BIH Arrhythmia Database

The V2 model was externally evaluated using six selected records from the PhysioNet MIT-BIH Arrhythmia Database.

https://physionet.org/content/mitdb/1.0.0/

Records evaluated:

`100, 106, 119, 200, 208, 213`

### Evaluation Configuration

- Original sampling frequency: 360 Hz
- Target sampling frequency: 128 Hz
- Resampling method: Polyphase resampling
- Resampling ratio: 16/45
- V2 preprocessing configuration applied
- V2 training normalization statistics applied

### Evaluation Dataset and Annotation Grouping

The evaluation included 15,089 annotated beats from six MIT-BIH records.

For this experiment, the binary evaluation labels were defined using the annotation symbols selected in the evaluation script:

- **Normal:** `N`
- **Grouped as abnormal:** `V`, `A`, `L`, `R`, `F`, `J`, `a`, `S`, `j`, `E`, `e`, `/`, `f`, and `Q`.

Annotation symbols outside these defined sets were excluded from the binary evaluation.

This is an experiment-specific binary grouping, not a standard AAMI classification. It also does not establish that every non-N annotation represents an arrhythmia.

The actual annotation distribution in the six selected records was:

| Annotation Symbol | Count |
|---|---:|
| N | 11,255 |
| V | 3,003 |
| F | 736 |
| A | 91 |
| Q | 2 |
| S | 2 |
| **Total** | **15,089** |

The resulting binary evaluation groups were:

| Evaluation Group | Count |
|---|---:|
| Normal (`N`) | 11,255 |
| Non-N grouped as abnormal | 3,834 |
| **Total** | **15,089** |

The non-N group is dominated by V annotations. Therefore, the overall binary results should not be interpreted as balanced performance across individual annotation categories.

### Overall ROC-AUC

**0.9567**

The ROC-AUC was independently recalculated from the exported beat-level evaluation CSV using the binary labels and reconstruction-error scores. The recalculated value matched the reported result of `0.9567`.

This indicates strong separation between the evaluated normal and non-N grouped beat categories under this benchmark's binary evaluation setup.

### Mean Reconstruction Error by Annotation Symbol

| Symbol | Mean MSE |
|---|---:|
| N | 0.00348 |
| A | 0.00710 |
| F | 0.01910 |
| V | 0.03395 |

### Threshold Evaluation

| Threshold | Value | Recall | Normal FPR |
|---|---:|---:|---:|
| P95 | 0.010840 | 81.59% | 1.57% |
| Mean + 3σ | 0.020059 | 49.03% | 0.52% |
| P99 | 0.029848 | 41.58% | 0.23% |

These results show a trade-off between recall and the normal-beat false-positive rate across the evaluated thresholds.

**Evaluation limitations:** These are preliminary retrospective beat-level results from six selected MIT-BIH recordings. They do not establish clinical accuracy, patient-level performance, episode-level detection or real-world alarm performance. The false-positive rate is not equivalent to the frequency of false alarms during continuous monitoring.

---

## 7. Technology Stack

- Python
- TensorFlow / Keras
- NumPy
- Pandas
- SciPy
- WFDB
- scikit-learn
- Matplotlib

---

## 8. Repository Structure

```text
redline-ecg-anomaly-detection/
│
├── v1/
│   ├── scripts/
│   ├── models/
│   ├── thresholds/
│   └── results/
│       └── plots/
│
├── v2/
│   ├── scripts/
│   ├── models/
│   ├── thresholds/
│   ├── logs/
│   └── results/
│       ├── plots/
│       └── metrics/
│
├── docs/
│   ├── v1.md
│   └── v2.md
│
├── README.md
└── .gitignore
```

---

## 9. Data Sources, Attribution and References

### V1 — TensorFlow ECG Dataset

The V1 proof of concept uses the ECG dataset hosted by TensorFlow:

https://storage.googleapis.com/download.tensorflow.org/data/ecg.csv

The dataset is based on ECG5000, which is derived from an ECG recording in the PhysioNet BIDMC Congestive Heart Failure Database (record `chf07`).

- ECG5000 source: https://www.timeseriesclassification.com/description.php?Dataset=ECG5000
- BIDMC database: https://physionet.org/content/chfdb/1.0.0/

The BIDMC database is distributed under the Open Data Commons Attribution License (ODC-By) 1.0. The TensorFlow-hosted CSV is referenced as the source used by this project; no separate license for that hosted CSV is asserted here.

### V2 — Normal Sinus Rhythm Database (NSRDB)

Used for normal ECG recordings and model development.

- Source: https://physionet.org/content/nsrdb/1.0.0/
- Database license: Open Data Commons Attribution License (ODC-By) 1.0.

### V2 — MIT-BIH Arrhythmia Database

Used for external, annotated beat-level evaluation.

- Source: https://physionet.org/content/mitdb/1.0.0/
- Database license: Open Data Commons Attribution License (ODC-By) 1.0.

Please consult the original PhysioNet database pages for their recommended citations and attribution requirements when reusing these datasets.

### Additional Technical References

- WFDB documentation: https://wfdb.readthedocs.io/
- TensorFlow documentation: https://www.tensorflow.org/

### Data Availability and Licensing Notes

Raw ECG recordings and processed training datasets are not included in this repository.

The dataset sources retain their respective licensing and attribution requirements. The dataset licenses should not be interpreted as licenses for this project's source code, trained model weights, or other independently created artifacts.

Users should obtain datasets from their original sources and comply with the applicable access, licensing and attribution requirements.

---

## 10. Current Limitations

- External evaluation currently covers six selected MIT-BIH records.
- Broader patient-level and cross-dataset validation is needed.
- Beat-level metrics do not establish episode-level alarm performance.
- Reconstruction errors may also be affected by noise, artifacts and unfamiliar normal patterns.
- Specific arrhythmia classification has not been clinically validated.
- Real-time hospital monitor integration has not been implemented.
- Clinical safety validation and controlled deployment testing remain future work.

---

## 11. Future Development

1. Broader independent ECG evaluation.
2. Robustness testing across different subjects and recording conditions.
3. Continuous ECG stream preprocessing and inference.
4. Integration with compatible hospital bedside monitor interfaces.
5. Central anomaly-event transmission.
6. Controlled testing and clinical collaboration.

---

## Disclaimer

RedLine is an experimental research prototype.

It is not a certified medical device, diagnostic system or replacement for professional clinical assessment.

A high reconstruction error indicates an anomaly candidate, not a confirmed cardiac condition.
