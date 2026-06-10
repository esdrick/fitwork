# Stage 1: build — instala dependencias con gcc, etc.
FROM python:3.12-slim-bookworm AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends gcc python3-dev && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Stage 2: runtime — imagen limpia sin herramientas de compilación
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Parchear vulnerabilidades del OS
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*

# Usuario sin privilegios
RUN useradd --no-create-home --uid 1000 appuser

WORKDIR /app

# Copiar solo los paquetes instalados, no el compilador
COPY --from=builder /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin

COPY . .

RUN chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
