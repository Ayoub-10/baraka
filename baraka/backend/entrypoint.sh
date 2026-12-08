#!/bin/sh
set -e

# Attente de PostgreSQL
if [ "${DB_ENGINE:-postgres}" = "postgres" ]; then
  echo "Attente de la base de données ${POSTGRES_HOST:-db}:${POSTGRES_PORT:-5432}…"
  python - <<'PY'
import os, socket, time
host, port = os.environ.get("POSTGRES_HOST", "db"), int(os.environ.get("POSTGRES_PORT", "5432"))
for _ in range(60):
    try:
        socket.create_connection((host, port), timeout=2).close()
        break
    except OSError:
        time.sleep(1)
else:
    raise SystemExit("Base de données injoignable")
PY
fi

python manage.py migrate --noinput
python manage.py collectstatic --noinput >/dev/null

if [ "${SEED_DEMO:-0}" = "1" ]; then
  python manage.py seed_demo --force || true
fi

exec "$@"
