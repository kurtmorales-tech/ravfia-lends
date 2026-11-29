use anchor_lang::{
    prelude::Pubkey, system_program, AccountDeserialize, InstructionData, ToAccountMetas,
};
use litesvm::{types::TransactionResult, LiteSVM};
use ravfia_lends::{accounts, instruction, LendingError, Loan, ID, LOAN_SEED};
use solana_instruction::{error::InstructionError, Instruction};
use solana_keypair::Keypair;
use solana_signer::Signer;
use solana_transaction::Transaction;
use solana_transaction_error::TransactionError;
use std::path::Path;

const FUNDING: u64 = 100_000_000;
const PRINCIPAL: u64 = 10_000_000;
const FEE_BPS: u16 = 500;
const INITIAL_OWED: u64 = 10_500_000;

struct Fixture {
    svm: LiteSVM,
    payer: Keypair,
    lender: Keypair,
    borrower: Keypair,
    other: Keypair,
    loan: Pubkey,
}

impl Fixture {
    fn new() -> Self {
        let mut svm = LiteSVM::new();
        let program =
            Path::new(env!("CARGO_MANIFEST_DIR")).join("../../target/deploy/ravfia_lends.so");
        svm.add_program_from_file(ID, program)
            .expect("build the SBF artifact with anchor build first");
        let payer = Keypair::new();
        let lender = Keypair::new();
        let borrower = Keypair::new();
        let other = Keypair::new();
        for wallet in [&payer, &lender, &borrower, &other] {
            svm.airdrop(&wallet.pubkey(), FUNDING).unwrap();
        }
        let loan = Pubkey::find_program_address(
            &[
                LOAN_SEED,
                lender.pubkey().as_ref(),
                borrower.pubkey().as_ref(),
                &1u64.to_le_bytes(),
            ],
            &ID,
        )
        .0;
        Self {
            svm,
            payer,
            lender,
            borrower,
            other,
            loan,
        }
    }

    fn disbursement(&self, principal: u64) -> Instruction {
        Instruction {
            program_id: ID,
            accounts: accounts::Disburse {
                lender: self.lender.pubkey(),
                borrower: self.borrower.pubkey(),
                loan: self.loan,
                system_program: system_program::ID,
            }
            .to_account_metas(None),
            data: instruction::Disburse {
                loan_id: 1,
                principal,
                fee_bps: FEE_BPS,
            }
            .data(),
        }
    }

    fn repayment(
        &self,
        borrower: Pubkey,
        lender: Pubkey,
        amount: u64,
        expected_amount_owed: u64,
    ) -> Instruction {
        Instruction {
            program_id: ID,
            accounts: accounts::Repay {
                borrower,
                lender,
                loan: self.loan,
                system_program: system_program::ID,
            }
            .to_account_metas(None),
            data: instruction::Repay {
                amount,
                expected_amount_owed,
            }
            .data(),
        }
    }

    fn disburse(&mut self, principal: u64) -> TransactionResult {
        let ix = self.disbursement(principal);
        send(
            &mut self.svm,
            &self.payer,
            &[&self.lender, &self.borrower],
            ix,
        )
    }

    fn repay(&mut self, amount: u64, expected_amount_owed: u64) -> TransactionResult {
        let ix = self.repayment(
            self.borrower.pubkey(),
            self.lender.pubkey(),
            amount,
            expected_amount_owed,
        );
        send(&mut self.svm, &self.payer, &[&self.borrower], ix)
    }

    fn state(&self) -> Loan {
        let account = self.svm.get_account(&self.loan).unwrap();
        assert_eq!(account.owner, ID);
        Loan::try_deserialize(&mut account.data.as_slice()).unwrap()
    }

    fn balance(&self, wallet: &Keypair) -> u64 {
        self.svm.get_balance(&wallet.pubkey()).unwrap()
    }
}

fn send(
    svm: &mut LiteSVM,
    payer: &Keypair,
    signers: &[&Keypair],
    ix: Instruction,
) -> TransactionResult {
    svm.expire_blockhash();
    let signers: Vec<_> = std::iter::once(payer)
        .chain(signers.iter().copied())
        .collect();
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[ix],
        Some(&payer.pubkey()),
        &signers,
        svm.latest_blockhash(),
    ))
}

fn assert_lending_error(result: TransactionResult, error: LendingError) {
    let error: anchor_lang::error::Error = error.into();
    let anchor_lang::error::Error::AnchorError(error) = error else {
        panic!("expected an Anchor program error");
    };
    assert_eq!(
        result.unwrap_err().err,
        TransactionError::InstructionError(0, InstructionError::Custom(error.error_code_number)),
    );
}

