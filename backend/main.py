
from pathlib import Path
import logging
import os
import io
import json
import numpy as np
import pandas as pd
import tensorflow as tf
import wfdb
from wfdb import processing

from scipy.signal import butter, sosfiltfilt, resample_poly
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from sklearn.metrics import (
    roc_auc_score,
    roc_curve,
    confusion_matrix,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
)


# =========================================================
# PATHS AND CONFIGURATION
# =========================================================

ROOT = Path(__file__).resolve().parent.parent

MODEL_PATH = ROOT / "v2" / "models" / "redline_v2_cae.keras"
NORM_PATH = ROOT / "v2" / "models" / "norm_stats.json"
THRESHOLD_PATH = ROOT / "v2" / "thresholds" / "v2_thresholds.json"

MITBIH_PATH = (
    ROOT / "v2" / "results" / "metrics" / "v2_mitdb_beat_scores.csv"
)
PREPROCESSING_PATH = (
    ROOT / "v2" / "results" / "metrics" / "v2_preprocessing_summary.csv"
)

EXPECTED_FS = 128
PRE_SECONDS = 0.2
POST_SECONDS = 0.4
TARGET_LENGTH = 140

PRE_SAMPLES = round(PRE_SECONDS * EXPECTED_FS)
POST_SAMPLES = int(np.ceil(POST_SECONDS * EXPECTED_FS))

BANDPASS_LOW = 0.5
BANDPASS_HIGH = 40.0
FILTER_ORDER = 4

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_SIGNAL_SECONDS = 600


# =========================================================
# LOAD MODEL AND REFERENCE DATA
# =========================================================

with open(NORM_PATH, "r", encoding="utf-8") as f:
    NORMALIZATION = json.load(f)

with open(THRESHOLD_PATH, "r", encoding="utf-8") as f:
    THRESHOLDS = json.load(f)

MODEL = tf.keras.models.load_model(
    MODEL_PATH,
    compile=False,
)

MITBIH_DATA = pd.read_csv(MITBIH_PATH)
PREPROCESSING_DATA = pd.read_csv(PREPROCESSING_PATH)

NORM_MEAN = float(NORMALIZATION["mean"])
NORM_STD = float(NORMALIZATION["std"])


logger = logging.getLogger(__name__)

# =========================================================
# FASTAPI APPLICATION
# =========================================================

