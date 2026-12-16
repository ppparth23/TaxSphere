import type { FinancialYear } from '../types/finance.ts';

export const SUPPORTED_FINANCIAL_YEARS: readonly FinancialYear[] = [
  'FY 2025-26',
  'FY 2024-25',
  'FY 2023-24',
] as const;

export const FY_TO_AY_MAP: Record<FinancialYear, string> = {
  'FY 2025-26': 'AY 2026-27',
  'FY 2024-25': 'AY 2025-26',
  'FY 2023-24': 'AY 2024-25',
};

export function isValidFinancialYearFormat(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^FY [0-9]{4}-[0-9]{2}$/.test(trimmed)) {
    return false;
  }
  const startYear = Number.parseInt(trimmed.slice(3, 7), 10);
  const endSuffix = Number.parseInt(trimmed.slice(8, 10), 10);
  return (startYear + 1) % 100 === endSuffix;
}

export function isSupportedFinancialYear(raw: string): raw is FinancialYear {
  const trimmed = raw.trim();
  return (SUPPORTED_FINANCIAL_YEARS as readonly string[]).includes(trimmed);
}

export function getAssessmentYearForFy(raw: string): string | null {
  const trimmed = raw.trim();
  if (!isSupportedFinancialYear(trimmed)) {
    return null;
  }
  return FY_TO_AY_MAP[trimmed];
}

export function describeUnsupportedFinancialYear(raw: string): string {
  const trimmed = raw.trim() || '(empty)';
  return `Financial year '${trimmed}' is not supported by the deterministic tax rules engine. Supported years are FY 2025-26 (AY 2026-27), FY 2024-25 (AY 2025-26), and FY 2023-24 (AY 2024-25).`;
}
