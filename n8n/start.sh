#!/bin/sh
# Loads the keys and workflows into n8n, then starts it. Loading is skipped when
# nothing changed, so a sleeping server wakes faster.
set -eu
umask 077
ALR_DIR="${ALR_DIR:-/opt/alr}"
HOME_DIR="${N8N_USER_FOLDER:-/home/node}/.n8n"
mkdir -p "$HOME_DIR"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

node "$ALR_DIR/credentials.mjs" "$TMP/credentials.json"
NOW="$(cat "$TMP/credentials.json" "$ALR_DIR"/workflows/*.json | sha256sum | cut -d' ' -f1)"
if [ "$(cat "$HOME_DIR/.alr-loaded" 2>/dev/null || true)" != "$NOW" ]; then
  n8n import:credentials --input="$TMP/credentials.json"
  n8n import:workflow --separate --input="$ALR_DIR/workflows"
  n8n publish:workflow --id=alrOutboxRouter1
  if [ -n "${HUBSPOT_TOKEN:-}" ]; then
    # Creates the custom contact fields. A failure must not stop n8n from starting.
    n8n execute --id=alrHubspotSetup1 > "$TMP/setup.log" 2>&1 && echo "HubSpot fields: ready" \
      || { echo "HubSpot fields: FAILED"; grep -iE "refused|error" "$TMP/setup.log" | head -5; }
  fi
  printf '%s' "$NOW" > "$HOME_DIR/.alr-loaded"
fi
rm -rf "$TMP"
trap - EXIT
exec n8n start
