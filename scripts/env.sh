# Source this file (". scripts/env.sh") to put the checkout's own Node and pnpm first on PATH,
# and to keep Playwright's browsers inside the checkout.
_kf_root=$(cd "$(dirname "${BASH_SOURCE:-$0}")/.." 2>/dev/null && pwd)
[ -d "$_kf_root/.runtime/bin" ] || _kf_root=$(pwd)
export PATH="$_kf_root/.runtime/bin:$PATH"
# Playwright's browsers live in the checkout too, never in a shared cache.
export PLAYWRIGHT_BROWSERS_PATH="$_kf_root/.runtime/ms-playwright"
unset _kf_root
