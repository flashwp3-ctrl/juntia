#!/usr/bin/env bash
# Se importa desde backup.sh, backup-manifest.sh y restore-plain.sh: lo mismo en Linux, en CI y en Git Bash de Windows.
# PG_BIN (opcional): la carpeta bin de PostgreSQL 17 cuando psql, pg_dump, createdb y dropdb no están en PATH (en Windows,
# el instalador de EDB los deja en «C:/Program Files/PostgreSQL/17/bin»). Se acepta con barras de Windows o de Git Bash.
pg_tools_init() {
  local tool
  if [[ -n ${PG_BIN:-} ]]; then
    if command -v cygpath > /dev/null 2>&1; then PG_BIN=$(cygpath -u "$PG_BIN"); fi
    if [[ ! -d $PG_BIN ]]; then echo "PG_BIN no es una carpeta: $PG_BIN" >&2; return 1; fi
    PATH="$PG_BIN:$PATH"
  fi
  for tool in "$@"; do
    if ! command -v "$tool" > /dev/null 2>&1; then
      echo "FALTA $tool: instala el cliente de PostgreSQL 17 o exporta PG_BIN con su carpeta bin" >&2
      return 1
    fi
  done
}
# BACKUP_ROLE (opcional): rol que asumen las sesiones de lectura de la copia (SET ROLE). Sirve con el login temporal del CLI
# de Supabase, que entra con un rol propio y lee las tablas como postgres. Vacío: el rol del login, como siempre.
pg_backup_role_check() {
  if [[ -n ${BACKUP_ROLE:-} && ! $BACKUP_ROLE =~ ^[a-z_][a-z0-9_]*$ ]]; then
    echo "BACKUP_ROLE no válido (solo minúsculas, dígitos y _): $BACKUP_ROLE" >&2
    return 1
  fi
}
