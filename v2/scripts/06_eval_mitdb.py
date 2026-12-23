from pathlib import Path
import json

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import wfdb
from scipy.signal import butter, sosfiltfilt, resample_poly
from sklearn.metrics import roc_auc_score, roc_curve
import tensorflow as tf


# ==================================================
# REDLINE V2 - EXTERNAL EVALUATION ON MIT-BIH (mitdb)
# Resamples 360 Hz -> 128 Hz to match frozen V2 config
# ==================================================

ROOT = Path(__file__).resolve().parents[1]
RAW_MITDB = ROOT / "data" / "raw" / "mitdb"
MODEL_PATH = ROOT / "models" / "redline_v2_cae.keras"
NORM_PATH = ROOT / "models" / "norm_stats.json"
THRESH_PATH = ROOT / "thresholds" / "v2_thresholds.json"
PLOT_DIR = ROOT / "results" / "plots"
METRIC_DIR = ROOT / "results" / "metrics"

for d in (RAW_MITDB, PLOT_DIR, METRIC_DIR):
    d.mkdir(parents=True, exist_ok=True)

RECORDS = ["100", "106", "119", "200", "208", "213"]

# Frozen V2 parameters
TARGET_FS = 128
LOWCUT = 0.5
HIGHCUT = 40.0
FILTER_ORDER = 4
PRE_SECONDS = 0.200
POST_SECONDS = 0.400
OUTPUT_POINTS = 140

# MIT-BIH beat symbol mapping
NORMAL_SYMBOLS = {"N"}
ABNORMAL_SYMBOLS = {"V", "A", "L", "R", "F", "J", "a", "S", "j", "E", "e", "/", "f", "Q"}


def load_or_download_record(rec_id: str):
    rec_path = RAW_MITDB / rec_id
    if not (RAW_MITDB / f"{rec_id}.hea").exists():
        print(f"Downloading mitdb/{rec_id} ...")
        wfdb.dl_database("mitdb", dl_dir=str(RAW_MITDB), records=[rec_id])

    record = wfdb.rdrecord(str(rec_path))
    ann = wfdb.rdann(str(rec_path), "atr")
    return record, ann


