from pathlib import Path
import json

import numpy as np
import pandas as pd

from wfdb import processing
from scipy.signal import butter, sosfiltfilt


# ==================================================
# REDLINE V2 - BATCH ECG BEAT PREPROCESSING (FROZEN)
# All 18 NSRDB recordings across train / validation / normal_test
# ==================================================

ROOT = Path(__file__).resolve().parents[1]
RAW_ROOT = ROOT / "data" / "raw" / "nsrdb"
OUT_ROOT = ROOT / "data" / "processed" / "nsrdb"

SPLITS = ["train", "validation", "normal_test"]

# --------------------------------------------------
# Frozen V2 Configuration
# --------------------------------------------------

EXPECTED_FS = 128

LOWCUT = 0.5
HIGHCUT = 40.0
FILTER_ORDER = 4

PRE_SECONDS = 0.200
POST_SECONDS = 0.400

OUTPUT_POINTS = 140


def process_record(input_file: Path, split: str) -> dict:
    with np.load(input_file, allow_pickle=False) as data:
        signal = data["signal_mV"].astype(np.float64)
        fs = float(data["fs"])
        record_id = str(data["record_id"])

    if fs != EXPECTED_FS:
        raise ValueError(f"{record_id}: Expected {EXPECTED_FS} Hz, got {fs} Hz")

    if not np.all(np.isfinite(signal)):
        raise ValueError(f"{record_id}: Raw signal contains non-finite values.")

    # R-peak detection on original ECG
    r_peaks = processing.xqrs_detect(signal=signal, fs=fs, verbose=False)
    r_peaks = np.asarray(r_peaks, dtype=int)

    if len(r_peaks) < 10:
        raise RuntimeError(f"{record_id}: Too few candidate R-peaks ({len(r_peaks)}).")

    # Butterworth bandpass filter
    sos = butter(
        FILTER_ORDER,
        [LOWCUT, HIGHCUT],
        btype="bandpass",
        fs=fs,
        output="sos"
    )
    filtered_signal = sosfiltfilt(sos, signal)

    # Fixed physical-time window
    pre_samples = round(PRE_SECONDS * fs)
    post_samples = int(np.ceil(POST_SECONDS * fs))
    raw_offsets = np.arange(-pre_samples, post_samples)
    raw_times = raw_offsets / fs

    target_times = (
        np.arange(OUTPUT_POINTS)
        * (PRE_SECONDS + POST_SECONDS)
        / OUTPUT_POINTS
        - PRE_SECONDS
    )

    beats = []
    metadata = []
    edge_rejected = 0
    overlap_count = 0

    for i, peak in enumerate(r_peaks):
        start = peak - pre_samples
        stop = peak + post_samples

        if start < 0 or stop > len(filtered_signal):
            edge_rejected += 1
            continue

        segment = filtered_signal[start:stop]
        if len(segment) != len(raw_times):
            continue

        beat = np.interp(target_times, raw_times, segment)

        previous_rr = (peak - r_peaks[i - 1]) / fs if i > 0 else np.nan
        next_rr = (r_peaks[i + 1] - peak) / fs if i < len(r_peaks) - 1 else np.nan

        previous_inside = i > 0 and start <= r_peaks[i - 1] < stop
        next_inside = i < len(r_peaks) - 1 and start <= r_peaks[i + 1] < stop
        contains_other_peak = bool(previous_inside or next_inside)

        if contains_other_peak:
            overlap_count += 1

        beats.append(beat)
        metadata.append({
            "split": split,
            "record_id": record_id,
            "beat_number": len(beats),
            "r_peak_sample": int(peak),
            "r_peak_time_seconds": peak / fs,
            "rr_previous_seconds": previous_rr,
            "rr_next_seconds": next_rr,
            "contains_other_r_peak": contains_other_peak,
            "start_sample": start,
            "end_sample_exclusive": stop
        })

    if not beats:
        raise RuntimeError(f"{record_id}: No complete ECG beat windows extracted.")

    beats = np.asarray(beats, dtype=np.float32)
    metadata_df = pd.DataFrame(metadata)

    out_dir = OUT_ROOT / split / record_id
    out_dir.mkdir(parents=True, exist_ok=True)

    np.savez_compressed(
        out_dir / "beats_140_mV.npz",
        beats_mV=beats,
        contains_other_r_peak=metadata_df["contains_other_r_peak"].to_numpy(dtype=bool),
        output_points=OUTPUT_POINTS,
        input_sampling_frequency=fs,
        output_window_seconds=PRE_SECONDS + POST_SECONDS,
        pre_seconds=PRE_SECONDS,
        post_seconds=POST_SECONDS,
        filter_lowcut=LOWCUT,
        filter_highcut=HIGHCUT,
        filter_order=FILTER_ORDER,
        record_id=record_id,
        split=split
    )

    metadata_df.to_csv(out_dir / "beat_metadata.csv", index=False)

    summary = {
        "split": split,
        "record_id": record_id,
        "input_sampling_frequency": fs,
        "original_samples": len(signal),
        "duration_seconds": round(len(signal) / fs, 2),
        "detected_r_peaks": len(r_peaks),
        "valid_windows": len(beats),
        "clean_windows": len(beats) - overlap_count,
        "edge_rejected": edge_rejected,
        "overlap_windows": overlap_count,
        "overlap_pct": round(100.0 * overlap_count / len(beats), 2)
    }

    with open(out_dir / "summary.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=4)

    return summary


def main():
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    summaries = []

    print("=" * 70)
    print("REDLINE V2 - BATCH PREPROCESSING (ALL 18 NSRDB RECORDINGS)")
    print("=" * 70)

    for split in SPLITS:
        split_dir = RAW_ROOT / split
        if not split_dir.exists():
            print(f"[SKIP] Missing split folder: {split_dir}")
            continue

        files = sorted(split_dir.glob("*.npz"))
        print(f"\nSplit: {split} ({len(files)} files)")
        print("-" * 40)

        for input_file in files:
            summary = process_record(input_file, split)
            summaries.append(summary)
            print(
                f"  {summary['record_id']}: "
                f"{summary['valid_windows']:4d} beats | "
                f"{summary['overlap_windows']:3d} overlapping "
                f"({summary['overlap_pct']:4.2f}%) | "
                f"{summary['clean_windows']:4d} clean"
            )

    summary_df = pd.DataFrame(summaries)
    summary_path = OUT_ROOT / "v2_preprocessing_summary.csv"
    summary_df.to_csv(summary_path, index=False)

    print("\n" + "=" * 70)
    print("BATCH COMPLETE")
    print("=" * 70)
    print("Total recordings processed:", len(summary_df))
    print("Total valid beats:         ", int(summary_df["valid_windows"].sum()))
    print("Total overlapping beats:   ", int(summary_df["overlap_windows"].sum()))
    print("Total clean beats:         ", int(summary_df["clean_windows"].sum()))
    print("Summary saved to:          ", summary_path)


if __name__ == "__main__":
    main()