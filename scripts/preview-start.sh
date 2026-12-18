#!/usr/bin/env bash
# Start the NON-production preview Worker (d100-gifts-preview) locally in workerd: local D1/KV/Browser Rendering.
# Secrets come from an env file OUTSIDE the repo (default ~/.preview.env: OPENROUTER_API_KEY=...). Never commit it.
cd "$(dirname "$0")/.." && node scripts/build.mjs >/dev/null && \
exec npx wrangler dev -c wrangler.preview.jsonc --local --port "${PORT:-8799}" --env-file .dev.vars --env-file "${PREVIEW_ENV:-$HOME/.preview.env}"
