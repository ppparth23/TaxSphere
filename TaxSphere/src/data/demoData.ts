import type { AccountPersona, DemoAccountCredential, TaxSphereState } from '../types/finance.ts';
import {
  DEFAULT_DEMO_SEED,
  generateSyntheticDemoState,
  SYNTHETIC_VISUAL_ASSETS,
} from './mockGenerator.ts';

export const VISUAL_ASSETS = SYNTHETIC_VISUAL_ASSETS;

const individualPreview = generateSyntheticDemoState('individual', DEFAULT_DEMO_SEED);
const gigPreview = generateSyntheticDemoState('gig', DEFAULT_DEMO_SEED);
const corporatePreview = generateSyntheticDemoState('corporate', DEFAULT_DEMO_SEED);

export const DEMO_ACCOUNTS: DemoAccountCredential[] = [
  {
    persona: 'individual',
    track: 'personal',
    indexCode: '01',
    label: 'Salaried Individual (Synthetic Demo)',
    shortLabel: 'Individual',
    tagline: 'CTC, HRA u/s 10(13A), Form 16, Old vs New Tax Regime & synthetic wealth.',
    email: individualPreview.profile.email,
    userName: individualPreview.profile.fullName,
    entityLine: `${individualPreview.profile.employerName} · Synthetic Seeded Account`,
    orbImage: VISUAL_ASSETS.orbIndividual,
    highlights: ['Budget 2025 New vs Old Slabs', 'Form 16 & HRA Exemption', 'SIPs, PPF, EPF & Net Worth'],
  },
  {
    persona: 'gig',
    track: 'personal',
    indexCode: '01B',
    label: 'Gig Worker & Freelancer (Synthetic Demo)',
    shortLabel: 'Gig Worker',
    tagline: 'Multi-platform payouts, Section 44ADA (50% presumptive), GST ₹20L & Advance Tax.',
    email: gigPreview.profile.email,
    userName: gigPreview.profile.fullName,
    entityLine: `${gigPreview.profile.employerName} · Section 44ADA`,
    orbImage: VISUAL_ASSETS.orbGig,
    highlights: ['Section 44ADA 50% Presumptive', 'Client TDS u/s 194J & 194C', 'Quarterly Advance Tax & Expenses'],
  },
  {
    persona: 'corporate',
    track: 'corporate',
    indexCode: '02',
    label: 'Corporate Finance Portal (Synthetic Demo)',
    shortLabel: 'Corporate',
    tagline: 'Section 115BAA (25.17%), Employee Payroll TDS u/s 192, GST ITC & synthetic P&L.',
    email: corporatePreview.profile.email,
    userName: corporatePreview.profile.fullName,
    entityLine: `${corporatePreview.corporate.companyName} · CIN ${corporatePreview.corporate.cin}`,
    orbImage: VISUAL_ASSETS.orbCorporate,
    highlights: ['Section 115BAA vs 25% Tax', 'GSTR-1 / 3B & ITC Reconciliation', 'Monthly Payroll & Treasury'],
  },
];

export function resolveDemoPersonaByEmail(email: string): AccountPersona | null {
  const lower = email.trim().toLowerCase();
  const match = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === lower);
  return match ? match.persona : null;
}

export function createInitialDemoState(
  persona: AccountPersona = 'individual',
  seed: number | string = DEFAULT_DEMO_SEED
): TaxSphereState {
  return generateSyntheticDemoState(persona, seed);
}

export { createEmptyUserState, DEFAULT_DEMO_SEED, generateSyntheticDemoState } from './mockGenerator.ts';
