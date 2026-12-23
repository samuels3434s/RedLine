from pathlib import Path
import pandas as pd
import wfdb

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "results" / "metrics" / "nsrdb_metadata.csv"

RECORDS = [
    "16265", "16272", "16273",
    "16420", "16483", "16539",
    "16773", "16786", "16795",
    "17052", "17453", "18177",
    "18184", "19088", "19090",
    "19093", "19140", "19830"
]

rows = []

for record_id in RECORDS:
    print(f"\nInspecting {record_id}...")

    try:
        header = wfdb.rdheader(record_id, pn_dir="nsrdb/1.0.0")

        duration = header.sig_len / header.fs

        rows.append({
            "record_id": record_id,
            "sampling_frequency": header.fs,
            "channels": header.n_sig,
            "samples": header.sig_len,
            "duration_hours": round(duration / 3600, 3),
            "signal_names": ", ".join(header.sig_name or []),
            "signal_units": ", ".join(header.units or [])
        })

        print("Sampling rate:", header.fs)
        print("Channels:", header.n_sig)
        print("Duration:", round(duration / 3600, 2), "hours")

    except Exception as error:
        print("ERROR:", error)

if not rows:
    raise RuntimeError("No recording metadata retrieved.")

df = pd.DataFrame(rows)
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(OUTPUT, index=False)

print("\nMETADATA SUMMARY")
print(df.to_string(index=False))
print("\nSaved:", OUTPUT)
