FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TF_CPP_MIN_LOG_LEVEL=2 \
    PORT=7860

RUN useradd -m -u 1000 user

WORKDIR /app

COPY --chown=user:user requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r /app/requirements.txt

COPY --chown=user:user backend/main.py /app/backend/main.py
COPY --chown=user:user v2/models/ /app/v2/models/
COPY --chown=user:user v2/thresholds/ /app/v2/thresholds/
COPY --chown=user:user v2/results/metrics/v2_mitdb_beat_scores.csv /app/v2/results/metrics/v2_mitdb_beat_scores.csv
COPY --chown=user:user v2/results/metrics/v2_preprocessing_summary.csv /app/v2/results/metrics/v2_preprocessing_summary.csv

USER user

EXPOSE 7860

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