app = FastAPI(
    title="RedLine ECG Analysis API",
    description="Research prototype for ECG beat reconstruction analysis.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,https://redline-ecg.netlify.app",
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# HEALTH CHECK
# =========================================================

@app.api_route("/", methods=["GET", "HEAD"])
def root():
    return {
        "project": "RedLine",
        "status": "running",
        "version": "2.0.0",
    }


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health():
    return {
        "status": "healthy",
        "model_loaded": MODEL is not None,
        "model_input_shape": str(MODEL.input_shape),
        "model_output_shape": str(MODEL.output_shape),
        "model_parameters": int(MODEL.count_params()),
        "evaluation_beats": int(len(MITBIH_DATA)),
        "preprocessing_records": int(len(PREPROCESSING_DATA)),
        "default_threshold": "p99",
        "threshold_value": float(THRESHOLDS["p99"]),
    }


# =========================================================
# SAMPLING FREQUENCY DETECTION AND RESAMPLING
# =========================================================

from fractions import Fraction


MIN_SOURCE_FS = 100.0
MAX_SOURCE_FS = 2000.0


def detect_sampling_frequency(timestamps):
    """
    Estimate sampling frequency from regularly spaced timestamps.
    Timestamps must be numeric and expressed in seconds.
    """
    timestamps = np.asarray(timestamps, dtype=np.float64)

    if timestamps.ndim != 1 or len(timestamps) < 3:
        raise ValueError("At least 3 timestamps are required.")

    if not np.all(np.isfinite(timestamps)):
        raise ValueError("Timestamps contain invalid values.")

    intervals = np.diff(timestamps)

    if np.any(intervals <= 0):
        raise ValueError("Timestamps must be strictly increasing.")

    median_interval = float(np.median(intervals))

    if median_interval <= 0:
        raise ValueError("Invalid timestamp interval.")

    # Reject irregularly sampled recordings.
    relative_deviation = np.abs(intervals - median_interval) / median_interval

    if np.max(relative_deviation) > 0.05:
        raise ValueError(
            "Timestamp intervals are irregular. "
            "Automatic sampling-frequency detection is unavailable."
        )

    return float(1.0 / median_interval)


def validate_source_frequency(fs):
    """Validate the source sampling frequency."""

    fs = float(fs)

    if not np.isfinite(fs):
        raise ValueError("Invalid sampling frequency.")

    if fs < MIN_SOURCE_FS:
        raise ValueError(
            f"Source sampling frequency must be at least "
            f"{MIN_SOURCE_FS:g} Hz to preserve the 40 Hz analysis bandwidth."
        )

    if fs > MAX_SOURCE_FS:
        raise ValueError(
            f"Source sampling frequency cannot exceed "
            f"{MAX_SOURCE_FS:g} Hz."
        )

    return fs


def resample_ecg(signal, source_fs):
    """
    Resample ECG data to EXPECTED_FS using polyphase
    filtering with anti-alias protection.
    """

    source_fs = validate_source_frequency(source_fs)

    signal = np.asarray(signal, dtype=np.float64)

    if source_fs == EXPECTED_FS:
        return signal.copy()

    ratio = Fraction(
        EXPECTED_FS / source_fs
    ).limit_denominator(10000)

    resampled = resample_poly(
        signal,
        up=ratio.numerator,
        down=ratio.denominator,
    )

    expected_length = int(round(
        len(signal) * EXPECTED_FS / source_fs
    ))

    # Keep output duration consistent with the input.
    resampled = resampled[:expected_length]

    if len(resampled) < EXPECTED_FS * 10:
        raise ValueError(
            "Recording is shorter than 10 seconds after resampling."
        )

    return np.asarray(resampled, dtype=np.float64)


    # =========================================================
# CSV ECG FILE PARSER
# =========================================================

import re


def parse_ecg_csv(content, supplied_fs=None):
    """
    Parse a CSV ECG recording and determine its source frequency.

    Supported:
    - Numeric timestamp + ECG columns.
    - Explicit sampling_frequency metadata.
    - Single-column ECG with manually supplied frequency.
    """

    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValueError("CSV must use UTF-8 text encoding.") from exc

    metadata = {}

    data_lines = []

    for line in text.splitlines():
        stripped = line.strip()

        if not stripped:
            continue

        if stripped.startswith("#"):
            match = re.match(
                r"#\s*([a-zA-Z_]+)\s*[:=]\s*(.+)",
                stripped,
            )

            if match:
                metadata[match.group(1).lower()] = (
                    match.group(2).strip()
                )
        else:
            data_lines.append(line)

    if not data_lines:
        raise ValueError("CSV contains no ECG data.")

    dataframe = pd.read_csv(
        io.StringIO("\n".join(data_lines)),
        header=None,
    )

    # Detect and remove a single header row.
    first_row = pd.to_numeric(
        dataframe.iloc[0],
        errors="coerce",
    )

    has_header = first_row.isna().any()

    if has_header:
        headers = [
            str(value).strip().lower()
            for value in dataframe.iloc[0]
        ]

        dataframe = dataframe.iloc[1:].reset_index(drop=True)
    else:
        headers = [
            f"column_{i}"
            for i in range(dataframe.shape[1])
        ]

    dataframe.columns = headers

    # Identify timestamp columns.
    timestamp_names = {
        "time",
        "timestamp",
        "time_s",
        "time_seconds",
        "seconds",
        "time_ms",
        "timestamp_ms",
    }

    timestamp_column = next(
        (
            name for name in headers
            if name in timestamp_names
        ),
        None,
    )

    if timestamp_column:
        timestamps = pd.to_numeric(
            dataframe[timestamp_column],
            errors="coerce",
        )

        if timestamps.isna().any():
            raise ValueError(
                "Timestamp column must contain numeric values."
            )

        if timestamp_column in ("time_ms", "timestamp_ms"):
            timestamps = timestamps / 1000.0

        detected_fs = detect_sampling_frequency(
            timestamps.to_numpy(dtype=float)
        )

        signal_columns = [
            name for name in headers
            if name != timestamp_column
        ]

        if len(signal_columns) != 1:
            raise ValueError(
                "CSV must contain exactly one ECG signal column "
                "alongside its timestamp column."
            )

        signal_column = signal_columns[0]

    else:
        signal_columns = headers

        if len(signal_columns) != 1:
            raise ValueError(
                "CSV must contain one ECG column, or one ECG "
                "column alongside timestamps."
            )

        signal_column = signal_columns[0]

        metadata_fs = metadata.get("sampling_frequency")

        if metadata_fs is None:
            metadata_fs = metadata.get("fs")

        if metadata_fs is not None:
            try:
                detected_fs = float(metadata_fs)
            except ValueError as exc:
                raise ValueError(
                    "Invalid sampling-frequency metadata."
                ) from exc

        elif supplied_fs is not None:
            detected_fs = float(supplied_fs)

        else:
            raise ValueError(
                "Sampling frequency could not be determined. "
                "Provide timestamps, sampling-frequency metadata, "
                "or the original frequency."
            )

    signal = pd.to_numeric(
        dataframe[signal_column],
        errors="coerce",
    )

    if signal.isna().any() or signal.empty:
        raise ValueError(
            "CSV contains missing or non-numeric ECG values."
        )

    return (
        signal.to_numpy(dtype=np.float64),
        validate_source_frequency(detected_fs),
    )


# =========================================================
# ECG VALIDATION
# =========================================================

def validate_signal(signal, fs, units):
    signal = np.asarray(signal, dtype=np.float64)

    fs = validate_source_frequency(fs)

    if units.lower() != "mv":
        raise ValueError("Signal units must be mV.")

    if signal.ndim != 1:
        raise ValueError("ECG data must contain one signal column.")

    duration_seconds = len(signal) / fs

    if duration_seconds < 10:
        raise ValueError("ECG recording must be at least 10 seconds long.")

    if duration_seconds > MAX_SIGNAL_SECONDS + 1e-6:
        raise ValueError("ECG recording exceeds the 10-minute limit.")

    if not np.all(np.isfinite(signal)):
        raise ValueError("ECG data contains invalid or non-finite values.")

    if np.std(signal) < 1e-8:
        raise ValueError("ECG signal is too flat to analyze.")

    return signal


# =========================================================
# ECG PREPROCESSING
# =========================================================

def preprocess_ecg(signal):
    # Detect R-peaks on the original signal, matching V2.
    try:
        peaks = wfdb.processing.xqrs_detect(
            signal=signal,
            fs=EXPECTED_FS,
            verbose=False,
        )
    except Exception as exc:
        raise ValueError(
            f"R-peak detection failed: {str(exc)}"
        ) from exc

    peaks = np.asarray(peaks, dtype=int)

    if len(peaks) < 10:
        raise ValueError(
            "Fewer than 10 R-peaks were detected. "
            "Check signal quality and recording content."
        )

    # Apply the V2 fourth-order Butterworth bandpass filter.
    sos = butter(
        FILTER_ORDER,
        [BANDPASS_LOW, BANDPASS_HIGH],
        btype="bandpass",
        fs=EXPECTED_FS,
        output="sos",
    )

    try:
        filtered = sosfiltfilt(sos, signal)
    except Exception as exc:
        raise ValueError(
            f"ECG filtering failed: {str(exc)}"
        ) from exc

    raw_offsets = np.arange(-PRE_SAMPLES, POST_SAMPLES)
    raw_times = raw_offsets / EXPECTED_FS

    target_times = (
        np.arange(TARGET_LENGTH)
        * (PRE_SECONDS + POST_SECONDS)
        / TARGET_LENGTH
        - PRE_SECONDS
    )

    beats = []
    valid_peaks = []
    overlap_flags = []
    edge_rejected = 0

    for peak in peaks:
        start = peak - PRE_SAMPLES
        end = peak + POST_SAMPLES

        if start < 0 or end > len(filtered):
            edge_rejected += 1
            continue

        beat = filtered[start:end]

        if len(beat) != len(raw_offsets):
            edge_rejected += 1
            continue

        interpolated = np.interp(
            target_times,
            raw_times,
            beat,
        )

        other_peaks = peaks[
            (peaks >= start)
            & (peaks < end)
            & (peaks != peak)
        ]

        beats.append(interpolated)
        valid_peaks.append(int(peak))
        overlap_flags.append(bool(len(other_peaks) > 0))

    if not beats:
        raise ValueError("No valid ECG beat windows could be extracted.")

    return (
        np.asarray(beats, dtype=np.float32),
        np.asarray(valid_peaks, dtype=int),
        np.asarray(overlap_flags, dtype=bool),
        int(len(peaks)),
        int(edge_rejected),
    )


# =========================================================
# MODEL INFERENCE
# =========================================================

def reconstruct_beats(beats):
    normalized = (beats - NORM_MEAN) / NORM_STD
    model_input = normalized[..., np.newaxis]

    reconstructed_normalized = MODEL.predict(
        model_input,
        verbose=0,
    )

    mse_values = np.mean(
        (model_input - reconstructed_normalized) ** 2,
        axis=(1, 2),
    )

    reconstructed = (
        reconstructed_normalized.squeeze(-1) * NORM_STD
        + NORM_MEAN
    )

    return (
        mse_values.astype(float),
        reconstructed.astype(float),
    )


def get_threshold(name):
    if name not in ("p95", "p99", "mean_plus_3std"):
        raise ValueError("Unsupported threshold selection.")

    return float(THRESHOLDS[name])


# =========================================================
# ECG ANALYSIS ENDPOINT
# =========================================================

@app.post("/api/analyze")
async def analyze_ecg(
    file: UploadFile = File(...),
    fs: float | None = Form(None),
    units: str = Form("mV"),
    threshold_name: str = Form("p99"),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload an ECG CSV file.",
        )

    content = await file.read(MAX_UPLOAD_BYTES + 1)

    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="File exceeds the 10 MB upload limit.",
        )

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty.",
        )

    try:
        threshold = get_threshold(threshold_name)

        # Parse ECG and determine its original sampling frequency.
        original_signal, original_fs = parse_ecg_csv(
            content,
            supplied_fs=fs,
        )

        # Validate the original signal before resampling.
        original_signal = validate_signal(
            original_signal,
            original_fs,
            units,
        )

        # Convert the signal to the model's required frequency.
        signal = resample_ecg(
            original_signal,
            original_fs,
        )

        # Run the existing V2 preprocessing pipeline at 128 Hz.
        (
            beats,
            peak_indices,
            overlap_flags,
            detected_count,
            edge_rejected,
        ) = preprocess_ecg(signal)

        mse_values, reconstructed = reconstruct_beats(beats)

        flagged = mse_values >= threshold

        beat_results = []

        for i in range(len(beats)):
            beat_results.append({
                "beat_number": int(i + 1),
                "r_peak_sample": int(peak_indices[i]),
                "r_peak_time_seconds": float(
                    peak_indices[i] / EXPECTED_FS
                ),
                "mse": float(mse_values[i]),
                "is_flagged": bool(flagged[i]),
                "contains_other_r_peak": bool(overlap_flags[i]),
                "original": beats[i].astype(float).tolist(),
                "reconstructed": reconstructed[i].astype(float).tolist(),
            })

        return {
            "status": "success",
            "original_sampling_frequency": float(original_fs),
            "sampling_frequency": EXPECTED_FS,
            "resampled": bool(original_fs != EXPECTED_FS),
            "original_samples": int(len(original_signal)),
            "processed_samples": int(len(signal)),
            "units": units,
            "threshold": {
                "name": threshold_name,
                "value": threshold,
            },
            "summary": {
                "detected_r_peaks": detected_count,
                "valid_beats": int(len(beats)),
                "edge_rejected": edge_rejected,
                "overlap_beats": int(np.sum(overlap_flags)),
                "flagged_beats": int(np.sum(flagged)),
                "flag_rate": float(np.mean(flagged)),
            },
            "beats": beat_results,
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception("Unexpected error during ECG analysis")
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred while analyzing the ECG file.",
        ) from exc


