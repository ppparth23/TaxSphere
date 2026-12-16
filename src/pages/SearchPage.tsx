import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Search } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatDateIN, formatINR } from '../utils/formatters';

interface SearchResultItem {
  id: string;
  section: 'Investments' | 'Insurance' | 'Transactions' | 'Assets' | 'Liabilities';
  title: string;
  subtitle: string;
  amount: string;
  route: string;
}

export const SearchPage: React.FC = () => {
  const { state, openAiDrawer } = useFinance();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<string>('All');

  const allRecords = useMemo<SearchResultItem[]>(() => {
    const inv: SearchResultItem[] = state.investments.map((i) => ({
      id: i.id,
      section: 'Investments',
      title: i.name,
      subtitle: `${i.category} · Invested ${formatINR(i.investedAmount)} · ${formatDateIN(i.investmentDate)}`,
      amount: formatINR(i.currentValue),
      route: '/investments',
    }));

    const ins: SearchResultItem[] = state.insurance.map((p) => ({
      id: p.id,
      section: 'Insurance',
      title: `${p.provider} — ${p.policyName}`,
      subtitle: `${p.category} · Policy ${p.policyNumber} · Renews ${formatDateIN(p.renewalDate)}`,
      amount: formatINR(p.coverageAmount),
      route: '/insurance',
    }));

    const txns: SearchResultItem[] = state.transactions.map((t) => ({
      id: t.id,
      section: 'Transactions',
      title: t.description,
      subtitle: `${t.category} · ${t.paymentMethod} · ${formatDateIN(t.date)}`,
      amount: `${t.type === 'Credit' ? '+' : '−'}${formatINR(t.amount)}`,
      route: '/transactions',
    }));

    const assets: SearchResultItem[] = state.assets.map((a) => ({
      id: a.id,
      section: 'Assets',
      title: a.name,
      subtitle: `${a.category} · ${a.valuationMethod}`,
      amount: formatINR(a.currentValue),
      route: '/assets',
    }));

    const liabs: SearchResultItem[] = state.liabilities.map((l) => ({
      id: l.id,
      section: 'Liabilities',
      title: `${l.name} (${l.lender})`,
      subtitle: `${l.category} · Rate ${l.interestRate}% · EMI ${formatINR(l.monthlyEmi)}`,
      amount: formatINR(l.outstandingBalance),
      route: '/assets',
    }));

    return [...inv, ...ins, ...txns, ...assets, ...liabs];
  }, [state]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRecords.filter((item) => {
      if (scope !== 'All' && item.section !== scope) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q)
      );
    });
  }, [allRecords, query, scope]);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
          {state.persona === 'corporate' ? '02' : state.persona === 'gig' ? '01B' : '01A'}
        </span>
        <div>
          <p className="text-xs font-medium text-white/75">Unified Financial Search</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
            Search TaxSphere
          </h1>
          <p className="mt-1 text-sm text-white/80">
            Find any investment, policy number, loan, asset, or transaction across your entire workspace.
          </p>
        </div>
      </div>

      {/* Search Box */}
      <div className="glass-card-lavender rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 text-[#141316] absolute left-4 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try searching 'HDFC', '80C', 'ELSS', 'Rent', 'PPF', or a policy number..."
            className="w-full rounded-full border border-black/15 bg-white pl-12 pr-4 py-3 text-sm text-[#141316] shadow-xs focus:outline-none focus:ring-2 focus:ring-black/20"
          />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {['All', 'Investments', 'Insurance', 'Transactions', 'Assets', 'Liabilities'].map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setScope(tab)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    scope === tab
                      ? 'glass-pill-active text-white'
                      : 'bg-white/80 text-[#3E3936] hover:bg-white'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>

          {query.trim() && (
            <button
              type="button"
              onClick={() => openAiDrawer(`Explain or analyze "${query.trim()}" in my financial profile.`)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141316] hover:underline cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask AI about &ldquo;{query.trim()}&rdquo;
            </button>
          )}
        </div>
      </div>

      {/* Results List */}
      <div className="glass-card rounded-3xl p-5 sm:p-6">
        <p className="text-xs font-medium text-[#6B625B] mb-4">
          Showing {results.length} matching records
        </p>

        <div className="divide-y divide-black/8">
          {results.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6B625B]">
              No matching records found. Try a broader search term or ask the AI Tax Assistant.
            </p>
          ) : (
            results.map((item) => (
              <Link
                key={`${item.section}-${item.id}`}
                to={item.route}
                className="py-3.5 flex items-center justify-between gap-4 hover:bg-black/[0.03] px-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#B46927]">{item.section}</p>
                  <p className="text-sm font-semibold text-[#141316] truncate">{item.title}</p>
                  <p className="text-xs text-[#6B625B] truncate mt-0.5">{item.subtitle}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num text-sm font-bold text-[#141316]">
                    {item.amount}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#141316]" />
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
