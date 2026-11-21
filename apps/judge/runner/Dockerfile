# Runner image for TensorDojo submissions: Python, numpy and the harness only.
# Build with `pnpm --filter @tensordojo/judge build:runner` (context: apps/judge).
FROM python:3.12-slim

# Single-threaded BLAS keeps numpy inside --cpus 1 and well under --pids-limit.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OPENBLAS_NUM_THREADS=1 \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    HOME=/tmp

RUN pip install --no-cache-dir numpy==2.5.4 \
    && useradd --uid 10001 --user-group --no-create-home --home-dir /tmp --shell /usr/sbin/nologin runner

COPY judge/harness.py /opt/tensordojo/harness.py

USER 10001:10001
WORKDIR /tmp
CMD ["python", "-I", "-B", "/opt/tensordojo/harness.py"]
