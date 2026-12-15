#!/usr/bin/env bash
# T029–T030 / FR-059, T026b y 004: dos restauraciones vacías y controles negativos.
# Cambio del protocolo de restauración (AGENTS §17), autorizado por el gestor:
# order-restore-data carga P0-3 con solo cuatro triggers de negocio nombrados
# suspendidos, un arco FK diferido, reactivación explícita y doble comprobación
# de restricciones. check-invariants corre antes del COMMIT de psql -1.
# Nunca se suspenden los triggers de P0-1/P0-2, los de solo inserción ni FK.
# 008 (ADR-021 §7.4; research R11; ampliación autorizada por F-2, «Sí, ya lo autoriza (Recomendado)», Alejandro, 10 dic
# 2026): la semilla trae la historia de la distribución junto con Recurrentes, así que los dos protocolos de carga corren
# en la misma transacción por los dos caminos; la equivalencia funcional (pantalla e historial por persona, contexto y
# mes) se compara antes de copiar y después de A y de B; N12, una copia alterada por cada invariante nuevo.
set -Eeuo pipefail
ROOT=$(git rev-parse --show-toplevel)
source "$ROOT/scripts/restore-progress.sh"
for required in backup-manifest.sh backup.sh restore-plain.sh; do
  test -f "$ROOT/scripts/$required" || { echo "FALTA: scripts/$required" >&2; exit 1; }
