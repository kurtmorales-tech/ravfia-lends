<div align="center">
  <img src="https://www.rust-lang.org/logos/rust-logo-64x64.png" width="48" height="48" alt="Rust logo">
  <h1>Ravfia Lends project brief</h1>
  <p>Scope and validation for the Solana loan program.</p>
  <a href="./Anchor.toml"><img alt="Anchor 1.2.2" src="https://img.shields.io/badge/Anchor-1.2.2-blue"></a>
  <a href="./README.md"><img alt="Network: localnet" src="https://img.shields.io/badge/network-localnet-lightgrey"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green"></a>
</div>

- Work in the Rust program under `programs/ravfia_lends` and the LiteSVM suite under `tests/svm`. The Card frontend has its own branch.
- Preserve existing work. Use a review branch for program changes and run the Anchor build, Rust tests, and LiteSVM suite from the [README](./README.md).
- Confirm cluster, program address, deployment authority, and test wallets before a live exercise. Ask before production deployment, real spending, or expanding access.
- The local customer site and docs live in `apps/customer`. The separate API and operations workspace live in `apps/api`. Follow the [customer application runbook](./apps/README.md) when changing those services.
