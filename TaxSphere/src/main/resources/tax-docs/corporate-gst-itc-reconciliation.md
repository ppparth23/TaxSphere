> **Legacy Reference Only:** Leftover reference document from an earlier Spring AI prototype. It is **not** read, indexed, or used by the current `TaxSphere/` frontend, deterministic TypeScript engine (`indianTaxEngine.ts`), or `backend/` APIs.

# Corporate GST Reconciliation, ITC & Audit Controls

## GSTIN Format and Input Tax Credit (ITC) Eligibility
A valid Indian GSTIN is a 15-character alphanumeric identifier matching pattern: 2-digit state code + 10-character PAN + entity number + Z + checksum character. Invoices with missing or malformed vendor GSTINs are ineligible for Input Tax Credit (ITC).

## GSTR-2B Matching and Reconciliation Flags
Under GST law, businesses can only claim ITC for vendor invoices that actually appear in their auto-drafted GSTR-2B statement. TaxSphere Module A automatically checks every ERP invoice (Tally, Zoho Books, SAP, or CSV upload) across five controls:
1. MISSING_OR_INVALID_GSTIN: Missing or invalid 15-character GSTIN.
2. DUPLICATE: Same company, vendor GSTIN, invoice number, and financial year or identical SHA-256 payload hash.
3. GST_MISMATCH: Billed GST differs from taxableAmount * gstRatePercent / 100 by more than the configured tolerance (default Rs. 1.00).
4. TOTAL_MISMATCH: Total invoice amount does not equal taxableAmount + billedGstAmount.
5. GSTR2B_GAP: Invoice not reflected in vendor GSTR-2B filing, blocking ITC claim.

## Bill Categorization and Risk Alerts
TaxSphere classifies ERP bills into standard ledger categories (CLOUD_AND_SAAS, IT_HARDWARE, LOGISTICS_AND_FREIGHT, TRAVEL_AND_LODGING, OFFICE_SUPPLIES, PROFESSIONAL_SERVICES, MARKETING_AND_ADS, UTILITIES_AND_RENT) using HSN/SAC codes and line descriptions. Flagged anomalies automatically raise HIGH or WARNING alerts in PlatformAlert and feed into downloadable CSV audit reports.
