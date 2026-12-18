# Retro: install stops early when HTTPS certificates are off (ticket 822)

## What happened

Install needs `tailscale serve`, and `tailscale serve` needs HTTPS certificates turned on for
the tailnet. Setup lists that as a prerequisite, but install checked it only by trying, after
about four minutes of building and testing. On the Owner's first install, a tailnet with
certificates off would have failed late, or left `tailscale serve` waiting on an enable link.

## Change

`parseTailscaleStatus` now reads `CertDomains` from `tailscale status --json`, the names the
control plane will get certificates for, and install's read-only preflight stops when this
machine's name isn't among them. It runs in the dry run too, so the dry run catches it.

## Notes

- The field comes from Tailscale's `ipnstate.Status` (documented on pkg.go.dev); it was not
  tried on a real tailnet with certificates off. If a Tailscale version leaves it out while
  certificates are on, install would stop with this message wrongly; the message says where to
  look, and `k-factory status` doesn't use the check.
- Not done: checking the Serve feature itself, which has no field in `status --json`.
