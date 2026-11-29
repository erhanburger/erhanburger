#!/usr/bin/env bash
# Publishes the Claude branch's site to a public Cloudflare Pages preview.
# Needs CLOUDFLARE_API_TOKEN (Cloudflare Pages: Edit) and CLOUDFLARE_ACCOUNT_ID
# in the environment. Never touches main, burger-builder, Netlify or the live site.
# Usage: scripts/deploy-cloudflare-preview.sh [output-dir]
set -euo pipefail
: "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN}"
: "${CLOUDFLARE_ACCOUNT_ID:?Set CLOUDFLARE_ACCOUNT_ID}"
PROJECT=erhanburger-claude-preview
OUT="${1:-/tmp/erhanburger-cloudflare-preview}"
cd "$(dirname "$0")/.."
python3 scripts/build-preview.py "$OUT"
# The bundle's home page is index.html; keep crawlers off the preview.
printf 'User-agent: *\nDisallow: /\n' > "$OUT/robots.txt"
npx --yes wrangler@3 pages project list | grep -q "$PROJECT" ||
  npx --yes wrangler@3 pages project create "$PROJECT" --production-branch preview
npx --yes wrangler@3 pages deploy "$OUT" --project-name "$PROJECT" --branch preview \
  --commit-hash "$(git rev-parse HEAD)" --commit-message "Claude branch preview" --commit-dirty=true
echo "Public preview: https://$PROJECT.pages.dev"