#[test]
fn disbursement_and_repayments_move_lamports_and_update_debt() {
    let mut fixture = Fixture::new();
    fixture.disburse(PRINCIPAL).unwrap();

    let loan = fixture.state();
    assert_eq!(loan.lender, fixture.lender.pubkey());
    assert_eq!(loan.borrower, fixture.borrower.pubkey());
    assert_eq!(loan.loan_id, 1);
    assert_eq!(loan.principal, PRINCIPAL);
    assert_eq!(loan.fee_bps, FEE_BPS);
    assert_eq!(loan.amount_owed, INITIAL_OWED);
    assert_eq!(fixture.balance(&fixture.borrower), FUNDING + PRINCIPAL);
    let rent = fixture.svm.get_balance(&fixture.loan).unwrap();
    assert_eq!(fixture.balance(&fixture.lender), FUNDING - PRINCIPAL - rent);

    let partial = 4_000_000;
    fixture.repay(partial, INITIAL_OWED).unwrap();
    assert_eq!(fixture.state().amount_owed, INITIAL_OWED - partial);
    assert_eq!(
        fixture.balance(&fixture.borrower),
        FUNDING + PRINCIPAL - partial
    );
    assert_eq!(
        fixture.balance(&fixture.lender),
        FUNDING - PRINCIPAL - rent + partial
    );

    fixture
        .repay(INITIAL_OWED - partial, INITIAL_OWED - partial)
        .unwrap();
    assert_eq!(fixture.state().amount_owed, 0);
    assert_eq!(
        fixture.balance(&fixture.borrower),
        FUNDING + PRINCIPAL - INITIAL_OWED
    );
    assert_eq!(
        fixture.balance(&fixture.lender),
        FUNDING - PRINCIPAL - rent + INITIAL_OWED
    );
    assert_lending_error(fixture.repay(1, 0), LendingError::AlreadyRepaid);
    assert!(fixture.disburse(PRINCIPAL).is_err());
    assert_eq!(fixture.state().amount_owed, 0);
}

#[test]
fn failed_transfers_and_missing_consent_leave_no_loan() {
    let mut fixture = Fixture::new();
    let mut unsigned = fixture.disbursement(PRINCIPAL);
    unsigned.accounts[1].is_signer = false;
    assert!(send(
        &mut fixture.svm,
        &fixture.payer,
        &[&fixture.lender],
        unsigned
    )
    .is_err());
    assert!(fixture.disburse(FUNDING * 2).is_err());
    assert!(fixture.svm.get_account(&fixture.loan).is_none());
    assert_eq!(fixture.balance(&fixture.lender), FUNDING);
    assert_eq!(fixture.balance(&fixture.borrower), FUNDING);
}

#[test]
fn retries_and_wrong_wallets_cannot_change_the_balance() {
    let mut fixture = Fixture::new();
    fixture.disburse(PRINCIPAL).unwrap();
    fixture.repay(1_000_000, INITIAL_OWED).unwrap();
    let owed = INITIAL_OWED - 1_000_000;
    let borrower_before = fixture.balance(&fixture.borrower);
    let lender_before = fixture.balance(&fixture.lender);

    assert_lending_error(
        fixture.repay(1_000_000, INITIAL_OWED),
        LendingError::StaleAmountOwed,
    );
    assert_lending_error(fixture.repay(owed + 1, owed), LendingError::Overpayment);
    assert_lending_error(fixture.repay(0, owed), LendingError::ZeroAmount);
    let wrong_borrower =
        fixture.repayment(fixture.other.pubkey(), fixture.lender.pubkey(), 1, owed);
    assert!(send(
        &mut fixture.svm,
        &fixture.payer,
        &[&fixture.other],
        wrong_borrower
    )
    .is_err());
    let wrong_lender =
        fixture.repayment(fixture.borrower.pubkey(), fixture.other.pubkey(), 1, owed);
    assert!(send(
        &mut fixture.svm,
        &fixture.payer,
        &[&fixture.borrower],
        wrong_lender
    )
    .is_err());

    assert_eq!(fixture.state().amount_owed, owed);
    assert_eq!(fixture.balance(&fixture.borrower), borrower_before);
    assert_eq!(fixture.balance(&fixture.lender), lender_before);
    assert_eq!(fixture.balance(&fixture.other), FUNDING);
}
