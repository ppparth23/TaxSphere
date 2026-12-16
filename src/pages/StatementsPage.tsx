import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { FinancialYear } from '../types/finance';
import { downloadCSV, formatDateIN, formatINR } from '../utils/formatters';

type StatementTab = 'all' | 'salary' | 'investments' | 'insurance' | 'tax';

export const StatementsPage: React.FC = () => {
  const { state, setFinancialYear } = useFinance();
  const [tab, setTab] = useState<StatementTab>('all');

  const fyTransactions = useMemo(
    () =>
      state.transactions
        .filter((t) => t.financialYear === state.selectedFY)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [state.transactions, state.selectedFY]
  );

  const filtered = useMemo(() => {
    switch (tab) {
      case 'salary':
        return fyTransactions.filter(
          (t) =>
            t.category === 'Salary Credit' ||
            t.category === 'Bonus & Incentive' ||
            t.category === 'Other Income'
        );
      case 'investments':
        return fyTransactions.filter((t) => t.category === 'Investments');
      case 'insurance':
        return fyTransactions.filter((t) => t.category === 'Insurance');
      case 'tax':
        return fyTransactions.filter((t) => t.category === 'Tax Payments');
      default:
        return fyTransactions;
    }
  }, [fyTransactions, tab]);

  const totals = useMemo(() => {
    let credits = 0;
    let debits = 0;
    for (const t of filtered) {
      if (t.type === 'Credit') credits += t.amount;
      else debits += t.amount;
    }
    return { credits, debits, net: credits - debits };
  }, [filtered]);

  const handleExportCsv = () => {
    downloadCSV(
      `TaxSphere_Statement_${state.selectedFY.replace(/\s+/g, '_')}_${tab}.csv`,
      ['Date', 'Description', 'Category', 'Type', 'Amount (INR)', 'Payment Method', 'Status'],
      filtered.map((t) => [
        t.date,
        t.description,
        t.category,
        t.type,
        t.amount,
        t.paymentMethod,
        t.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
            {state.persona === 'corporate' ? '02' : state.persona === 'gig' ? '01B' : '01A'}
          </span>
          <div>
            <p className="text-xs font-medium text-white/75">
              Financial Statements &amp; Reports · {state.selectedFY}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Statements &amp; Downloads
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Filter monthly statements by financial year and category, then export clean CSV or PDF reports.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap no-print">
          <select
            value={state.selectedFY}
            onChange={(e) => setFinancialYear(e.target.value as FinancialYear)}
            className="rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold font-mono-num"
          >
            <option value="FY 2025-26">FY 2025-26</option>
            <option value="FY 2024-25">FY 2024-25</option>
            <option value="FY 2023-24">FY 2023-24</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Export PDF / Print
          </button>
        </div>
      </div>

      {/* Statement Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[#524C48]">Total Credits ({state.selectedFY})</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono-num text-emerald-800">
            +{formatINR(totals.credits)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[#524C48]">Total Debits ({state.selectedFY})</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono-num text-rose-700">
            −{formatINR(totals.debits)}
          </p>
        </div>
        <div className="glass-card-lavender rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[#524C48]">Net Statement Cashflow</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono-num text-[#141316]">
            {totals.net >= 0 ? '+' : ''}
            {formatINR(totals.net)}
          </p>
        </div>
      </div>

      {/* Filter Tabs (Horizontally scrollable on narrow phones) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 no-print">
        {[
          { id: 'all' as const, label: 'All Bank & Ledger Entries' },
          { id: 'salary' as const, label: state.persona === 'corporate' ? 'Revenue & Receipts' : state.persona === 'gig' ? 'Gig Payouts' : 'Salary Credits' },
          { id: 'investments' as const, label: 'Investment Contributions' },
          { id: 'insurance' as const, label: 'Insurance Premiums' },
          { id: 'tax' as const, label: 'Tax Payments' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 min-h-[38px] rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'glass-pill-light text-[#141316]'
                : 'glass-capsule-dark text-white/85 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Statement Content */}
      <div className="glass-card rounded-3xl p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#141316] font-display">
              Consolidated Statement — {state.profile.fullName}
            </h2>
            <p className="text-xs text-[#524C48] mt-0.5">
              PAN: {state.profile.pan} · {state.selectedFY} · {filtered.length} entries
            </p>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <FileSpreadsheet className="w-8 h-8 text-[#524C48] mx-auto mb-2 opacity-60" />
            <p className="text-sm font-semibold text-[#141316]">No entries for this statement view</p>
            <p className="text-xs text-[#524C48] mt-1">
              Switch the financial year or add new entries in Transactions.
            </p>
          </div>
        ) : (
          <>
            {/* Smartphone Stacked Statement List */}
            <div className="sm:hidden space-y-2.5">
              {filtered.map((t) => (
                <div key={t.id} className="glass-subcard rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#141316]">{t.description}</p>
                    <p
                      className={`font-mono-num text-xs font-bold whitespace-nowrap shrink-0 ${
                        t.type === 'Credit' ? 'text-emerald-800' : 'text-[#141316]'
                      }`}
                    >
                      {t.type === 'Credit' ? '+' : '−'}
                      {formatINR(t.amount)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#6B625B]">
                    <span>
                      {t.category} · {t.paymentMethod}
                    </span>
                    <span className="font-mono-num">{formatDateIN(t.date)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Statement Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-[11px] font-semibold text-[#6B625B]">
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Payment Method</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/8">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-white/45 transition-colors">
                      <td className="py-3 pr-4 font-mono-num text-xs text-[#524C48] whitespace-nowrap">
                        {formatDateIN(t.date)}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#141316]">{t.description}</td>
                      <td className="py-3 px-3 text-xs text-[#524C48]">{t.category}</td>
                      <td className="py-3 px-3 text-xs text-[#524C48]">{t.paymentMethod}</td>
                      <td className="py-3 px-3 text-xs font-medium text-[#3E3936]">{t.status}</td>
                      <td
                        className={`py-3 pl-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                          t.type === 'Credit' ? 'text-emerald-800' : 'text-[#141316]'
                        }`}
                      >
                        {t.type === 'Credit' ? '+' : '−'}
                        {formatINR(t.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
