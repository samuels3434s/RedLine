
from pathlib import Path
import os
import io
import json
import numpy as np
import pandas as pd
import tensorflow as tf
import wfdb
from wfdb import processing

from scipy.signal import butter, sosfiltfilt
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

@app.get("/")
def root():
    return {
        "project": "RedLine",
        "status": "running",
        "version": "2.0.0",
    }


@app.get("/api/health")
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
# ECG VALIDATION
# =========================================================

def validate_signal(signal, fs, units):
    signal = np.asarray(signal, dtype=np.float64)

    if fs != EXPECTED_FS:
        raise ValueError(
            f"Sampling frequency must be {EXPECTED_FS} Hz."
        )

    if units.lower() != "mv":
        raise ValueError("Signal units must be mV.")

    if signal.ndim != 1:
        raise ValueError("ECG data must contain one signal column.")

    if len(signal) < EXPECTED_FS * 10:
        raise ValueError("ECG recording must be at least 10 seconds long.")

    if len(signal) > EXPECTED_FS * MAX_SIGNAL_SECONDS:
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
    fs: int = Form(...),
    units: str = Form("mV"),
    threshold_name: str = Form("p99"),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload an ECG CSV file.",
        )

    content = await file.read()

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

        # Read a single-column CSV.
        dataframe = pd.read_csv(
            io.BytesIO(content),
            header=None,
        )

        if dataframe.shape[1] != 1:
            raise ValueError(
                "CSV must contain exactly one ECG signal column."
            )

        values = pd.to_numeric(
            dataframe.iloc[:, 0],
            errors="coerce",
        )

        # Allow a single non-numeric header row.
        if values.isna().iloc[0]:
            values = pd.to_numeric(
                dataframe.iloc[1:, 0],
                errors="coerce",
            )

        if values.isna().any() or values.empty:
            raise ValueError(
                "CSV contains missing or non-numeric ECG values."
            )

        signal = validate_signal(
            values.to_numpy(dtype=float),
            fs,
            units,
        )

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
            "sampling_frequency": EXPECTED_FS,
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
        raise HTTPException(
            status_code=500,
            detail=f"ECG analysis failed: {str(exc)}",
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
