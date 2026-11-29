<div align="center">
  <img src="https://www.rust-lang.org/logos/rust-logo-64x64.png" width="48" height="48" alt="Rust logo">
  <h1>Ravfia Lends</h1>
  <p>A Solana program for bilateral SOL loans and on-chain repayment tracking.</p>
  <a href="./programs/ravfia_lends/Cargo.toml"><img alt="Language: Rust" src="https://img.shields.io/badge/language-Rust-orange"></a>
  <a href="./Anchor.toml"><img alt="Anchor 1.2.2" src="https://img.shields.io/badge/Anchor-1.2.2-blue"></a>
  <a href="./Anchor.toml"><img alt="Network: localnet" src="https://img.shields.io/badge/network-localnet-lightgrey"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green"></a>
</div>

## Loan lifecycle

1. The lender and borrower both sign `disburse(loan_id, principal, fee_bps)`. The lender pays to create the loan account and transfers the principal directly to the borrower.
2. Read the `Loan` account to get the current `amount_owed`. Initially it is the principal plus the fixed fee, rounded down to the nearest lamport. For example, 10,000,000 lamports at 500 basis points yields 10,500,000 lamports owed.
3. The borrower signs `repay(amount, expected_amount_owed)` using the balance just read. The program pays the recorded lender and reduces the debt in the same transaction. If the balance changed first, read it again before choosing whether to resubmit. A zero balance is paid in full.

Borrower and lender are separate system wallets. This prototype is unsecured and uses native SOL. The fee is set once at disbursement, capped at 10,000 basis points, and does not accrue over time. The lender funds the loan account's rent-exempt reserve, which stays with the loan record after payoff so the same loan ID cannot be used again for that pair of wallets.

<details>
<summary><b>Loan address and amount calculation</b></summary>

The loan PDA seeds are `b"loan"`, the lender's public-key bytes, the borrower's public-key bytes, and the loan ID as eight little-endian bytes. The loan account stores both wallet addresses, the ID, principal, fee in basis points, current amount owed, and PDA bump.

```text
initial_amount_owed = principal + floor(principal × fee_bps ÷ 10,000)
next_amount_owed    = current_amount_owed − accepted_payment
```

</details>

## Build and test

Install Anchor CLI 1.2.2, the Solana CLI with `cargo-build-sbf`, and Rust. The first build can download Rust crates and SBF platform tools. Local checks build the ELF and IDL and run without a funded wallet or RPC endpoint.

```sh
NO_DNA=1 anchor build --arch v2 --ignore-keys
cargo test --workspace --locked
cargo test --locked --manifest-path tests/svm/Cargo.toml
```

Anchor writes the program and IDL to `target/deploy/ravfia_lends.so` and `target/idl/ravfia_lends.json`. The LiteSVM suite loads that exact program binary and checks wallet transfers, debt updates, and failures using in-memory test balances. The configured program address is for local review. An on-chain deployment needs a separately approved program address and matching deployment authority.

## Go deeper

| Topic | Reference |
| --- | --- |
| Instructions and account constraints | [Rust program](./programs/ravfia_lends/src/lib.rs) |
| Lifecycle and failure cases | [LiteSVM tests](./tests/svm/tests/lifecycle.rs) |
| Project workflow | [Agent brief](./AGENT.md) and [skill map](./SKILLS.md) |

## Customer application

The review includes a public landing page, guides, and a separate customer workspace and API. [Run and verify the customer application](./apps/README.md).
