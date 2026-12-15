#!/usr/bin/env bash
# T028 / quickstart §4.1: publicación atómica, nunca sobrescribe, descifra y compara.
# Portable: Linux, CI y Git Bash de Windows (PG_BIN, CR de psql.exe, mensajes en cada rechazo; quickstart §4.4).
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source "$ROOT/scripts/pg-tools.sh"
STEP=inicio STEP_LOG=
# Nunca imprime el log crudo: solo el paso y, si la hay, la primera línea ERROR/FATAL (sin DETAIL, CONTEXT ni filas).
backup_failed() {
  local rc=$1 line=$2 cause=
  if [[ -n $STEP_LOG && -f $STEP_LOG ]]; then cause=$(grep -m 1 -E '(ERROR|FATAL|error|fatal):' "$STEP_LOG" | tr -d '\r' | cut -c1-300 || true); fi
  echo "COPIA FALLIDA: paso=$STEP exit=$rc línea=$line${cause:+ causa: $cause}" >&2
}
fail() { trap - ERR; echo "COPIA FALLIDA: paso=$STEP: $*" >&2; exit 1; }
trap 'backup_failed "$?" "$LINENO"' ERR
[[ -n ${DB:-} ]] || fail 'exporta DB con la conexión (directa o pooler de sesión; con PG*, basta DB=postgres)'
pg_tools_init psql pg_dump git gpg tar cmp || fail 'faltan herramientas'
pg_backup_role_check || fail 'BACKUP_ROLE'
# Sin «pg_dump --version» aquí: el ensayo de CI intercepta pg_dump y cada llamada escribe en la base. Un pg_dump anterior
# al servidor falla solo («server version mismatch») y su línea de error sale en el mensaje del paso.
MODE=production; SHA=; TAG=
while (($#)); do
  case "$1" in --mode) MODE=$2; shift 2 ;; --sha) SHA=$2; shift 2 ;; --tag) TAG=$2; shift 2 ;; *) fail "argumento no válido: $1" ;; esac
done
STEP=referencia
if [[ $MODE = production ]]; then
  [[ -z "${BACKUP_NAME:-}${BACKUP_TEST_CORRUPT:-}" ]] || fail 'BACKUP_NAME y BACKUP_TEST_CORRUPT son solo del ensayo de CI'
  # El proyecto (F199-01): nada más impediría copiar juntia-dev con la etiqueta de producción y darla por buena (sus
  # migraciones pueden coincidir). Solo se admite la forma documentada (quickstart de la 002 §4.4): DB=postgres y las
  # variables PG* del login temporal del CLI. Cualquier otra (URL, clave=valor, servicio, hostaddr) podría llevar la
  # conexión a un sitio distinto del que se valida. Los mensajes no imprimen la contraseña ni la conexión.
  REF_EXPECTED=${EXPECTED_PROJECT_REF:-}
  [[ $REF_EXPECTED =~ ^[a-z0-9]{20}$ ]] || fail 'exporta EXPECTED_PROJECT_REF con la ref del proyecto de producción (20 caracteres)'
  [[ $DB = postgres ]] \
    || fail 'en producción DB debe ser exactamente «postgres»: el servidor y el usuario salen de las variables PG* del login temporal'
  for var in PGSERVICE PGSERVICEFILE PGHOSTADDR; do
    [[ -z ${!var:-} ]] || fail "$var no se admite en producción (unset $var)"
  done
  [[ ${PGPORT:-} = 5432 ]] || fail 'PGPORT debe ser 5432: el pooler de sesión del login temporal'
  [[ ${PGUSER:-} =~ ^[a-z_][a-z0-9_]*\.([a-z0-9]{20})$ && ${BASH_REMATCH[1]} = "$REF_EXPECTED" ]] \
    || fail "PGUSER no es exactamente «<usuario>.$REF_EXPECTED»"
  if [[ ${PGHOST:-} =~ ^db\.([a-z0-9]{20})\.supabase\.co$ ]]; then
    [[ ${BASH_REMATCH[1]} = "$REF_EXPECTED" ]] || fail "PGHOST es de otro proyecto, no de $REF_EXPECTED"
  elif [[ ! ${PGHOST:-} =~ ^aws-[0-9]+-[a-z]{2}-[a-z]+-[0-9]+\.pooler\.supabase\.com$ ]]; then
    fail 'PGHOST no es un pooler de Supabase (aws-N-<región>.pooler.supabase.com) ni db.<ref>.supabase.co'
  fi
  # -C "$ROOT": la etiqueta sale del repositorio del script, no de la carpeta actual (la copia puede ir fuera del repo).
  # Por defecto, la última db-prod-* de origin/main. --tag elige otra (p. ej., la de un proyecto que va detrás); da igual
  # cuál: el manifiesto rechaza la copia si las migraciones aplicadas no son exactamente las de esa etiqueta.
  if [[ -z $TAG ]]; then
    TAG=$(git -C "$ROOT" describe --tags --match 'db-prod-*' --abbrev=0 origin/main) \
      || fail 'no hay etiqueta db-prod-* en origin/main: corre git fetch origin --tags'
  fi
  [[ $TAG = db-prod-* ]] && git -C "$ROOT" rev-parse -q --verify "refs/tags/$TAG^{commit}" > /dev/null \
    || fail "la etiqueta $TAG no es db-prod-* o no existe aquí (git fetch origin --tags)"
  git -C "$ROOT" merge-base --is-ancestor "$TAG" origin/main || fail "la etiqueta $TAG no está en la historia de origin/main"
  REF=$TAG; manifest_ref=(--tag "$TAG")
