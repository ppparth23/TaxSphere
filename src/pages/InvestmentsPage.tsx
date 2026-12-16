import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Edit2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { InvestmentCategory, InvestmentRecord } from '../types/finance';
import { formatDateIN, formatINR, formatINRCompact, formatPercent } from '../utils/formatters';
import { Modal } from '../components/Modal';

const INVESTMENT_CATEGORIES: InvestmentCategory[] = [
  'Mutual Funds',
  'SIPs',
  'Stocks',
  'Fixed Deposits',
  'PPF',
  'EPF',
  'NPS',
  'Bonds',
  'Gold',
  'Other Investments',
];

const PIE_COLORS = [
  '#141316',
  '#B46927',
  '#059669',
  '#D97706',
  '#57534E',
  '#8C5A3C',
  '#2E5A4C',
  '#78716C',
  '#CA8A04',
  '#A8A29E',
];

type Timeframe = '1M' | '6M' | '1Y' | '3Y' | 'ALL';

const EMPTY_FORM: Omit<InvestmentRecord, 'id'> = {
  name: '',
  category: 'Mutual Funds',
  investedAmount: 50_000,
  currentValue: 55_000,
  realizedGain: 0,
  investmentDate: '2025-04-10',
  maturityDate: '',
  monthlySip: 0,
  taxSection: 'None',
};

