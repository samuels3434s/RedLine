import numpy as np
import pandas as pd
import tensorflow as tf
import matplotlib.pyplot as plt
from pathlib import Path

from sklearn.model_selection import train_test_split
from tensorflow.keras import layers, Model
from tensorflow.keras.callbacks import EarlyStopping

ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / 'models'
THRESH_DIR = ROOT / 'thresholds'
PLOT_DIR = ROOT / 'results' / 'plots'

for directory in (MODEL_DIR, THRESH_DIR, PLOT_DIR):
    directory.mkdir(parents=True, exist_ok=True)

# --------------------------------------------------
# 1. Load dataset
# --------------------------------------------------

URL = "http://storage.googleapis.com/download.tensorflow.org/data/ecg.csv"

df = pd.read_csv(URL, header=None)

X = df.iloc[:, :-1].values.astype("float32")
y = df.iloc[:, -1].values

# In this dataset: class 1 = normal, class 0 = abnormal
normal_data = X[y == 1]
abnormal_data = X[y == 0]

print("Total samples:", len(X))
print("Normal samples:", len(normal_data))
print("Abnormal samples:", len(abnormal_data))

# --------------------------------------------------
# 2. Split normal data
# --------------------------------------------------

normal_train, normal_val = train_test_split(
    normal_data,
    test_size=0.20,
    random_state=42
)

# Fit normalization using training data only
minimum = normal_train.min()
maximum = normal_train.max()

def normalize(data):
    return (data - minimum) / (maximum - minimum)

normal_train = normalize(normal_train)
normal_val = normalize(normal_val)
abnormal_data = normalize(abnormal_data)

# Add channel dimension: (samples, 140, 1)
normal_train = normal_train[..., np.newaxis]
normal_val = normal_val[..., np.newaxis]
abnormal_data = abnormal_data[..., np.newaxis]

# --------------------------------------------------
# 3. Build 1D Convolutional Autoencoder
# --------------------------------------------------

input_layer = layers.Input(shape=(140, 1))

# Encoder
x = layers.Conv1D(
    16, 7, activation="relu", padding="same"
)(input_layer)

x = layers.MaxPooling1D(2, padding="same")(x)

x = layers.Conv1D(
    8, 5, activation="relu", padding="same"
)(x)

x = layers.MaxPooling1D(2, padding="same")(x)

x = layers.Flatten()(x)

# Bottleneck
latent = layers.Dense(
    16, activation="relu", name="bottleneck"
)(x)

# Decoder
x = layers.Dense(35 * 8, activation="relu")(latent)

x = layers.Reshape((35, 8))(x)

x = layers.UpSampling1D(2)(x)

x = layers.Conv1D(
    8, 5, activation="relu", padding="same"
)(x)

x = layers.UpSampling1D(2)(x)

x = layers.Conv1D(
    16, 5, activation="relu", padding="same"
)(x)

output_layer = layers.Conv1D(
    1, 7, activation="linear", padding="same"
)(x)

autoencoder = Model(input_layer, output_layer)

autoencoder.compile(
    optimizer="adam",
    loss="mse"
)

autoencoder.summary()

# --------------------------------------------------
# 4. Train only on normal ECG samples
# --------------------------------------------------

early_stop = EarlyStopping(
    monitor="val_loss",
    patience=5,
    restore_best_weights=True
)

history = autoencoder.fit(
    normal_train,
    normal_train,
    epochs=40,
    batch_size=32,
    validation_data=(normal_val, normal_val),
    callbacks=[early_stop],
    shuffle=True
)

# --------------------------------------------------
# 5. Calculate reconstruction errors
# --------------------------------------------------

normal_reconstructed = autoencoder.predict(
    normal_val, verbose=0
)

abnormal_reconstructed = autoencoder.predict(
    abnormal_data, verbose=0
)

normal_mse = np.mean(
    np.square(normal_val - normal_reconstructed),
    axis=(1, 2)
)

abnormal_mse = np.mean(
    np.square(abnormal_data - abnormal_reconstructed),
    axis=(1, 2)
)

# Demonstration threshold: 99th percentile of normal validation MSE
threshold = np.percentile(normal_mse, 99)

print("\n---------------- RESULTS ----------------")

print("Normal validation MSE (mean):", np.mean(normal_mse))
print("Abnormal sample MSE (mean):", np.mean(abnormal_mse))
print("MSE threshold:", threshold)

print(
    "Normal validation samples above threshold:",
    np.sum(normal_mse > threshold),
    "/", len(normal_mse)
)

print(
    "Abnormal samples above threshold:",
    np.sum(abnormal_mse > threshold),
    "/", len(abnormal_mse)
)

# --------------------------------------------------
# 6. Save model and threshold
# --------------------------------------------------

autoencoder.save(MODEL_DIR / "redline_autoencoder.keras")

with open(THRESH_DIR / "redline_threshold.txt", "w") as f:
    f.write(str(threshold))

# --------------------------------------------------
# 7. Plot original and reconstructed ECG beats
# --------------------------------------------------

# Choose a normal beat near the median reconstruction error
normal_index = np.argsort(normal_mse)[len(normal_mse) // 2]

# Choose an abnormal example with the largest reconstruction error
abnormal_index = np.argmax(abnormal_mse)

fig, axes = plt.subplots(2, 1, figsize=(12, 8))

axes[0].plot(
    normal_val[normal_index, :, 0],
    label="Original normal ECG"
)

axes[0].plot(
    normal_reconstructed[normal_index, :, 0],
    label="Reconstructed ECG",
    linestyle="--"
)

axes[0].set_title(
    f"Normal ECG | MSE = {normal_mse[normal_index]:.6f}"
)

axes[0].set_xlabel("Sample point")
axes[0].set_ylabel("Normalized amplitude")
axes[0].legend()
axes[0].grid(True)

axes[1].plot(
    abnormal_data[abnormal_index, :, 0],
    label="Original abnormal ECG"
)

axes[1].plot(
    abnormal_reconstructed[abnormal_index, :, 0],
    label="Reconstructed ECG",
    linestyle="--"
)

axes[1].set_title(
    f"Abnormal ECG example | MSE = {abnormal_mse[abnormal_index]:.6f}"
)

axes[1].set_xlabel("Sample point")
axes[1].set_ylabel("Normalized amplitude")
axes[1].legend()
axes[1].grid(True)

plt.tight_layout()
plt.savefig(PLOT_DIR / "reconstruction.png", dpi=200)
plt.show()

# --------------------------------------------------
# 8. Plot MSE distributions
# --------------------------------------------------

plt.figure(figsize=(10, 5))

plt.hist(
    normal_mse,
    bins=50,
    alpha=0.7,
    label="Normal ECG"
)

plt.hist(
    abnormal_mse,
    bins=50,
    alpha=0.7,
    label="Abnormal ECG"
)

plt.axvline(
    threshold,
    linestyle="--",
    label="Demonstration threshold"
)

plt.xlabel("Mean Squared Reconstruction Error")
plt.ylabel("Number of samples")
plt.title("RedLine: Reconstruction Error Distribution")
plt.legend()
plt.grid(True)

plt.tight_layout()
plt.savefig(PLOT_DIR / "mse_distribution.png", dpi=200)
plt.show()

print("\nFiles saved:")
print("1. models/redline_autoencoder.keras")
print("2. thresholds/redline_threshold.txt")
print("3. results/plots/reconstruction.png")
print("4. results/plots/mse_distribution.png")
