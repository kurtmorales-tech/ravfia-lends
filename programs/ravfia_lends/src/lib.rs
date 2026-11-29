use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer};

declare_id!("G3u4PN8bQbSXahBSwgtSgw5vgibJMsCF5mXTuAKURduA");

pub const LOAN_SEED: &[u8] = b"loan";
const BASIS_POINTS: u16 = 10_000;

#[program]
pub mod ravfia_lends {
    use super::*;

    pub fn disburse(
        ctx: Context<Disburse>,
        loan_id: u64,
        principal: u64,
        fee_bps: u16,
    ) -> Result<()> {
        let amount_owed = initial_amount_owed(principal, fee_bps)?;
        let accounts = ctx.accounts;
        system_program::transfer(
            CpiContext::new(
                accounts.system_program.key(),
                Transfer {
                    from: accounts.lender.to_account_info(),
                    to: accounts.borrower.to_account_info(),
                },
            ),
            principal,
        )?;

        accounts.loan.set_inner(Loan {
            lender: accounts.lender.key(),
            borrower: accounts.borrower.key(),
            loan_id,
            principal,
            fee_bps,
            amount_owed,
            bump: ctx.bumps.loan,
        });
        Ok(())
    }

    pub fn repay(ctx: Context<Repay>, amount: u64, expected_amount_owed: u64) -> Result<()> {
        let accounts = ctx.accounts;
        let remaining =
            remaining_after_payment(accounts.loan.amount_owed, amount, expected_amount_owed)?;
        system_program::transfer(
            CpiContext::new(
                accounts.system_program.key(),
                Transfer {
                    from: accounts.borrower.to_account_info(),
                    to: accounts.lender.to_account_info(),
                },
            ),
            amount,
        )?;
        accounts.loan.amount_owed = remaining;
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(loan_id: u64)]
pub struct Disburse<'info> {
    #[account(mut, owner = system_program::ID)]
    pub lender: Signer<'info>,
    #[account(
        mut,
        owner = system_program::ID,
        constraint = borrower.key() != lender.key() @ LendingError::SameWallet,
        constraint = borrower.data_is_empty() @ LendingError::BorrowerMustBeWallet,
    )]
    pub borrower: Signer<'info>,
    #[account(
        init,
        payer = lender,
        space = 8 + Loan::INIT_SPACE,
        seeds = [LOAN_SEED, lender.key().as_ref(), borrower.key().as_ref(), &loan_id.to_le_bytes()],
        bump,
    )]
    pub loan: Account<'info, Loan>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Repay<'info> {
    #[account(mut)]
    pub borrower: Signer<'info>,
    #[account(mut)]
    pub lender: SystemAccount<'info>,
    #[account(
        mut,
        has_one = borrower,
        has_one = lender,
        seeds = [LOAN_SEED, lender.key().as_ref(), borrower.key().as_ref(), &loan.loan_id.to_le_bytes()],
        bump = loan.bump,
    )]
    pub loan: Account<'info, Loan>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct Loan {
    pub lender: Pubkey,
    pub borrower: Pubkey,
    pub loan_id: u64,
    pub principal: u64,
    pub fee_bps: u16,
    pub amount_owed: u64,
    pub bump: u8,
}

fn initial_amount_owed(principal: u64, fee_bps: u16) -> Result<u64> {
    require_gt!(principal, 0, LendingError::ZeroAmount);
    require_gte!(BASIS_POINTS, fee_bps, LendingError::FeeTooHigh);
    let fee = u128::from(principal) * u128::from(fee_bps) / u128::from(BASIS_POINTS);
    u64::try_from(u128::from(principal) + fee).map_err(|_| error!(LendingError::AmountOverflow))
}

fn remaining_after_payment(owed: u64, amount: u64, expected_owed: u64) -> Result<u64> {
    require_gt!(owed, 0, LendingError::AlreadyRepaid);
    require_eq!(owed, expected_owed, LendingError::StaleAmountOwed);
    require_gt!(amount, 0, LendingError::ZeroAmount);
    owed.checked_sub(amount)
        .ok_or_else(|| error!(LendingError::Overpayment))
}

#[error_code]
pub enum LendingError {
    #[msg("The amount must be greater than zero.")]
    ZeroAmount,
    #[msg("The fixed fee cannot exceed 10,000 basis points.")]
    FeeTooHigh,
    #[msg("The total amount owed exceeds the supported range.")]
    AmountOverflow,
    #[msg("The lender and borrower must be different wallets.")]
    SameWallet,
    #[msg("The borrower must be a system wallet with no account data.")]
    BorrowerMustBeWallet,
    #[msg("The loan has already been repaid.")]
    AlreadyRepaid,
    #[msg("The amount owed changed. Read the loan before submitting a new payment.")]
    StaleAmountOwed,
    #[msg("The payment exceeds the amount owed.")]
    Overpayment,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fee_is_fixed_and_rounds_down_to_whole_lamports() {
        assert_eq!(initial_amount_owed(101, 1_000).unwrap(), 111);
        assert_eq!(initial_amount_owed(u64::MAX, 0).unwrap(), u64::MAX);
        assert!(initial_amount_owed(u64::MAX, 1).is_err());
        assert!(initial_amount_owed(1, 10_001).is_err());
        assert!(initial_amount_owed(0, 0).is_err());
    }

    #[test]
    fn payments_must_match_the_current_outstanding_balance() {
        assert_eq!(remaining_after_payment(110, 40, 110).unwrap(), 70);
        assert_eq!(remaining_after_payment(70, 70, 70).unwrap(), 0);
        assert!(remaining_after_payment(70, 40, 110).is_err());
        assert!(remaining_after_payment(70, 71, 70).is_err());
        assert!(remaining_after_payment(70, 0, 70).is_err());
        assert!(remaining_after_payment(0, 1, 0).is_err());
    }
}
