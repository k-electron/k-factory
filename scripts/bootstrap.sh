#!/bin/sh
# Installs this checkout's own toolchain into .runtime/: the Node in .node-version, the
# pnpm in package.json's packageManager, and the OSV-Scanner pinned in
# scripts/osv-scanner.sha256 (for `pnpm ci:local`). Nothing is installed globally, and deleting
# .runtime/ removes it all (PRINCIPLES.md, principle 10).
#
#   scripts/bootstrap.sh          # once, and after .node-version, packageManager or
#                                 # scripts/osv-scanner.sha256 changes
#   scripts/bootstrap.sh --no-osv-scanner
#                                 # Node and pnpm only: what CI's jobs use, as none of them runs
#                                 # the scanner (its own workflow scans with Google's action), so
#                                 # a refused download of it fails none of them (ticket 496)
#   . scripts/env.sh              # puts .runtime/bin first on PATH in this shell
set -eu

osv=yes
for arg in "$@"; do
  case "$arg" in
    --no-osv-scanner) osv=no ;;
    *) echo "bootstrap: unknown argument $arg (the one option is --no-osv-scanner)" >&2; exit 2 ;;
  esac
done

root=$(cd "$(dirname "$0")/.." && pwd)
runtime="$root/.runtime"
version=$(tr -d ' \n' < "$root/.node-version")
pnpm_spec=$(sed -n 's/.*"packageManager": *"\(pnpm@[^"]*\)".*/\1/p' "$root/package.json")

case "$(uname -s)" in
  Darwin) os=darwin ;;
  Linux) os=linux ;;
  *) echo "bootstrap: unsupported OS $(uname -s)" >&2; exit 1 ;;
esac
case "$(uname -m)" in
  arm64 | aarch64) arch=arm64 ;;
  x86_64) arch=x64 ;;
  *) echo "bootstrap: unsupported CPU $(uname -m)" >&2; exit 1 ;;
esac

name="node-v$version-$os-$arch"
mkdir -p "$runtime/bin"

if [ ! -x "$runtime/$name/bin/node" ]; then
  echo "bootstrap: downloading Node $version ($os-$arch)"
  tmp=$(mktemp -d)
  trap 'rm -rf "${tmp:-}" "${osv_tmp:-}"' EXIT
  base="https://nodejs.org/dist/v$version"
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  curl -fsSL "$base/$name.tar.gz" -o "$tmp/$name.tar.gz"
  expected=$(grep " $name.tar.gz\$" "$tmp/SHASUMS256.txt" | cut -d' ' -f1)
  if command -v sha256sum >/dev/null 2>&1; then
    actual=$(sha256sum "$tmp/$name.tar.gz" | cut -d' ' -f1)
  else
    actual=$(shasum -a 256 "$tmp/$name.tar.gz" | cut -d' ' -f1)
  fi
  if [ -z "$expected" ] || [ "$expected" != "$actual" ]; then
    echo "bootstrap: checksum mismatch for $name.tar.gz" >&2
    exit 1
  fi
  tar -xzf "$tmp/$name.tar.gz" -C "$runtime"
fi
ln -sf "../$name/bin/node" "$runtime/bin/node"
ln -sf "../$name/bin/npm" "$runtime/bin/npm"
ln -sf "../$name/bin/npx" "$runtime/bin/npx"

if [ ! -x "$runtime/pnpm/node_modules/.bin/pnpm" ] || \
   [ "$("$runtime/pnpm/node_modules/.bin/pnpm" --version 2>/dev/null)" != "${pnpm_spec#pnpm@}" ]; then
  echo "bootstrap: installing $pnpm_spec"
  PATH="$runtime/bin:$PATH" "$runtime/bin/npm" install --silent --no-fund --no-audit \
    --prefix "$runtime/pnpm" "$pnpm_spec"
fi
ln -sf "../pnpm/node_modules/.bin/pnpm" "$runtime/bin/pnpm"

if [ "$osv" = no ]; then
  echo "bootstrap: Node $("$runtime/bin/node" --version), pnpm $("$runtime/bin/pnpm" --version) in .runtime/ (no OSV-Scanner)"
  exit 0
fi

# OSV-Scanner: a single binary from its GitHub release, kept only when its SHA-256 matches the
# pin in scripts/osv-scanner.sha256 (`pnpm ci:local` checks it again before each scan).
sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}
pins="$root/scripts/osv-scanner.sha256"
osv_version=$(sed -n 's/^# version \([^ ]*\)$/\1/p' "$pins")
case "$arch" in
  x64) osv_asset="osv-scanner_${os}_amd64" ;;
  *) osv_asset="osv-scanner_${os}_$arch" ;;
esac
osv_sha=$(grep "  $osv_asset\$" "$pins" | cut -d' ' -f1)
osv_dir="$runtime/osv-scanner-v$osv_version"
if [ -z "$osv_version" ] || [ -z "$osv_sha" ]; then
  echo "bootstrap: no pinned OSV-Scanner for $os-$arch in scripts/osv-scanner.sha256" >&2
  exit 1
fi
if [ ! -x "$osv_dir/osv-scanner" ] || [ "$(sha256_of "$osv_dir/osv-scanner")" != "$osv_sha" ]; then
  echo "bootstrap: downloading OSV-Scanner $osv_version ($os-$arch)"
  osv_tmp=$(mktemp -d)
  trap 'rm -rf "${tmp:-}" "${osv_tmp:-}"' EXIT
  curl -fsSL "https://github.com/google/osv-scanner/releases/download/v$osv_version/$osv_asset" \
    -o "$osv_tmp/osv-scanner"
  if [ "$(sha256_of "$osv_tmp/osv-scanner")" != "$osv_sha" ]; then
    echo "bootstrap: checksum mismatch for $osv_asset" >&2
    exit 1
  fi
  mkdir -p "$osv_dir"
  chmod +x "$osv_tmp/osv-scanner"
  mv "$osv_tmp/osv-scanner" "$osv_dir/osv-scanner"
fi

echo "bootstrap: Node $("$runtime/bin/node" --version), pnpm $("$runtime/bin/pnpm" --version), OSV-Scanner $osv_version in .runtime/"
echo "bootstrap: run '. scripts/env.sh' to use them in this shell"
