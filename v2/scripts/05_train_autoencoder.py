from pathlib import Path
import json

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import tensorflow as tf
from tensorflow.keras import layers, models, callbacks


# ==================================================
# REDLINE V2 - 1D CONVOLUTIONAL AUTOENCODER TRAINING
# Trained strictly on clean NSRDB normal beats
# ==================================================

ROOT = Path(__file__).resolve().parents[1]
PROC_ROOT = ROOT / "data" / "processed" / "nsrdb"
MODEL_DIR = ROOT / "models"
THRESH_DIR = ROOT / "thresholds"
LOG_DIR = ROOT / "logs"
PLOT_DIR = ROOT / "results" / "plots"

for d in (MODEL_DIR, THRESH_DIR, LOG_DIR, PLOT_DIR):
    d.mkdir(parents=True, exist_ok=True)

SEED = 42
tf.keras.utils.set_random_seed(SEED)

EPOCHS = 40
BATCH_SIZE = 64
LEARNING_RATE = 1e-3


def load_clean_split(split_name: str):
    split_dir = PROC_ROOT / split_name
    npz_files = sorted(split_dir.glob("*/beats_140_mV.npz"))
    if not npz_files:
        raise FileNotFoundError(f"No preprocessed files found in {split_dir}")

    beats_list = []
    record_ids = []

    for f in npz_files:
        with np.load(f, allow_pickle=False) as d:
            beats = d["beats_mV"].astype(np.float32)
            has_overlap = d["contains_other_r_peak"].astype(bool)
            rec_id = str(d["record_id"])

        clean = beats[~has_overlap]
        beats_list.append(clean)
        record_ids.extend([rec_id] * len(clean))

    X = np.concatenate(beats_list, axis=0)
    return X, np.array(record_ids)


def build_autoencoder(seq_len: int = 140) -> models.Model:
    inputs = layers.Input(shape=(seq_len, 1), name="ecg_input")

    # Encoder
    x = layers.Conv1D(32, 7, padding="same", activation="relu")(inputs)
    x = layers.MaxPooling1D(2, padding="same")(x)          # 70
    x = layers.Conv1D(16, 5, padding="same", activation="relu")(x)
    x = layers.MaxPooling1D(2, padding="same")(x)          # 35
    x = layers.Conv1D(8, 3, padding="same", activation="relu")(x)
    encoded = layers.MaxPooling1D(2, padding="same", name="bottleneck")(x)  # 18

    # Decoder
    x = layers.Conv1D(8, 3, padding="same", activation="relu")(encoded)
    x = layers.UpSampling1D(2)(x)                          # 36
    x = layers.Conv1D(16, 5, padding="same", activation="relu")(x)
    x = layers.UpSampling1D(2)(x)                          # 72
    x = layers.Conv1D(32, 7, padding="same", activation="relu")(x)
    x = layers.UpSampling1D(2)(x)                          # 144
    x = layers.Cropping1D((2, 2))(x)                       # 140
    outputs = layers.Conv1D(1, 3, padding="same", activation="linear", name="ecg_output")(x)

    return models.Model(inputs, outputs, name="redline_v2_1d_cae")


