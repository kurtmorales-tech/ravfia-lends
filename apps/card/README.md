# Ravfia Card customer frontend starter

Open [Ravfia-Card-preview.html](Ravfia-Card-preview.html) locally in a browser. No install or service is required.

1. Save the provided example card and example bank account.
2. Add $100 from the example bank and check out for the $24 sample invoice.
3. Check that the available test balance is $76 and the activity log matches.
4. Use Reset test state or reload the page to start over.

This is an offline interface template, not a bank, card issuer, payment integration or Solana client. All values and payment methods are fixtures. There are no API calls, credentials or real payments. It does not store card numbers, bank details, or test state outside the current page.

Run the interaction smoke test with Node.js: `node smoke.mjs`. The test covers the state transitions and input gates using a minimal DOM fixture. It does not substitute for browser or payment-provider integration testing.

For a connected implementation, first verify the enabled features in the intended Solana Devnet project using the [rendered Solana developer docs](https://platform.solana.com/docs). Keep custody credentials server-side and only show a posted balance or receipt after confirmed settlement. Keep bank/card linking disabled until a verified tokenized setup flow is available. Do not collect real payment details in this template.