def main():
    print("=" * 60)
    print("REDLINE V2 - MIT-BIH ARRHYTHMIA BENCHMARK")
    print("=" * 60)

    model = tf.keras.models.load_model(MODEL_PATH)
    with open(NORM_PATH, "r", encoding="utf-8") as f:
        norm = json.load(f)
    with open(THRESH_PATH, "r", encoding="utf-8") as f:
        thresholds = json.load(f)

    train_mean = norm["mean"]
    train_std = norm["std"]

    sos = butter(
        FILTER_ORDER,
        [LOWCUT, HIGHCUT],
        btype="bandpass",
        fs=TARGET_FS,
        output="sos"
    )

    pre_samples = round(PRE_SECONDS * TARGET_FS)
    post_samples = int(np.ceil(POST_SECONDS * TARGET_FS))
    raw_offsets = np.arange(-pre_samples, post_samples)
    raw_times = raw_offsets / TARGET_FS
    target_times = (
        np.arange(OUTPUT_POINTS)
        * (PRE_SECONDS + POST_SECONDS)
        / OUTPUT_POINTS
        - PRE_SECONDS
    )

    all_beats = []
    all_labels = []
    all_symbols = []
    all_records = []

    for rec_id in RECORDS:
        record, ann = load_or_download_record(rec_id)
        fs_orig = int(round(record.fs))
        sig_orig = record.p_signal[:, 0].astype(np.float64)

        # Resample 360 Hz -> 128 Hz (16/45 exact ratio: 360 * 16 / 45 = 128)
        sig_128 = resample_poly(sig_orig, up=16, down=45)
        sig_filt = sosfiltfilt(sos, sig_128)

        scale = TARGET_FS / fs_orig
        ann_samples = np.round(ann.sample * scale).astype(int)

        kept = 0
        for s_idx, sym in zip(ann_samples, ann.symbol):
            if sym in NORMAL_SYMBOLS:
                y = 0
            elif sym in ABNORMAL_SYMBOLS:
                y = 1
            else:
                continue  # skip non-beat annotations (rhythm changes, etc.)

            start = s_idx - pre_samples
            stop = s_idx + post_samples
            if start < 0 or stop > len(sig_filt):
                continue

            seg = sig_filt[start:stop]
            if len(seg) != len(raw_times):
                continue

            beat = np.interp(target_times, raw_times, seg)
            all_beats.append(beat)
            all_labels.append(y)
            all_symbols.append(sym)
            all_records.append(rec_id)
            kept += 1

        print(f"  Record {rec_id}: extracted {kept:4d} annotated beats")

    X = np.asarray(all_beats, dtype=np.float32)
    y_true = np.asarray(all_labels, dtype=int)
    symbols = np.asarray(all_symbols)
    records = np.asarray(all_records)

    # Normalize with NSRDB train stats
    X_norm = ((X - train_mean) / train_std)[..., np.newaxis]
    X_recon = model.predict(X_norm, verbose=0)
    mse = np.mean((X_norm - X_recon) ** 2, axis=(1, 2))

    # Overall metrics
    auc = roc_auc_score(y_true, mse)
    print("\nOVERALL BENCHMARK RESULTS")
    print("-" * 50)
    print(f"Total beats evaluated: {len(y_true)}")
    print(f"  Normal (N):          {(y_true == 0).sum()}")
    print(f"  Abnormal:            {(y_true == 1).sum()}")
    print(f"ROC-AUC (Normal vs Abnormal): {auc:.4f}")

    print("\nPER-SYMBOL MSE SUMMARY")
    print("-" * 50)
    for sym in sorted(set(symbols)):
        m = mse[symbols == sym]
        print(f"  {sym:>2s}: n={len(m):5d} | mean={m.mean():.5f} | median={np.median(m):.5f}")

    print("\nDETECTION RATES AT FROZEN NSRDB THRESHOLDS")
    print("-" * 50)
    for name in ["p95", "mean_plus_3std", "p99"]:
        thr = thresholds[name]
        tpr = np.mean(mse[y_true == 1] > thr) * 100
        fpr = np.mean(mse[y_true == 0] > thr) * 100
        print(f"  {name:15s} ({thr:.5f}): Abnormal Recall={tpr:5.2f}% | Normal FPR={fpr:5.2f}%")

    # Save summary table
    results_df = pd.DataFrame({
        "record_id": records,
        "symbol": symbols,
        "is_abnormal": y_true,
        "mse": mse
    })
    results_df.to_csv(METRIC_DIR / "v2_mitdb_beat_scores.csv", index=False)

    # Plot ROC + MSE histogram
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))

    fpr_curve, tpr_curve, _ = roc_curve(y_true, mse)
    axes[0].plot(fpr_curve, tpr_curve, label=f"RedLine V2 CAE (AUC = {auc:.3f})")
    axes[0].plot([0, 1], [0, 1], "k--", alpha=0.5)
    axes[0].set_title("MIT-BIH Arrhythmia ROC Curve")
    axes[0].set_xlabel("False Positive Rate")
    axes[0].set_ylabel("True Positive Rate")
    axes[0].legend()
    axes[0].grid(True)

    # Clip extreme tail at 99.5th percentile for readability
    upper = np.percentile(mse, 99.5)
    axes[1].hist(np.clip(mse[y_true == 0], 0, upper), bins=50, alpha=0.6, label="Normal (N)", density=True)
    axes[1].hist(np.clip(mse[y_true == 1], 0, upper), bins=50, alpha=0.6, label="Abnormal", density=True)
    axes[1].axvline(thresholds["p99"], color="red", linestyle="--", label="NSRDB Val p99")
    axes[1].set_title("Reconstruction MSE: Normal vs Abnormal")
    axes[1].set_xlabel("Beat MSE (clipped at p99.5)")
    axes[1].set_ylabel("Density")
    axes[1].legend()
    axes[1].grid(True)

    plt.tight_layout()
    plot_path = PLOT_DIR / "v2_mitdb_evaluation.png"
    plt.savefig(plot_path, dpi=150)
    plt.close()
    print(f"\nPlot saved to: {plot_path}")


if __name__ == "__main__":
    main()