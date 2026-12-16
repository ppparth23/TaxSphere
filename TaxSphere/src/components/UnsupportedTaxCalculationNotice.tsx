import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { FinancialYear } from '../types/finance';
import { SUPPORTED_FINANCIAL_YEARS } from '../utils/taxYear';

interface UnsupportedTaxCalculationNoticeProps {
  selectedTaxYear: string;
  title?: string;
  message?: string | null;
  onSelectYear?: (fy: FinancialYear) => void;
  compact?: boolean;
}

/**
 * Displays an explicit unavailable-calculation state for unsupported financial
 * years so UI surfaces never show zeroed figures or silently substitute rules.
 */
export const UnsupportedTaxCalculationNotice: React.FC<UnsupportedTaxCalculationNoticeProps> = ({
  selectedTaxYear,
  title = 'Tax Calculation Unavailable',
  message,
  onSelectYear,
  compact = false,
}) => {
  const description =
    message ||
    `Deterministic tax calculations for ${selectedTaxYear} are unavailable because tax slabs and rules for ${selectedTaxYear} are not configured. No figures were substituted from another year.`;

  if (compact) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-amber-300 bg-amber-50/95 p-4 text-xs text-amber-950"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1.5 min-w-0">
            <div className="font-semibold text-amber-950">
              {title} ({selectedTaxYear})
            </div>
            <p className="text-amber-900 leading-relaxed">{description}</p>
            {onSelectYear && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-amber-900">Switch explicitly:</span>
                {SUPPORTED_FINANCIAL_YEARS.map((fy) => (
                  <button
                    key={fy}
                    type="button"
                    onClick={() => onSelectYear(fy)}
                    className="rounded-full bg-white hover:bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950 transition-colors cursor-pointer"
                  >
                    {fy}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="rounded-3xl border border-amber-300 bg-amber-50/95 p-5 sm:p-6 text-sm text-amber-950"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 className="text-base font-bold text-amber-950 font-display">
              {title} for {selectedTaxYear}
            </h3>
            <p className="text-xs text-amber-900 mt-1 leading-relaxed">{description}</p>
          </div>
        </div>
        {onSelectYear && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium text-amber-900">Supported FY:</span>
            {SUPPORTED_FINANCIAL_YEARS.map((fy) => (
              <button
                key={fy}
                type="button"
                onClick={() => onSelectYear(fy)}
                className="rounded-full bg-white hover:bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-950 transition-colors cursor-pointer"
              >
                {fy}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