done
: "${GITHUB_SHA:?solo en el runner de CI}" "${DB_URL:?}" "${RUNNER_TEMP:?}"
WORK=$(mktemp -d "$RUNNER_TEMP/restore-drill.XXXXXX")
PG=${PG:-postgresql://postgres@127.0.0.1:5432}
export PG JUNTIA_BACKUP_PASSPHRASE
JUNTIA_BACKUP_PASSPHRASE=$(openssl rand -hex 32)
cleanup() { rc=$?; trap - ERR; rm -rf "$WORK"; printf 'RESTORE drill exit=%s\n' "$rc"; exit "$rc"; }
trap cleanup EXIT
export DRILL_USER_FILE="$WORK/user.json"
restore_quiet_step seed "$WORK/seed.log" node "$ROOT/tests/support/restore-user.mjs" seed
# ADR-019 §10 (revisión del PR #167): la auditoría de un atajo borrado se restaura tal cual y el atajo no vuelve.
# La semilla crea, edita y borra un atajo privado (tests/support/restore-presets.mjs). No hay invariante de huérfanos en
# check-invariants.sql (un evento sin su atajo es lo esperado después de borrar): la coherencia se comprueba aquí, en el
# ensayo, antes de la copia y después del camino A. El camino B la cubre con el recuento y la huella de audit_events.
DELETED_PRESET=$(node -e 'process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.env.DRILL_USER_FILE,"utf8")).deletedPreset))')
[[ $DELETED_PRESET =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]]
# Las filas completas (a::text), con id, actor, fechas, cuerpo y clasificación, en un orden fijo.
deleted_preset_audit() {
  psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select a::text from juntia_data.audit_events a where a.entity_type='capture_preset' and a.entity_id='$DELETED_PRESET' order by a.occurred_at,a.id"
}
# Coherencia: el atajo no existe; su auditoría es alta v1, edición v2 y borrado v2, de la dueña, clasificada para ella,
# con solo {scope, version} (§8) y el borrado al final. En toda la tabla, sin huérfanos: cada atajo vivo tiene un alta y
# ningún borrado, y cada entidad auditada sin atajo tiene un alta y un borrado, que es su último evento.
deleted_preset_coherent() {
  test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "
    select count(*)=3
      and count(*) filter(where action='create' and \"after\"->>'version'='1')=1
      and count(*) filter(where action='update' and \"after\"->>'version'='2')=1
      and count(*) filter(where action='delete' and \"after\"->>'version'='2')=1
      and bool_and(\"after\"->>'scope'='me' and \"after\"-'scope'-'version'='{}'::jsonb and \"before\" is null and reason is null
        and visible_to_user_id=actor_user_id)
      and max(occurred_at) filter(where action='delete')=max(occurred_at)
      and not exists(select 1 from juntia_data.capture_presets where id='$DELETED_PRESET')
    from juntia_data.audit_events where entity_type='capture_preset' and entity_id='$DELETED_PRESET'")" = t
  test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "
    with e as (select entity_id,count(*) filter(where action='create') c,count(*) filter(where action='delete') d,
        max(occurred_at) last,max(occurred_at) filter(where action='delete') del
      from juntia_data.audit_events where entity_type='capture_preset' group by entity_id)
    select (select count(*) from e left join juntia_data.capture_presets p on p.id=e.entity_id
        where e.c<>1 or (p.id is null and (e.d<>1 or e.del<>e.last)) or (p.id is not null and e.d<>0))
      +(select count(*) from juntia_data.capture_presets p where not exists(select 1 from e where e.entity_id=p.id))")" = 0
}
restore_mark presets.deleted-audit.before
deleted_preset_coherent
deleted_preset_audit > "$WORK/deleted-preset-audit.txt"
test "$(wc -l < "$WORK/deleted-preset-audit.txt")" = 3
# 008 · T040 (ADR-021 §7.4; research R11): la equivalencia funcional de la distribución, solo del ensayo. Una línea por
# persona y contexto con la huella de la pantalla de cada mes y de todas las páginas del historial, leídas como esa
# persona. La salida y el error quedan en archivos del temporal privado; se comparan con cmp, nunca se imprimen.
distribution_equivalence() { psql "$1" -X -qAt -v ON_ERROR_STOP=1 -f "$ROOT/supabase/restore/distribution-equivalence.sql" > "$2" 2> "$2.err"; }
restore_step distribution.equivalence.before distribution_equivalence "$DB_URL" "$WORK/distribution-equivalence.before"
# La semilla trae a las dos personas de la pareja, cada una en Yo y en Nosotros.
test "$(grep -Ec '^[0-9a-f-]{36}[|](me|us)[|][0-9]+[|][0-9a-f]{32}$' "$WORK/distribution-equivalence.before")" -ge 4
mkdir "$WORK/good"
# F40-1: «una escritura después de exportar la instantánea y antes del manifiesto
# no cambia la copia». Se intercepta solo pg_dump del test, nunca el de producción.
mkdir "$WORK/concurrent-bin"
export DRILL_REAL_PG_DUMP DRILL_SNAPSHOT_MARKER="$WORK/dump-snapshot"
DRILL_REAL_PG_DUMP=$(command -v pg_dump)
cat > "$WORK/concurrent-bin/pg_dump" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
imported=false
for arg in "$@"; do [[ $arg != --snapshot=* ]] || imported=true; done
"$DRILL_REAL_PG_DUMP" "$@"
# Otra conexión confirma una escritura que el manifiesto no debe ver.
psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "insert into juntia_data.signup_allowlist(email) values('snapshot-concurrent@seed.test')"
printf '%s\n' "$imported" > "$DRILL_SNAPSHOT_MARKER"
echo "F40-1: escritura concurrente confirmada después del dump; snapshot importado=$imported" >&2
SH
chmod +x "$WORK/concurrent-bin/pg_dump"
# PR #199 (M1): la copia buena y la verificación del camino A corren con BACKUP_ROLE=postgres, como el login temporal del CLI
# en Windows: pg_dump --role y el SET ROLE del manifiesto contra PostgreSQL de verdad. Las demás copias, sin él.
backup_copy() { (cd "$WORK/good"; PATH="$WORK/concurrent-bin:$PATH" DB="$DB_URL" BACKUP_ROLE=postgres bash "$ROOT/scripts/backup.sh" --mode ci --sha "$GITHUB_SHA"); }
restore_step backup backup_copy
# backup.sh conserva el diagnóstico de pg_dump en su temporal privado; el marcador
# del test confirma fuera de él que la escritura sí se ejecutó (sin esperas fijas).
test -f "$DRILL_SNAPSHOT_MARKER"
echo "F40-1: escritura concurrente confirmada; snapshot importado=$(cat "$DRILL_SNAPSHOT_MARKER")"
ARCHIVE=$(find "$WORK/good" -name 'juntia-*.tar.gpg')
restore_quiet_step unpack.decrypt "$WORK/decrypt.log" gpg --batch --pinentry-mode loopback --passphrase-fd 3 -d -o "$WORK/copy.tar" "$ARCHIVE" 3<<<"$JUNTIA_BACKUP_PASSPHRASE"
restore_step unpack.tar tar -xf "$WORK/copy.tar" -C "$WORK"
# El manifiesto dinámico debe cubrir recuento y huella de las seis tablas nuevas.
restore_mark manifest.tables
# 007 (research R14): también las seis tablas de Recurrentes. 007 · PR B (F142-5): y home_dismissals, que puede tener cero filas.
for table in budgets budget_versions savings_goals goal_ledger_entries goal_usage_allocations goal_usage_confirmations outings outing_transactions \
  home_dismissals goal_status_events recurring_rules recurring_rule_versions recurring_rule_pauses recurring_occurrences recurring_occurrence_links \
  capture_presets distributions distribution_revisions distribution_allocations distribution_provision_marks distribution_shared_figures \
  credits credit_events credit_shares net_worth_items net_worth_snapshots net_worth_item_shares net_worth_credit_links \
  goal_account_links essential_expense_declarations \
  projection_base_assumptions projection_asset_payment_marks projection_scenarios projection_adjustments; do
  grep -Eq "^table=juntia_data[.]$table[|][0-9]+[|][0-9a-f]{32}$" "$WORK/manifest.txt"
done
# 006 · F128-3: la semilla trae planes y etiquetas; el manifiesto no admite cero filas en esas dos tablas. Los dos caminos
# (A y B) verifican después recuento y huella contra este manifiesto.
# 007 · F143-6: la semilla trae programaciones (tests/support/restore-recurrences.mjs), así que las seis tablas de
# Recurrentes tampoco admiten cero filas; los dos caminos verifican después su recuento y su huella.
# 007 · PR C (T109; ADR-019 §10; F142-5): la semilla trae atajos privados y de la pareja (tests/support/restore-presets.mjs),
# así que capture_presets tampoco admite cero filas: recuento y huella iguales antes y después en los dos caminos.
# 008 · T040 (ADR-021 §7.4): la semilla trae la historia de la distribución (tests/support/restore-distribution.mjs), así
# que sus cinco tablas tampoco admiten cero filas: filas, metadatos copiados, version, seq y part, por recuento y huella.
# 009 (revisión del PR #180): la semilla trae créditos de Yo y de Nosotros (tests/support/restore-credits.mjs), así que
# sus tres tablas tampoco admiten cero filas.
# 010 (ADR-023 §9; T016): la semilla trae Patrimonio de Yo y de Nosotros (tests/support/restore-net-worth.mjs), con una foto
# que confirma otra, una anulada, la participación y un vínculo con un crédito, así que sus cuatro tablas tampoco.
# 011 (ADR-024 §6; T016): la semilla trae vínculos meta–cuenta y declaraciones del gasto esencial de Yo y de Nosotros
# (tests/support/restore-cash-flow.mjs), así que sus dos tablas tampoco.
# 012 (ADR-025; T016): la semilla trae supuestos, una marca y escenarios con ajustes (tests/support/restore-projections.mjs),
# así que sus cuatro tablas tampoco.
for table in outings outing_transactions goal_status_events recurring_rules recurring_rule_versions recurring_rule_pauses recurring_occurrences \
  recurring_occurrence_links capture_presets distributions distribution_revisions distribution_allocations distribution_provision_marks \
  distribution_shared_figures credits credit_events credit_shares net_worth_items net_worth_snapshots net_worth_item_shares net_worth_credit_links \
  goal_account_links essential_expense_declarations \
  projection_base_assumptions projection_asset_payment_marks projection_scenarios projection_adjustments; do
  grep -Eq "^table=juntia_data[.]$table[|][1-9][0-9]*[|][0-9a-f]{32}$" "$WORK/manifest.txt"
done
# Camino A: db reset destruye los datos anteriores; nunca usa la semilla.
restore_quiet_step path-a.reset "$WORK/reset.log" supabase db reset --no-seed
restore_step path-a.order node "$ROOT/scripts/order-restore-data.mjs" "$WORK/data.sql" "$WORK/ordered.sql"
restore_quiet_step path-a.role "$WORK/path-a-role.log" psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -f "$ROOT/supabase/restore/describe-role.sql"
cat "$WORK/path-a-role.log"
restore_quiet_step path-a.load "$WORK/path-a-sql.log" psql "$DB_URL" -X -v VERBOSITY=verbose -v ON_ERROR_STOP=1 -1 -f "$WORK/ordered.sql" -f "$ROOT/supabase/restore/check-invariants.sql" -c 'set constraints all immediate'
restore_step path-a.manifest env BACKUP_ROLE=postgres bash "$ROOT/scripts/backup-manifest.sh" --verify --mode ci --sha "$GITHUB_SHA" --manifest "$WORK/manifest.txt" --migrations "$ROOT/supabase/migrations" --db "$DB_URL" --data "$WORK/data.sql"
restore_quiet_step path-a.login "$WORK/login.log" node "$ROOT/tests/support/restore-user.mjs" login
# 006 · F128-3: el caso histórico sobrevive a la restauración, con los dos triggers de la etiqueta activos.
restore_mark path-a.outings
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id join juntia_data.outings o on o.id=ot.outing_id where t.status='voided' and o.status='closed'")" -ge 1
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from pg_trigger where tgrelid='juntia_data.outing_transactions'::regclass and tgenabled='O' and tgname in('outing_tags_compatible','outing_tags_closed_guard')")" = 2
# 007 · F143-6: el ancla histórica sobrevive (un aporte con goal_ack_version anterior al evento de logro y sin fila de
# pausa abierta: la pausa derivada se calcula), y ningún trigger de las seis tablas queda suspendido.
restore_mark path-a.recurrences
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from juntia_data.recurring_rules r join juntia_data.goal_status_events e on e.goal_id=r.goal_id and e.status='completed' where r.kind='goal_contribution' and r.goal_ack_version<e.goal_version and not exists(select 1 from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.ended_on is null)")" -ge 1
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from pg_trigger where not tgisinternal and tgenabled<>'O' and tgrelid in('juntia_data.goal_status_events'::regclass,'juntia_data.recurring_rules'::regclass,'juntia_data.recurring_rule_versions'::regclass,'juntia_data.recurring_rule_pauses'::regclass,'juntia_data.recurring_occurrences'::regclass,'juntia_data.recurring_occurrence_links'::regclass)")" = 0
# ADR-019 §10 (revisión del PR #167): la auditoría del atajo borrado vuelve fila por fila igual a la de antes de la copia,
# sigue coherente y sin huérfanos, y la restauración no recrea el atajo.
restore_mark path-a.deleted-preset-audit
deleted_preset_coherent
deleted_preset_audit | cmp -s - "$WORK/deleted-preset-audit.txt"
echo 'Camino A: la auditoría del atajo borrado se restaura tal cual (alta, edición y borrado) y el atajo no vuelve'
# 008 · T040 (ADR-021 §7.4): las revisiones históricas, la operación de dos revisiones y la cifra sin pareja sobreviven;
# ningún trigger de las cinco tablas quedó suspendido; la pantalla y el historial dan lo mismo que antes de copiar.
restore_mark path-a.distribution
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from juntia_data.distribution_revisions where month<juntia_private.month_bogota(clock_timestamp())")" -ge 1
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from juntia_data.distribution_revisions where part=2 and kind='standing' and op='from_this_month'")" -ge 1
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from juntia_data.distribution_shared_figures where group_id is null")" -ge 1
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from pg_trigger where not tgisinternal and tgenabled='O' and tgrelid in('juntia_data.distributions'::regclass,'juntia_data.distribution_revisions'::regclass,'juntia_data.distribution_allocations'::regclass,'juntia_data.distribution_provision_marks'::regclass,'juntia_data.distribution_shared_figures'::regclass)")" = 16
restore_step path-a.distribution.equivalence distribution_equivalence "$DB_URL" "$WORK/distribution-equivalence.path-a"
cmp -s "$WORK/distribution-equivalence.before" "$WORK/distribution-equivalence.path-a"
echo 'Camino A: distribución con su historia, triggers activos y pantalla e historial equivalentes'
echo 'Camino A: MANIFIESTO COINCIDE; usuario restaurado entra'
restore_mark snapshot.check
test "$(cat "$DRILL_SNAPSHOT_MARKER")" = true
test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from juntia_data.signup_allowlist where email='snapshot-concurrent@seed.test'")" = 0
echo 'F40-1: dump y manifiesto comparten instantánea; restauración A excluye la escritura concurrente'
# 008 · T040 (ADR-021 §7.4): la equivalencia del camino B se toma justo antes de borrar su base temporal. restore-plain.sh
# borra con ${DROPDB:-dropdb}; solo aquí, en el ensayo, ese comando es un envoltorio que primero guarda la huella de la
# base que va a borrar y después llama al dropdb real con los mismos argumentos. restore-plain.sh no cambia.
mkdir "$WORK/equivalence-bin"
export DRILL_REAL_DROPDB DRILL_EQUIVALENCE_SQL="$ROOT/supabase/restore/distribution-equivalence.sql" DRILL_EQUIVALENCE_OUT="$WORK/distribution-equivalence.path-b"
DRILL_REAL_DROPDB=$(command -v dropdb)
cat > "$WORK/equivalence-bin/dropdb" <<'SH'
#!/usr/bin/env bash
set -uo pipefail
db=${!#}
psql "$PG/$db" -X -qAt -v ON_ERROR_STOP=1 -f "$DRILL_EQUIVALENCE_SQL" > "$DRILL_EQUIVALENCE_OUT" 2> "$DRILL_EQUIVALENCE_OUT.err" \
  || echo 'EQUIVALENCIA FALLÓ' > "$DRILL_EQUIVALENCE_OUT"
exec "$DRILL_REAL_DROPDB" "$@"
SH
chmod +x "$WORK/equivalence-bin/dropdb"
restore_path_b() { (cd "$WORK/good"; DROPDB="$WORK/equivalence-bin/dropdb" bash "$ROOT/scripts/restore-plain.sh" "$ARCHIVE" --mode ci --sha "$GITHUB_SHA"); }
restore_step path-b.restore restore_path_b
restore_mark path-b.distribution.equivalence
cmp -s "$WORK/distribution-equivalence.before" "$WORK/distribution-equivalence.path-b"
echo 'Camino B: MANIFIESTO COINCIDE; base temporal borrada'
echo 'Camino B: pantalla e historial de la distribución equivalentes'
no_database() { test "$(psql "$PG/postgres" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from pg_database where datname like 'juntia_restore%'")" = 0; }
negative() {
  local name=$1; shift
  local rc=0
  restore_mark "$name"
  "$@" > "$WORK/$name.log" 2>&1 || rc=$?
  printf 'RESTORE step=%s exit=%s expected=nonzero\n' "$name" "$rc"
  if [[ $rc = 0 ]]; then echo "RESTORE unexpected-success step=$name (raw log withheld)"; return 1; fi
  node "$ROOT/scripts/restore-diagnostics.mjs" --describe "$WORK/$name.log"
  ! grep -Eq 'RESTAURACIÓN LISTA|COPIA LISTA' "$WORK/$name.log"
  echo "$name: rechazo esperado, exit=$rc, sin marca de éxito"
}
pack() {
  restore_quiet_step negative.pack "$WORK/pack.log" tar -cf "$WORK/negative.tar" -C "$WORK/altered" data.sql manifest.txt
  restore_quiet_step negative.encrypt "$WORK/encrypt.log" gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$WORK/negative.tar.gpg" "$WORK/negative.tar" 3<<<"$JUNTIA_BACKUP_PASSPHRASE"
}
restore_negative() { (cd "$WORK/altered"; bash "$ROOT/scripts/restore-plain.sh" "$WORK/negative.tar.gpg" --mode ci --sha "$GITHUB_SHA"); }
mkdir "$WORK/altered" "$WORK/broken"
cp "$ROOT"/supabase/migrations/*.sql "$WORK/broken/"
echo 'select deliberately_broken_migration();' > "$WORK/broken/20990101000000_broken.sql"
cp "$WORK/data.sql" "$WORK/manifest.txt" "$WORK/altered/"
restore_mark N1.prepare
pack
export RESTORE_TEST_MIGRATIONS="$WORK/broken"
negative N1-migration restore_negative
unset RESTORE_TEST_MIGRATIONS
no_database
sed -E '0,/^table=.*\|[0-9]+\|/s/\|[0-9]+\|/|999999|/' "$WORK/manifest.txt" > "$WORK/altered/manifest.txt"
pack; negative N2-count restore_negative; no_database
sed 's/^sha=.*/sha=0000000000000000000000000000000000000000/' "$WORK/manifest.txt" > "$WORK/altered/manifest.txt"
pack; negative N3-sha restore_negative; no_database
cp "$WORK/manifest.txt" "$WORK/altered/manifest.txt"
echo '-- altered synthetic dump' >> "$WORK/altered/data.sql"
pack; negative N4-data-hash restore_negative; no_database
cp "$WORK/data.sql" "$WORK/altered/data.sql"; pack
export RESTORE_TEST_MIGRATIONS="$WORK/broken"
negative N5-partial-restore restore_negative
unset RESTORE_TEST_MIGRATIONS
no_database
restore_mark N5.cleanup
partial_log=$(sed -n 's/^log=//p' "$WORK/N5-partial-restore.log")
test -f "$partial_log"
grep -Eq 'exit=[1-9][0-9]* base=' "$partial_log"
echo 'N5-cleanup: bases restantes=0; log con exit distinto de cero'
mkdir "$WORK/failed-backup"
(
  cd "$WORK/failed-backup"
  # F40-3: referencia real de foundation; el worktree debe existir y la
  # divergencia de las migraciones aplicadas debe rechazarla en el manifiesto.
  negative N6-backup env DB="$DB_URL" bash "$ROOT/scripts/backup.sh" --mode ci --sha cbccec832d338402bc7262973b8e0b539d6dddff
  if ! grep -F 'MANIFIESTO RECHAZADO: migraciones aplicadas no coinciden' "$WORK/N6-backup.log"; then
    echo 'F40-3: falta diagnóstico de validación del manifiesto en N6' >&2
    exit 1
  fi
  test -z "$(find . -mindepth 1 -maxdepth 1)"
  test "$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from pg_stat_activity where application_name like 'juntia_backup_snapshot_%'")" = 0
)
echo 'N6-cleanup: sin archivos publicados ni temporales; exportadoras restantes=0'
mkdir "$WORK/existing"
export BACKUP_NAME=juntia-2099-01-01T000000
printf 'existing synthetic archive' > "$WORK/existing/$BACKUP_NAME.tar.gpg"
before=$(sha256sum "$WORK/existing/$BACKUP_NAME.tar.gpg")
(
  cd "$WORK/existing"
  negative N7-existing env DB="$DB_URL" bash "$ROOT/scripts/backup.sh" --mode ci --sha "$GITHUB_SHA"
)
test "$before" = "$(sha256sum "$WORK/existing/$BACKUP_NAME.tar.gpg")"
test ! -e "$WORK/existing/$BACKUP_NAME.manifest.txt"
test -z "$(find "$WORK/existing" -name '.juntia-backup.*')"
unset BACKUP_NAME
echo 'N7-integridad: sha256 del archivo existente idéntico'
restore_drop_failure() { (cd "$WORK/good"; DROPDB=false bash "$ROOT/scripts/restore-plain.sh" "$ARCHIVE" --mode ci --sha "$GITHUB_SHA"); }
negative N8-drop restore_drop_failure
grep -q 'DROP FALLÓ' "$WORK/N8-drop.log"
restore_mark N8.cleanup
drop_log=$(sed -n 's/^log=//p' "$WORK/N8-drop.log")
test -f "$drop_log"; grep -q 'DROP FALLÓ' "$drop_log"; grep -q '^exit=1 base=' "$drop_log"
# Se comprueba el log de ESTA ejecución antes de limpiar su base, nunca una base ajena.
failed_db=$(sed -n 's/^exit=1 base=\(juntia_restore_[0-9T_]*\) creada_por_este_script=1$/\1/p' "$WORK/N8-drop.log")
test -n "$failed_db"
dropdb --force --maintenance-db="$PG/postgres" "$failed_db"
no_database
echo 'N8-cleanup: DROP FALLÓ, exit=1; job borró la base propia; bases restantes=0'
mkdir "$WORK/corrupt"
(
  cd "$WORK/corrupt"
  negative N9-decrypt env DB="$DB_URL" BACKUP_TEST_CORRUPT=1 bash "$ROOT/scripts/backup.sh" --mode ci --sha "$GITHUB_SHA"
  test -z "$(find . -mindepth 1 -maxdepth 1)"
)
echo 'N9-cleanup: sin archivos publicados ni temporales'
restore_mark N10.prepare
cp "$WORK/data.sql" "$WORK/altered/data.sql"
cp "$WORK/manifest.txt" "$WORK/altered/manifest.txt"
restore_step N10.corrupt node "$ROOT/tests/support/corrupt-restore-couple.mjs" "$WORK/altered/data.sql" "$DRILL_USER_FILE"
bad_hash=$(sha256sum "$WORK/altered/data.sql" | cut -d' ' -f1)
sed -i "s/^data_sha256=.*/data_sha256=$bad_hash/" "$WORK/altered/manifest.txt"
pack
negative N10-couple-invariant restore_negative
restore_step N10.cause node "$ROOT/scripts/restore-diagnostics.mjs" --expect-couple "$WORK/N10-couple-invariant.log"
no_database
echo 'N10: pareja inválida rechazada por invariante o trigger de membresía, con hash de datos correcto'
no_database
# N11: una copia distinta por cada regla P0-3; el hash de datos es correcto.
# El marcador comprueba que rechazó la regla/constraint, no solo el manifiesto.
restore_quiet_step N11.list "$WORK/planning-rules.txt" node "$ROOT/tests/support/corrupt-restore-planning.mjs" --list
planning_controls=0
while IFS='|' read -r rule marker; do
  restore_mark "N11-$rule.prepare"
  cp "$WORK/data.sql" "$WORK/altered/data.sql"
  cp "$WORK/manifest.txt" "$WORK/altered/manifest.txt"
  node "$ROOT/tests/support/corrupt-restore-planning.mjs" "$WORK/altered/data.sql" "$DRILL_USER_FILE" "$rule"
  bad_hash=$(sha256sum "$WORK/altered/data.sql" | cut -d' ' -f1)
  sed -i "s/^data_sha256=.*/data_sha256=$bad_hash/" "$WORK/altered/manifest.txt"
  pack
  name="N11-planning-$rule"
  negative "$name" restore_negative
  if [[ $marker = constraint ]]; then
    restore_step "$name.cause" node "$ROOT/scripts/restore-diagnostics.mjs" --expect-constraint "$WORK/$name.log"
  else
    restore_step "$name.cause" grep -Fq "RESTORE_INVARIANTS: $marker" "$WORK/$name.log"
  fi
  no_database
  planning_controls=$((planning_controls+1))
done < "$WORK/planning-rules.txt"
# N12 (008 · T040; ADR-021 §7.4; research R11): una copia distinta por cada invariante nuevo de la distribución, con el
# hash de datos correcto. El marcador comprueba que la rechazó su invariante o su restricción, no el manifiesto.
restore_quiet_step N12.list "$WORK/distribution-rules.txt" node "$ROOT/tests/support/corrupt-restore-distribution.mjs" --list
distribution_controls=0
while IFS='|' read -r rule marker; do
  restore_mark "N12-$rule.prepare"
  cp "$WORK/data.sql" "$WORK/altered/data.sql"
  cp "$WORK/manifest.txt" "$WORK/altered/manifest.txt"
  node "$ROOT/tests/support/corrupt-restore-distribution.mjs" "$WORK/altered/data.sql" "$DRILL_USER_FILE" "$rule"
  bad_hash=$(sha256sum "$WORK/altered/data.sql" | cut -d' ' -f1)
  sed -i "s/^data_sha256=.*/data_sha256=$bad_hash/" "$WORK/altered/manifest.txt"
  pack
  name="N12-distribution-$rule"
  negative "$name" restore_negative
  if [[ $marker = constraint ]]; then
    restore_step "$name.cause" node "$ROOT/scripts/restore-diagnostics.mjs" --expect-constraint "$WORK/$name.log"
  else
    restore_step "$name.cause" grep -Fq "RESTORE_INVARIANTS: $marker" "$WORK/$name.log"
  fi
  no_database
  distribution_controls=$((distribution_controls+1))
done < "$WORK/distribution-rules.txt"
test "$distribution_controls" -ge 6
echo "ENSAYO LISTO: A y B, diez controles previos, $planning_controls controles P0-3 y $distribution_controls controles N12 de la distribución rechazados"
