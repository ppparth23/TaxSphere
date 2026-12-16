> **Legacy Reference Only:** Leftover reference document from an earlier Spring AI prototype. It is **not** read, indexed, or used by the current `TaxSphere/` frontend, deterministic TypeScript engine (`indianTaxEngine.ts`), or `backend/` APIs.

# Gig Workers, Freelancers & Advance Tax Compliance

## Quarterly Advance Tax Deadlines
Any individual (gig worker, freelancer, or multi-source salaried earner) whose net annual income tax liability after TDS exceeds Rs. 10,000 must pay Advance Tax in four cumulative quarterly installments:
- Q1 (June 15): 15% of estimated annual tax liability.
- Q2 (September 15): 45% cumulative.
- Q3 (December 15): 75% cumulative.
- Q4 (March 15): 100% cumulative.
Failure or shortfall triggers interest penalties under Sections 234B and 234C.

## Section 44ADA Presumptive Taxation for Professionals and Freelancers
Eligible independent professionals and freelancers with gross annual receipts up to Rs. 75,00,000 (where cash receipts are 5% or less) can opt for Section 44ADA presumptive taxation, declaring at least 50% of gross receipts as taxable profit without maintaining detailed books of account. TaxSphere's Gig Autopilot models dynamic per-payout reserve rates (5%, 10%, or 15%) based on cumulative cross-platform earnings.

## TaxSphere Gig Autopilot and Tax Wallet
Payout platforms connect via HMAC-SHA256 signed webhooks (with X-TaxSphere-Signature and X-TaxSphere-Timestamp replay protection). Each payout is processed idempotently by transactionId, merged across platforms (UrbanCompany, Zomato, Swiggy, Upwork, Uber), and its calculated tax share is automatically parked in the user's Tax Wallet with a double-entry credit/debit ledger.
