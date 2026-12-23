from pathlib import Path
import numpy as np
import pandas as pd
import wfdb

ROOT = Path(__file__).resolve().parents[1]

RAW_ROOT = ROOT / "data" / "raw" / "nsrdb"
MANIFEST = ROOT / "results" / "metrics" / "nsrdb_download_manifest.csv"

DURATION_MINUTES = 10
CHANNEL_INDEX = 0
EXPECTED_FS = 128

RECORD_SPLITS = {
    "train": [
        "16265", "16272", "16273", "16420",
        "16483", "16539", "16773", "16786",
        "16795", "17052", "17453", "18177"
    ],
    "validation": [
        "18184", "19088", "19090"
    ],
    "normal_test": [
        "19093", "19140", "19830"
    ]
}


def download_record(record_id, split):
    uri = f"physionet://nsrdb/1.0.0/{record_id}"

    output_dir = RAW_ROOT / split
    output_dir.mkdir(parents=True, exist_ok=True)

    output_file = output_dir / f"{record_id}.npz"

    if output_file.exists():
        print(f"Already exists: {record_id}")
        return

    print(f"\nDownloading {record_id} [{split}]...")

    header = wfdb.rdheader(uri)

    fs = float(header.fs)

    if fs != EXPECTED_FS:
        raise ValueError(
            f"Unexpected sampling frequency: {fs} Hz"
        )

    if len(header.sig_name or []) <= CHANNEL_INDEX:
        raise ValueError("Selected ECG channel does not exist.")

    channel_name = header.sig_name[CHANNEL_INDEX]
    channel_unit = header.units[CHANNEL_INDEX]

    if channel_name != "ECG1":
        raise ValueError(
            f"Expected ECG1 but received {channel_name}"
        )

    sample_count = int(fs * DURATION_MINUTES * 60)

    if header.sig_len < sample_count:
        raise ValueError("Recording is shorter than requested.")

    record = wfdb.rdrecord(
        uri,
        sampfrom=0,
        sampto=sample_count,
        channels=[CHANNEL_INDEX],
        physical=True
    )

    if record.p_signal is None:
        raise ValueError("No physical ECG signal returned.")

    signal = record.p_signal[:, 0].astype(np.float32)

    if len(signal) != sample_count:
        raise ValueError("Unexpected number of downloaded samples.")

    if not np.all(np.isfinite(signal)):
        raise ValueError("ECG contains invalid numerical values.")

    np.savez_compressed(
        output_file,
        signal_mV=signal,
        fs=fs,
        record_id=record_id,
        split=split,
        channel_name=channel_name,
        unit=channel_unit,
        sample_count=len(signal),
        duration_seconds=len(signal) / fs,
        source_uri=uri
    )

    print("  Channel:", channel_name)
    print("  Unit:", channel_unit)
    print("  Sampling frequency:", fs, "Hz")
    print("  Samples:", len(signal))
    print("  Saved:", output_file)


def main():
    print("=" * 55)
    print("REDLINE V2 - NSRDB RAW DATA ACQUISITION")
    print("=" * 55)

    for split, record_ids in RECORD_SPLITS.items():
        print(f"\n\n--- {split.upper()} ---")

        for record_id in record_ids:
            try:
                download_record(record_id, split)
            except Exception as error:
                print(f"FAILED {record_id}: {error}")

    rows = []

    for split, record_ids in RECORD_SPLITS.items():
        for record_id in record_ids:
            path = RAW_ROOT / split / f"{record_id}.npz"

            if not path.exists():
                continue

            with np.load(path, allow_pickle=False) as data:
                rows.append({
                    "record_id": record_id,
                    "split": split,
                    "channel": str(data["channel_name"]),
                    "unit": str(data["unit"]),
                    "sampling_frequency": float(data["fs"]),
                    "samples": int(data["sample_count"]),
                    "duration_seconds": float(
                        data["duration_seconds"]
                    ),
                    "file": str(path.relative_to(ROOT))
                })

    MANIFEST.parent.mkdir(parents=True, exist_ok=True)

    manifest = pd.DataFrame(rows)
    manifest.to_csv(MANIFEST, index=False)

    print("\n" + "=" * 55)
    print("DOWNLOAD SUMMARY")
    print("=" * 55)

    if not manifest.empty:
        print(manifest.groupby("split")["record_id"].count())

    print("\nSuccessful recordings:", len(manifest))
    print("Expected recordings: 18")
    print("Manifest:", MANIFEST)

    if len(manifest) == 18:
        print("\nAll recordings downloaded successfully.")
    else:
        print("\nSome recordings are missing. Check errors above.")


if __name__ == "__main__":
    main()
