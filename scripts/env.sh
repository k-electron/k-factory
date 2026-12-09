# Source this file (". scripts/env.sh") to put the checkout's own Node and pnpm first on PATH.
_kf_root=$(cd "$(dirname "${BASH_SOURCE:-$0}")/.." 2>/dev/null && pwd)
[ -d "$_kf_root/.runtime/bin" ] || _kf_root=$(pwd)
export PATH="$_kf_root/.runtime/bin:$PATH"
unset _kf_root
