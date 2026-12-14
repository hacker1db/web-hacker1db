#!/usr/bin/env bash
# Smoke test a deployed site: key routes return 200 and security headers are set.
set -euo pipefail
base="${1:?usage: smoke.sh <base-url>}"
fail=0
# Protected previews: set SMOKE_DEPLOYMENT to fetch through `vercel curl`.
# Auth comes from the VERCEL_TOKEN env var; never pass --token (CLI 65 forwards it to curl).
fetch() { # path curl-args...
  local path=$1; shift
  if [[ -n "${SMOKE_DEPLOYMENT:-}" ]]; then
    vercel curl "$path" --deployment "$SMOKE_DEPLOYMENT" -- "$@"
  else
    curl "$@" "$base$path"
  fi
}
check() { # path expected-content-type-substring
  local code type
  read -r code type < <(fetch "$1" -sS -o /dev/null -w '%{http_code} %{content_type}\n' | tail -1)
  if [[ "$code" != 200 || "$type" != *"$2"* ]]; then
    echo "FAIL $1 -> $code $type"; fail=1
  else
    echo "ok   $1 -> $code $type"
  fi
}
check / text/html
check /posts/ text/html
check /robots.txt text/plain
check /sitemap.xml xml
headers=$(fetch / -sSI)
for h in 'content-security-policy:.*frame-ancestors' 'x-frame-options: *DENY' 'x-content-type-options: *nosniff'; do
  if grep -qiE "^$h" <<<"$headers"; then echo "ok   header $h"; else echo "FAIL header $h"; fail=1; fi
done
exit $fail