def main():
    print("=" * 60)
    print("REDLINE V2 - 1D CAE TRAINING")
    print("=" * 60)

    # 1. Load clean splits
    X_train_raw, train_recs = load_clean_split("train")
    X_val_raw, val_recs = load_clean_split("validation")
    X_test_raw, test_recs = load_clean_split("normal_test")

    print(f"Clean train beats:       {X_train_raw.shape[0]}")
    print(f"Clean validation beats:  {X_val_raw.shape[0]}")
    print(f"Clean normal_test beats: {X_test_raw.shape[0]}")

    # 2. Global normalization fitted ONLY on train
    train_mean = float(np.mean(X_train_raw))
    train_std = float(np.std(X_train_raw))
    if train_std < 1e-8:
        raise ValueError("Training std is near zero.")

    X_train = ((X_train_raw - train_mean) / train_std)[..., np.newaxis]
    X_val = ((X_val_raw - train_mean) / train_std)[..., np.newaxis]
    X_test = ((X_test_raw - train_mean) / train_std)[..., np.newaxis]

    norm_stats = {
        "mean": train_mean,
        "std": train_std,
        "source_split": "train_clean_only"
    }
    with open(MODEL_DIR / "norm_stats.json", "w", encoding="utf-8") as f:
        json.dump(norm_stats, f, indent=4)

    # 3. Build and compile model
    model = build_autoencoder(seq_len=X_train.shape[1])
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=LEARNING_RATE),
        loss="mse"
    )
    model.summary()

    # 4. Train
    cb = [
        callbacks.EarlyStopping(
            monitor="val_loss",
            patience=6,
            restore_best_weights=True
        ),
        callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=0.5,
            patience=3,
            min_lr=1e-5
        ),
        callbacks.CSVLogger(LOG_DIR / "training_log.csv")
    ]

    history = model.fit(
        X_train, X_train,
        validation_data=(X_val, X_val),
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        shuffle=True,
        callbacks=cb,
        verbose=1
    )

    model_path = MODEL_DIR / "redline_v2_cae.keras"
    model.save(model_path)
    print(f"\nModel saved to: {model_path}")

    # 5. Compute reconstruction MSE per beat
    val_recon = model.predict(X_val, verbose=0)
    test_recon = model.predict(X_test, verbose=0)

    val_mse = np.mean((X_val - val_recon) ** 2, axis=(1, 2))
    test_mse = np.mean((X_test - test_recon) ** 2, axis=(1, 2))

    # Candidate thresholds derived strictly from validation normal beats
    thresholds = {
        "p95": float(np.percentile(val_mse, 95)),
        "p99": float(np.percentile(val_mse, 99)),
        "mean_plus_3std": float(np.mean(val_mse) + 3.0 * np.std(val_mse)),
        "val_mse_mean": float(np.mean(val_mse)),
        "val_mse_std": float(np.std(val_mse)),
        "val_mse_median": float(np.median(val_mse)),
        "normal_test_mse_mean": float(np.mean(test_mse)),
        "normal_test_mse_median": float(np.median(test_mse)),
        "normal_test_flag_rate_p95": float(np.mean(test_mse > np.percentile(val_mse, 95))),
        "normal_test_flag_rate_p99": float(np.mean(test_mse > np.percentile(val_mse, 99))),
    }

    with open(THRESH_DIR / "v2_thresholds.json", "w", encoding="utf-8") as f:
        json.dump(thresholds, f, indent=4)

    print("\nVALIDATION THRESHOLDS & NORMAL_TEST CHECK")
    print("-" * 45)
    for k, v in thresholds.items():
        print(f"  {k:28s}: {v:.6f}")

    # Per-recording summary on normal_test
    print("\nNORMAL_TEST PER-RECORDING MSE")
    print("-" * 45)
    for rec in sorted(set(test_recs)):
        mask = test_recs == rec
        r_mse = test_mse[mask]
        flag_p99 = np.mean(r_mse > thresholds["p99"]) * 100
        print(
            f"  {rec}: n={mask.sum():4d} | mean={r_mse.mean():.5f} | "
            f"median={np.median(r_mse):.5f} | >p99: {flag_p99:5.2f}%"
        )

    # 6. Save loss curve and MSE distribution plot
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))

    axes[0].plot(history.history["loss"], label="Train MSE")
    axes[0].plot(history.history["val_loss"], label="Val MSE")
    axes[0].set_title("RedLine V2 CAE Training Loss")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("MSE")
    axes[0].legend()
    axes[0].grid(True)

    axes[1].hist(val_mse, bins=50, alpha=0.6, label="Validation (normal)", density=True)
    axes[1].hist(test_mse, bins=50, alpha=0.6, label="Normal Test", density=True)
    axes[1].axvline(thresholds["p99"], color="red", linestyle="--", label="Val p99 threshold")
    axes[1].set_title("Reconstruction MSE Distribution")
    axes[1].set_xlabel("Beat MSE")
    axes[1].set_ylabel("Density")
    axes[1].legend()
    axes[1].grid(True)

    plt.tight_layout()
    plot_path = PLOT_DIR / "v2_training_and_mse.png"
    plt.savefig(plot_path, dpi=150)
    plt.close()
    print(f"\nPlot saved to: {plot_path}")


if __name__ == "__main__":
    main()