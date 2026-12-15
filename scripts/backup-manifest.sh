#!/usr/bin/env bash
# T027: mismo formato y mismas comprobaciones para CI y producción; solo sumas y recuentos.
# Portable: la salida de psql.exe de Windows trae CRLF; se quita el CR antes de compararla (quickstart §4.4).
set -euo pipefail
reject() { echo "MANIFIESTO RECHAZADO: $*" >&2; exit 1; }
ACTION= MODE= SHA= TAG= MIGRATIONS= DB= DATA= MANIFEST= SNAPSHOT=
while (($#)); do
  case "$1" in
    --write|--verify) ACTION=${1#--}; shift ;;
    --mode) MODE=$2; shift 2 ;; --sha) SHA=$2; shift 2 ;; --tag) TAG=$2; shift 2 ;;
    --snapshot) SNAPSHOT=$2; shift 2 ;;
    --migrations) MIGRATIONS=$2; shift 2 ;; --db) DB=$2; shift 2 ;; --data) DATA=$2; shift 2 ;;
    --manifest) MANIFEST=$2; shift 2 ;; *) echo 'Argumento de manifiesto no válido' >&2; exit 1 ;;
  esac
done
test "$ACTION" = write || test "$ACTION" = verify || reject 'falta --write o --verify'
if [[ $ACTION = write ]]; then
  [[ $SNAPSHOT =~ ^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$ ]] || reject "identificador de instantánea no válido"
  IMPORT_SNAPSHOT=true
else
  test -z "$SNAPSHOT" || reject '--verify no admite --snapshot'
  IMPORT_SNAPSHOT=false
fi
test -d "$MIGRATIONS" || reject "no existe la carpeta de migraciones $MIGRATIONS"
test -f "$DATA" || reject "no existe $DATA"
test -n "$DB" || reject 'falta --db'
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source "$ROOT/scripts/pg-tools.sh"
pg_tools_init psql git sha256sum || reject 'faltan herramientas'
pg_backup_role_check || reject 'BACKUP_ROLE'
if [[ $MODE = production ]]; then
  if [[ $ACTION = verify && -z $TAG ]]; then TAG=$(sed -n 's/^tag=//p' "$MANIFEST" | tr -d '\r'); fi
  [[ $TAG = db-prod-* ]] || reject "etiqueta no válida: ${TAG:-vacía}"
  SHA=$(git -C "$ROOT" rev-parse --verify "$TAG^{commit}") || reject "la etiqueta $TAG no existe aquí: corre git fetch origin --tags"
elif [[ $MODE = ci ]]; then
  [[ $SHA =~ ^[0-9a-f]{40}$ ]] || reject '--sha necesita 40 hexadecimales'
  test "$(git -C "$ROOT" rev-parse --verify "$SHA^{commit}")" = "$SHA" || reject "el commit $SHA no existe aquí"
  test -z "$TAG" || reject 'el modo ci no lleva etiqueta'
else reject "modo no válido: ${MODE:-vacío}"; fi
WORK=$(mktemp -d)
trap 'rc=$?; rm -rf "$WORK"; exit "$rc"' EXIT
export PGTZ=UTC PGDATESTYLE=ISO
# Cada fichero debe corresponder exactamente al commit elegido, no basta su nombre.
git -C "$ROOT" ls-tree "$SHA:supabase/migrations" | awk '{print $3 "  " $4}' > "$WORK/git-files"
for file in "$MIGRATIONS"/*.sql; do
  name=$(basename "$file")
  expected=$(awk -v name="$name" '$2==name {print $1}' "$WORK/git-files")
  test -n "$expected" || reject "la migración $name no está en el commit $SHA"
  test "$(git -C "$ROOT" hash-object "$file")" = "$expected" || reject "la migración $name difiere del commit $SHA"
  printf '%s\n' "${name%%_*}"
done | sort > "$WORK/expected-versions"
test "$(wc -l < "$WORK/git-files")" = "$(wc -l < "$WORK/expected-versions")" || reject "faltan migraciones del commit $SHA en $MIGRATIONS"
# F40-1: TODAS las consultas del manifiesto comparten una conexión/transacción.
# --write importa la instantánea viva de backup.sh; --verify usa su propia RR.
# BACKUP_ROLE (pg-tools.sh): el SET ROLE va antes del BEGIN, porque SET TRANSACTION SNAPSHOT debe ser lo primero de la transacción.
use_role=false; if [[ -n ${BACKUP_ROLE:-} ]]; then use_role=true; fi
psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -v import_snapshot="$IMPORT_SNAPSHOT" -v snapshot="$SNAPSHOT" \
  -v use_role="$use_role" -v role="${BACKUP_ROLE:-}" <<'SQL' | tr -d '\r' > "$WORK/database-manifest"
\if :use_role
set role :"role";
\endif
-- Sin RLS: si el rol no la salta, la consulta falla en lugar de contar menos filas en silencio (como hace pg_dump).
set row_security = off;
begin isolation level repeatable read read only;
\if :import_snapshot
set transaction snapshot :'snapshot';
\endif
select 'migration='||version from supabase_migrations.schema_migrations order by version;
-- La clave primaria completa fija el orden, incluidos los tres campos de idempotencia. 008: las tres tablas hijas de la
-- distribución no tienen clave primaria (ADR-021 §2); ahí ordena la fila entera, que también fija un orden total.
select format('select %L || count(*)::text || ''|'' || coalesce(md5(string_agg(t::text, ''|'' order by %s)),md5('''')) from %I.%I t;',
 'table='||n.nspname||'.'||c.relname||'|',
 coalesce((select string_agg(format('t.%I',a.attname),',' order by k.ordinality)
  from pg_index i cross join lateral unnest(i.indkey) with ordinality k(attnum,ordinality)
  join pg_attribute a on a.attrelid=c.oid and a.attnum=k.attnum
  where i.indrelid=c.oid and i.indisprimary),'t::text'),n.nspname,c.relname)
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where c.relkind='r' and (n.nspname='juntia_data' or (n.nspname='auth' and c.relname in ('users','identities')))
order by n.nspname,c.relname
\gexec
commit;
SQL
sed -n 's/^migration=//p' "$WORK/database-manifest" > "$WORK/applied-versions"
if ! cmp -s "$WORK/expected-versions" "$WORK/applied-versions"; then
  echo "MANIFIESTO RECHAZADO: migraciones aplicadas no coinciden (sha=$SHA)" >&2
  exit 1
fi
{
  printf 'mode=%s\nsha=%s\n' "$MODE" "$SHA"
  [[ $MODE != production ]] || printf 'tag=%s\n' "$TAG"
  sed 's/^/migration=/' "$WORK/applied-versions"
  printf 'data_sha256=%s\n' "$(sha256sum "$DATA" | cut -d' ' -f1)"
  grep '^table=' "$WORK/database-manifest"
} > "$WORK/actual"
if [[ $ACTION = write ]]; then cat "$WORK/actual";
else
  diff -u "$MANIFEST" "$WORK/actual" || reject 'el manifiesto de la copia no coincide con la base restaurada (diff arriba)'
  cat "$WORK/actual"
  echo 'MANIFIESTO COINCIDE'
fi