elif [[ $MODE = ci && ${GITHUB_ACTIONS:-} = true ]]; then
  [[ $SHA =~ ^[0-9a-f]{40}$ ]] || fail '--sha necesita 40 hexadecimales'
  [[ -z $TAG ]] || fail 'el modo ci no lleva --tag'
  REF=$SHA; manifest_ref=(--sha "$SHA")
else fail "modo no válido: $MODE (ci solo en GitHub Actions)"; fi
NAME=${BACKUP_NAME:-juntia-$(date +%Y-%m-%dT%H%M%S)}
[[ $NAME =~ ^juntia-[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}$ ]] || fail "nombre no válido: $NAME"
OUT_GPG="$PWD/$NAME.tar.gpg"; OUT_MAN="$PWD/$NAME.manifest.txt"
WORK=$(mktemp -d "$PWD/.juntia-backup.XXXXXX"); SRC="$WORK/src"; PUBLISHED=()
# F199-03: la carpeta de ESTA copia. Si el proceso muere sin pasar por el trap, se borra esa y solo esa.
echo "Carpeta temporal de esta copia (si se interrumpe, bórrala a mano): $WORK" >&2
SNAPSHOT_PID= SNAPSHOT_INPUT= SNAPSHOT_OUTPUT=
cleanup() {
  rc=$?
  trap - ERR
  if [[ -n $SNAPSHOT_PID ]]; then
    # EOF cierra psql y revierte la transacción de solo lectura si hubo fallo.
    if [[ -n $SNAPSHOT_INPUT ]]; then exec {SNAPSHOT_INPUT}>&- || true; fi
    if [[ -n $SNAPSHOT_OUTPUT ]]; then exec {SNAPSHOT_OUTPUT}<&- || true; fi
    wait "$SNAPSHOT_PID" || true
  fi
  if [[ $rc -ne 0 && ${#PUBLISHED[@]} -gt 0 ]]; then rm -f "${PUBLISHED[@]}"; fi
  git -C "$ROOT" worktree remove --force "$SRC" 2>/dev/null || true
  rm -rf "$WORK"
  exit "$rc"
}
trap cleanup EXIT
STEP=destino
test ! -e "$OUT_GPG" || fail "ya existe $NAME.tar.gpg; nunca se sobrescribe"
test ! -e "$OUT_MAN" || fail "ya existe $NAME.manifest.txt; nunca se sobrescribe"
STEP=worktree STEP_LOG="$WORK/worktree.log"
# Las migraciones salen con LF aunque el equipo use core.autocrlf=true.
git -C "$ROOT" -c core.autocrlf=false -c core.eol=lf worktree add --detach "$SRC" "$REF" > "$STEP_LOG" 2>&1
# La sesión exportadora debe seguir viva hasta terminar dump Y manifiesto.
# Requiere conexión directa o pooler de sesión, nunca de transacción.
STEP=instantanea STEP_LOG="$WORK/snapshot.log"
coproc SNAPSHOT_EXPORTER {
  PGAPPNAME="juntia_backup_snapshot_$$" psql "$DB" -X -qAt -v ON_ERROR_STOP=1 2> "$WORK/snapshot.log"
}
SNAPSHOT_PID=$SNAPSHOT_EXPORTER_PID
# Duplicar los descriptores evita depender de la duración de las variables coproc.
exec {SNAPSHOT_INPUT}>&"${SNAPSHOT_EXPORTER[1]}"
exec {SNAPSHOT_OUTPUT}<&"${SNAPSHOT_EXPORTER[0]}"
# El padre solo conserva los duplicados: en el trap EOF debe llegar realmente a psql.
original_input=${SNAPSHOT_EXPORTER[1]}; original_output=${SNAPSHOT_EXPORTER[0]}
exec {original_input}>&-
exec {original_output}<&-
printf 'begin isolation level repeatable read read only;\nselect pg_export_snapshot();\n' >&"$SNAPSHOT_INPUT"
SNAPSHOT=
IFS= read -r -t 30 SNAPSHOT <&"$SNAPSHOT_OUTPUT" || true
# psql.exe de Windows termina cada línea con CRLF.
SNAPSHOT=${SNAPSHOT%$'\r'}
if [[ ! $SNAPSHOT =~ ^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$ ]]; then
  backup_failed 1 "$LINENO"
  fail 'psql no devolvió un identificador de instantánea válido en 30 s (conexión, credenciales o pooler de transacción)'
fi
STEP=pg_dump STEP_LOG="$WORK/dump.log"
role_args=(); if [[ -n ${BACKUP_ROLE:-} ]]; then role_args=(--role="$BACKUP_ROLE"); fi
pg_dump "$DB" "${role_args[@]}" --snapshot="$SNAPSHOT" --data-only --column-inserts --on-conflict-do-nothing -t 'juntia_data.*' -t auth.users -t auth.identities -f "$WORK/data.sql" > "$STEP_LOG" 2>&1
STEP=manifiesto STEP_LOG=
bash "$ROOT/scripts/backup-manifest.sh" --write --mode "$MODE" "${manifest_ref[@]}" --snapshot "$SNAPSHOT" --migrations "$SRC/supabase/migrations" --db "$DB" --data "$WORK/data.sql" > "$WORK/manifest.txt"
STEP=cierre-instantanea STEP_LOG="$WORK/snapshot.log"
printf 'commit;\n\\q\n' >&"$SNAPSHOT_INPUT"
exec {SNAPSHOT_INPUT}>&-
exec {SNAPSHOT_OUTPUT}<&-
wait "$SNAPSHOT_PID"
SNAPSHOT_PID=
STEP=tar STEP_LOG=
tar -cf "$WORK/juntia.tar" -C "$WORK" data.sql manifest.txt
STEP=gpg
if [[ $MODE = ci ]]; then
  : "${JUNTIA_BACKUP_PASSPHRASE:?solo frase sintética del runner}"
  gpg --batch --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$WORK/juntia.tar.gpg" "$WORK/juntia.tar" 3<<<"$JUNTIA_BACKUP_PASSPHRASE"
  if [[ ${BACKUP_TEST_CORRUPT:-0} = 1 ]]; then printf 'corrupt synthetic archive' > "$WORK/juntia.tar.gpg"; fi
  gpg --batch --pinentry-mode loopback --passphrase-fd 3 -d -o "$WORK/check.tar" "$WORK/juntia.tar.gpg" 3<<<"$JUNTIA_BACKUP_PASSPHRASE"
else
  # Sin --batch: la frase la escribe el fundador en la ventana de pinentry (pinentry-w32 en Windows). Sin caché del
  # agente, para que el descifrado de comprobación pruebe la frase guardada (pegada desde el gestor de contraseñas) y no
  # la recién escrita.
  gpg --no-symkey-cache --symmetric --cipher-algo AES256 -o "$WORK/juntia.tar.gpg" "$WORK/juntia.tar"
  gpg --no-symkey-cache -d -o "$WORK/check.tar" "$WORK/juntia.tar.gpg"
fi
STEP=comprobacion
cmp -s "$WORK/juntia.tar" "$WORK/check.tar" || fail 'el descifrado de comprobación no coincide con el original'
STEP=publicacion
ln "$WORK/juntia.tar.gpg" "$OUT_GPG"; PUBLISHED+=("$OUT_GPG")
ln "$WORK/manifest.txt" "$OUT_MAN"; PUBLISHED+=("$OUT_MAN")
echo "COPIA LISTA: $NAME.tar.gpg (modo $MODE, referencia $REF)"
