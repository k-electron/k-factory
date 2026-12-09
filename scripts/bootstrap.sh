#!/bin/sh
# Installs this checkout's own toolchain into .runtime/: the Node in .node-version and the
# pnpm in package.json's packageManager. Nothing is installed globally, and deleting
# .runtime/ removes it all (PRINCIPLES.md, principle 10).
#
#   scripts/bootstrap.sh          # once, and after .node-version or packageManager changes
#   . scripts/env.sh              # puts .runtime/bin first on PATH in this shell
set -eu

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
  trap 'rm -rf "$tmp"' EXIT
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

echo "bootstrap: Node $("$runtime/bin/node" --version), pnpm $("$runtime/bin/pnpm" --version) in .runtime/"
echo "bootstrap: run '. scripts/env.sh' to use them in this shell"
