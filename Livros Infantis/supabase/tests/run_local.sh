#!/usr/bin/env bash
# Sobe um Postgres descartável, aplica o stub do Supabase + migrações da Fase 1 e roda os testes.
# Uso: ./supabase/tests/run_local.sh   (requer binários do PostgreSQL 15+ no PATH ou em PG_BIN)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
MIG="$HERE/../migrations"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
DATA="$(mktemp -d)"; PORT="${PORT:-55432}"
RUN_AS=""; if [ "$(id -u)" = "0" ]; then RUN_AS="runuser -u postgres --"; chown postgres "$DATA"; fi
cleanup() { $RUN_AS "$PG_BIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
$RUN_AS "$PG_BIN/initdb" -D "$DATA" -U postgres --auth=trust >/dev/null
$RUN_AS "$PG_BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -w start >/dev/null
PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$HERE/00_supabase_stub.sql" >/dev/null
for f in "$MIG"/*.sql; do echo "aplicando $(basename "$f")"; "${PSQL[@]}" -f "$f" >/dev/null; done
for t in "$HERE"/[1-9]*_tests.sql; do "${PSQL[@]}" -f "$t" | grep -E "^(==|TODOS)"; done 