# =========================================================
# RESULTS DASHBOARD API
# =========================================================

@app.get("/api/dashboard")
def dashboard():
    y_true = MITBIH_DATA["is_abnormal"].to_numpy(dtype=int)
    mse_values = MITBIH_DATA["mse"].to_numpy(dtype=float)

    auc = roc_auc_score(y_true, mse_values)

    fpr, tpr, roc_thresholds = roc_curve(
        y_true,
        mse_values,
    )

    roc_points = [
        {
            "fpr": float(x),
            "tpr": float(y),
            "threshold": float(threshold) if np.isfinite(threshold) else None,
        }
        for x, y, threshold in zip(
            fpr,
            tpr,
            roc_thresholds,
        )
    ]

    threshold_results = {}

    for name in ("p95", "mean_plus_3std", "p99"):
        threshold = float(THRESHOLDS[name])
        predictions = (mse_values >= threshold).astype(int)

        tn, fp, fn, tp = confusion_matrix(
            y_true,
            predictions,
            labels=[0, 1],
        ).ravel()

        threshold_results[name] = {
            "threshold": threshold,
            "true_negative": int(tn),
            "false_positive": int(fp),
            "false_negative": int(fn),
            "true_positive": int(tp),
            "accuracy": float(
                accuracy_score(y_true, predictions)
            ),
            "precision": float(
                precision_score(
                    y_true,
                    predictions,
                    zero_division=0,
                )
            ),
            "recall": float(
                recall_score(
                    y_true,
                    predictions,
                    zero_division=0,
                )
            ),
            "f1_score": float(
                f1_score(
                    y_true,
                    predictions,
                    zero_division=0,
                )
            ),
            "false_positive_rate": float(
                fp / (fp + tn) if (fp + tn) else 0
            ),
        }

    normal_mse = mse_values[y_true == 0]
    abnormal_mse = mse_values[y_true == 1]

    bin_edges = np.histogram_bin_edges(
        mse_values,
        bins=40,
    )

    normal_counts, _ = np.histogram(
        normal_mse,
        bins=bin_edges,
    )

    abnormal_counts, _ = np.histogram(
        abnormal_mse,
        bins=bin_edges,
    )

    mse_distribution = [
        {
            "bin_start": float(bin_edges[i]),
            "bin_end": float(bin_edges[i + 1]),
            "normal": int(normal_counts[i]),
            "abnormal": int(abnormal_counts[i]),
        }
        for i in range(len(bin_edges) - 1)
    ]

    split_summary = (
        PREPROCESSING_DATA
        .groupby("split")
        .agg(
            records=("record_id", "count"),
            detected_r_peaks=("detected_r_peaks", "sum"),
            valid_windows=("valid_windows", "sum"),
            clean_windows=("clean_windows", "sum"),
            overlap_windows=("overlap_windows", "sum"),
        )
        .reset_index()
        .to_dict(orient="records")
    )

    return {
        "status": "success",

        "evaluation": {
            "dataset": "MIT-BIH",
            "total_beats": int(len(y_true)),
            "normal_beats": int(np.sum(y_true == 0)),
            "abnormal_beats": int(np.sum(y_true == 1)),
            "roc_auc": float(auc),
        },

        "roc_curve": roc_points,

        "threshold_comparison": threshold_results,

        "mse_distribution": mse_distribution,

        "mse_statistics": {
            "normal_mean": float(np.mean(normal_mse)),
            "normal_median": float(np.median(normal_mse)),
            "abnormal_mean": float(np.mean(abnormal_mse)),
            "abnormal_median": float(np.median(abnormal_mse)),
        },

        "preprocessing": {
            "total_records": int(len(PREPROCESSING_DATA)),
            "splits": split_summary,
        },

        "thresholds": {
            name: float(THRESHOLDS[name])
            for name in ("p95", "p99", "mean_plus_3std")
        },
    }
