#!/usr/bin/env bash
# Backup não destrutivo dos PDFs e fotos, independente do backup PostgreSQL.
# Copie o .tar.gz gerado para um armazenamento EXTERNO à VPS; backup no mesmo disco não basta.
set -euo pipefail
umask 077
storage="${MECEASY_STORAGE_DIR:-/home/meceasy/storage}"
destino="${MECEASY_BACKUP_DIR:-/home/meceasy/backups}"
if [[ ! -d "$storage" ]]; then
  echo "Armazenamento não encontrado: $storage" >&2
  exit 1
fi
mkdir -p "$destino"
nome="meceasy-storage-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
tmp="$destino/$nome.tmp"
trap 'rm -f "$tmp"' EXIT
tar -C "$(dirname "$storage")" -czf "$tmp" "$(basename "$storage")"
mv "$tmp" "$destino/$nome"
trap - EXIT
printf 'Backup de arquivos concluído: %s\n' "$destino/$nome"