export const InvestmentsPage: React.FC = () => {
  const { state, portfolioSummary, addInvestment, updateInvestment, deleteInvestment } =
    useFinance();

  const [timeframe, setTimeframe] = useState<Timeframe>('1Y');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<InvestmentRecord, 'id'>>(EMPTY_FORM);

  // Deterministic portfolio growth series scaled to user's actual portfolio value
  const growthSeries = useMemo(() => {
    const endInv = portfolioSummary.totalInvested;
    const endVal = portfolioSummary.currentValue;
    const configs: Record<Timeframe, { labels: string[]; invStart: number; valStart: number }> = {
      '1M': {
        labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Today'],
        invStart: 0.985,
        valStart: 0.975,
      },
      '6M': {
        labels: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
        invStart: 0.91,
        valStart: 0.87,
      },
      '1Y': {
        labels: ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
        invStart: 0.82,
        valStart: 0.74,
      },
      '3Y': {
        labels: ['Q1 24', 'Q2 24', 'Q3 24', 'Q4 24', 'Q1 25', 'Q2 25', 'Q3 25', 'Q4 25', 'Q1 26', 'Q2 26', 'Q3 26', 'Now'],
        invStart: 0.56,
        valStart: 0.45,
      },
      ALL: {
        labels: ['2020', '2021', '2022', '2023', '2024', '2025', '2026'],
        invStart: 0.25,
        valStart: 0.21,
      },
    };

    const cfg = configs[timeframe];
    const n = cfg.labels.length;
    return cfg.labels.map((label, i) => {
      const progress = n > 1 ? i / (n - 1) : 1;
      const wave = Math.sin(progress * Math.PI * 2.3) * 0.018 * (1 - progress);
      const invested = Math.round(endInv * (cfg.invStart + (1 - cfg.invStart) * progress));
      const marketValue = Math.round(
        endVal * (cfg.valStart + (1 - cfg.valStart) * progress + wave)
      );
      return { label, invested, marketValue };
    });
  }, [timeframe, portfolioSummary.totalInvested, portfolioSummary.currentValue]);

  const allocationByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of state.investments) {
      map.set(inv.category, (map.get(inv.category) || 0) + inv.currentValue);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [state.investments]);

  const filteredInvestments = useMemo(() => {
    if (categoryFilter === 'All') return state.investments;
    return state.investments.filter((i) => i.category === categoryFilter);
  }, [state.investments, categoryFilter]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (inv: InvestmentRecord) => {
    setEditingId(inv.id);
    setForm({
      name: inv.name,
      category: inv.category,
      investedAmount: inv.investedAmount,
      currentValue: inv.currentValue,
      realizedGain: inv.realizedGain,
      investmentDate: inv.investmentDate,
      maturityDate: inv.maturityDate || '',
      monthlySip: inv.monthlySip || 0,
      taxSection: inv.taxSection || 'None',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload: Omit<InvestmentRecord, 'id'> = {
      ...form,
      name: form.name.trim(),
      maturityDate: form.maturityDate?.trim() || undefined,
      monthlySip: form.monthlySip ? Number(form.monthlySip) : undefined,
    };
    if (editingId) {
      updateInvestment(editingId, payload);
    } else {
      addInvestment(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
            {state.persona === 'corporate' ? '02' : state.persona === 'gig' ? '01B' : '01A'}
          </span>
          <div>
            <p className="text-xs font-medium text-white/75">
              {state.persona === 'corporate' ? 'Corporate Treasury' : 'Portfolio Management'} ·{' '}
              {state.investments.length} Active Holdings ·{' '}
              {state.isDemoData ? 'Demo Market Valuation' : 'User Portfolio'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              {state.persona === 'corporate'
                ? 'Corporate Treasury & Investments'
                : 'Investments & Portfolio Growth'}
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Track Mutual Funds, SIPs, Stocks, FDs, PPF, EPF, NPS, Bonds, and Gold with realized vs unrealized gains.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-full glass-pill-light px-4 py-2.5 text-xs font-semibold hover:scale-[1.01] transition-transform cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Investment
        </button>
      </div>

      {/* Portfolio KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card-lavender rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Current Portfolio Value</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
            {formatINR(portfolioSummary.currentValue)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1">
            Invested: {formatINR(portfolioSummary.totalInvested)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Unrealized Gains (Notional)</p>
          <p
            className={`mt-1.5 text-2xl font-bold font-mono-num ${
              portfolioSummary.unrealizedGain >= 0 ? 'text-emerald-800' : 'text-rose-700'
            }`}
          >
            {portfolioSummary.unrealizedGain >= 0 ? '+' : ''}
            {formatINR(portfolioSummary.unrealizedGain)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1 font-mono-num">
            {formatPercent(portfolioSummary.returnPercent)} overall return
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Realized Gains (Booked)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#B46927]">
            +{formatINR(portfolioSummary.realizedGain)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1">
            Subject to STCG/LTCG schedule in ITR
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Appreciation vs Depreciation</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
            {portfolioSummary.appreciationCount} Up / {portfolioSummary.depreciationCount} Down
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1">
            Active Monthly SIPs: {formatINR(portfolioSummary.monthlySipTotal)}
          </p>
        </div>
      </div>

      {/* Charts Row: Growth + Asset Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 glass-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#181523] font-display">
                Invested vs Current Market Value
              </h2>
              <p className="text-xs text-[#5B546B]">
                Portfolio trajectory ({timeframe} timeframe)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full bg-black/5 border border-black/10 w-fit">
              {(['1M', '6M', '1Y', '3Y', 'ALL'] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    timeframe === tf
                      ? 'bg-[#141316] text-white'
                      : 'text-[#524C48] hover:text-[#141316]'
                  }`}
                >
                  {tf === 'ALL' ? 'All Time' : tf}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthSeries} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                <defs>
                  <linearGradient id="portVal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#141316" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#141316" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="portInv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#B46927" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#B46927" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DDD5" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#524C48', fontSize: 12 }} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#524C48', fontSize: 11 }}
                  tickFormatter={(v) => `₹${(v / 1_00_000).toFixed(0)}L`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: '1px solid rgba(20,19,22,0.12)',
                    fontSize: 12,
                  }}
                  formatter={(val, name) => [formatINR(Number(val ?? 0)), String(name ?? '')]}
                />
                <Area
                  type="monotone"
                  dataKey="marketValue"
                  name="Current Value"
                  stroke="#141316"
                  strokeWidth={2.5}
                  fill="url(#portVal)"
                />
                <Area
                  type="monotone"
                  dataKey="invested"
                  name="Total Invested"
                  stroke="#B46927"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#portInv)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-[#141316] font-display">Asset Allocation</h2>
            <p className="text-xs text-[#524C48] mt-0.5">Distribution across investment instruments</p>
          </div>

          <div className="h-48 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={allocationByCategory}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                  stroke="none"
                >
                  {allocationByCategory.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 14, fontSize: 12 }}
                  formatter={(v) => formatINR(Number(v ?? 0))}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 text-xs max-h-36 overflow-y-auto pr-1">
            {allocationByCategory.map((item, idx) => {
              const pct =
                portfolioSummary.currentValue > 0
                  ? (item.value / portfolioSummary.currentValue) * 100
                  : 0;
              return (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="text-[#3E3936] truncate">{item.name}</span>
                  </div>
                  <span className="font-mono-num text-[#141316] font-medium shrink-0">
                    {formatINRCompact(item.value)} ({pct.toFixed(1)}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Filter + Holdings Table */}
      <div className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-[#141316] font-display">Investment Holdings</h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {['All', ...INVESTMENT_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#141316] text-white'
                    : 'bg-black/5 text-[#3E3936] hover:bg-black/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-black/10 text-[11px] font-semibold text-[#6B625B]">
                <th className="py-3 pr-4">Investment</th>
                <th className="py-3 px-3 text-right">Invested</th>
                <th className="py-3 px-3 text-right">Current Value</th>
                <th className="py-3 px-3 text-right">Unrealized Return</th>
                <th className="py-3 px-3 text-right">Realized Gain</th>
                <th className="py-3 px-3">Dates</th>
                <th className="py-3 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100/70 text-sm">
              {filteredInvestments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#6B6280]">
                    No investments recorded in this category yet. Click &ldquo;Add Investment&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filteredInvestments.map((inv) => {
                  const absReturn = inv.currentValue - inv.investedAmount;
                  const pctReturn =
                    inv.investedAmount > 0 ? (absReturn / inv.investedAmount) * 100 : 0;
                  const isUp = absReturn >= 0;

                  return (
                    <tr key={inv.id} className="hover:bg-violet-50/40 transition-colors">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-[#181523] text-sm">{inv.name}</p>
                        <p className="text-xs text-[#6B6280] mt-0.5">
                          {inv.category}
                          {inv.taxSection && inv.taxSection !== 'None' ? ` · u/s ${inv.taxSection}` : ''}
                          {inv.monthlySip ? ` · SIP ${formatINR(inv.monthlySip)}/mo` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num text-[#3D3650]">
                        {formatINR(inv.investedAmount)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num font-semibold text-[#181523]">
                        {formatINR(inv.currentValue)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num">
                        <span
                          className={`inline-flex items-center gap-0.5 font-semibold ${
                            isUp ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isUp ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {isUp ? '+' : ''}
                          {formatINR(absReturn)}
                        </span>
                        <span className="block text-[11px] text-[#6B6280]">
                          {formatPercent(pctReturn)}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num text-[#3D3650]">
                        {inv.realizedGain > 0 ? `+${formatINR(inv.realizedGain)}` : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#5B546B] font-mono-num whitespace-nowrap">
                        <div>Start: {formatDateIN(inv.investmentDate)}</div>
                        {inv.maturityDate && (
                          <div className="text-[#7D7591]">Mat: {formatDateIN(inv.maturityDate)}</div>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(inv)}
                          aria-label={`Edit ${inv.name}`}
                          className="p-1.5 rounded-lg text-[#5B546B] hover:text-violet-800 hover:bg-violet-100/70 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteInvestment(inv.id)}
                          aria-label={`Delete ${inv.name}`}
                          className="p-1.5 rounded-lg text-[#5B546B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer ml-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Investment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Investment Record' : 'Add New Investment'}
        subtitle="Update holdings to recalculate portfolio returns and Net Worth."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3D3650] mb-1">
              Investment Name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Mirae Asset Large Cap Direct Growth"
              className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm text-[#181523]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as InvestmentCategory }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm text-[#181523]"
              >
                {INVESTMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Tax-Saving Section
              </label>
              <select
                value={form.taxSection || 'None'}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    taxSection: e.target.value as InvestmentRecord['taxSection'],
                  }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm text-[#181523]"
              >
                <option value="None">None</option>
                <option value="80C">Section 80C</option>
                <option value="80CCD(1B)">Section 80CCD(1B) — NPS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Invested Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.investedAmount}
                onChange={(e) =>
                  setForm((p) => ({ ...p, investedAmount: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Current Market Value (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.currentValue}
                onChange={(e) =>
                  setForm((p) => ({ ...p, currentValue: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Realized Gains Booked (₹)
              </label>
              <input
                type="number"
                value={form.realizedGain}
                onChange={(e) =>
                  setForm((p) => ({ ...p, realizedGain: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Monthly SIP Amount (Optional ₹)
              </label>
              <input
                type="number"
                min={0}
                value={form.monthlySip || 0}
                onChange={(e) =>
                  setForm((p) => ({ ...p, monthlySip: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Investment Date
              </label>
              <input
                type="date"
                required
                value={form.investmentDate}
                onChange={(e) => setForm((p) => ({ ...p, investmentDate: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Maturity Date (Optional)
              </label>
              <input
                type="date"
                value={form.maturityDate || ''}
                onChange={(e) => setForm((p) => ({ ...p, maturityDate: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-violet-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5B546B] hover:bg-violet-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl glass-pill-active px-5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Add Investment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
