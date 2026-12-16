import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Edit2,
  Info,
  Plus,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  AssetCategory,
  AssetRecord,
  LiabilityCategory,
  LiabilityRecord,
  ValuationMethod,
} from '../types/finance';
import { formatDateIN, formatINR, formatINRCompact, formatPercent } from '../utils/formatters';
import { Modal } from '../components/Modal';

const ASSET_CATEGORIES: AssetCategory[] = [
  'Residential Property',
  'Land',
  'Vehicles',
  'Gold',
  'Bank Deposits',
  'Investments',
  'Other Valuables',
];

const VALUATION_METHODS: ValuationMethod[] = [
  'Market Value Appreciation',
  'Market Resale Valuation',
  'Fixed Deposit / Principal',
];

const LIABILITY_CATEGORIES: LiabilityCategory[] = [
  'Home Loans',
  'Car Loans',
  'Personal Loans',
  'Education Loans',
  'Credit Card Dues',
];

const EMPTY_ASSET: Omit<AssetRecord, 'id'> = {
  name: '',
  category: 'Residential Property',
  purchaseValue: 10_00_000,
  currentValue: 12_00_000,
  purchaseDate: '2024-01-15',
  valuationMethod: 'Market Value Appreciation',
  locationOrInstitution: '',
};

const EMPTY_LIABILITY: Omit<LiabilityRecord, 'id'> = {
  name: '',
  lender: '',
  category: 'Home Loans',
  outstandingBalance: 5_00_000,
  originalPrincipal: 8_00_000,
  monthlyEmi: 18_500,
  interestRate: 8.75,
  remainingTenureMonths: 36,
};

export const AssetsPage: React.FC = () => {
  const {
    state,
    netWorthSummary,
    portfolioSummary,
    addAsset,
    updateAsset,
    deleteAsset,
    addLiability,
    updateLiability,
    deleteLiability,
  } = useFinance();

  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetForm, setAssetForm] = useState<Omit<AssetRecord, 'id'>>(EMPTY_ASSET);

  const [liabModalOpen, setLiabModalOpen] = useState(false);
  const [editingLiabId, setEditingLiabId] = useState<string | null>(null);
  const [liabForm, setLiabForm] = useState<Omit<LiabilityRecord, 'id'>>(EMPTY_LIABILITY);

  const openAddAsset = () => {
    setEditingAssetId(null);
    setAssetForm(EMPTY_ASSET);
    setAssetModalOpen(true);
  };

  const openEditAsset = (a: AssetRecord) => {
    setEditingAssetId(a.id);
    setAssetForm({
      name: a.name,
      category: a.category,
      purchaseValue: a.purchaseValue,
      currentValue: a.currentValue,
      purchaseDate: a.purchaseDate,
      valuationMethod: a.valuationMethod,
      locationOrInstitution: a.locationOrInstitution || '',
    });
    setAssetModalOpen(true);
  };

  const handleSaveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.name.trim()) return;
    if (editingAssetId) updateAsset(editingAssetId, assetForm);
    else addAsset(assetForm);
    setAssetModalOpen(false);
  };

  const openAddLiab = () => {
    setEditingLiabId(null);
    setLiabForm(EMPTY_LIABILITY);
    setLiabModalOpen(true);
  };

  const openEditLiab = (l: LiabilityRecord) => {
    setEditingLiabId(l.id);
    setLiabForm({
      name: l.name,
      lender: l.lender,
      category: l.category,
      outstandingBalance: l.outstandingBalance,
      originalPrincipal: l.originalPrincipal,
      monthlyEmi: l.monthlyEmi,
      interestRate: l.interestRate,
      remainingTenureMonths: l.remainingTenureMonths,
    });
    setLiabModalOpen(true);
  };

  const handleSaveLiab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liabForm.name.trim()) return;
    if (editingLiabId) updateLiability(editingLiabId, liabForm);
    else addLiability(liabForm);
    setLiabModalOpen(false);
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
              {state.persona === 'corporate' ? 'Corporate Balance Sheet' : 'Personal Balance Sheet'} · Net Worth Valuation
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Assets &amp; Liabilities
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Track property, vehicles, gold, bank deposits, investments, and loans using proper valuation methods.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openAddAsset}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Asset
          </button>
          <button
            type="button"
            onClick={openAddLiab}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Liability
          </button>
        </div>
      </div>

      {/* Net Worth Equation Banner */}
      <div className="glass-card-lavender rounded-3xl p-6 grid grid-cols-1 md:grid-cols-4 gap-5 items-center">
        <div>
          <p className="text-xs font-medium text-[#524C48]">Total Assets</p>
          <p className="mt-1 text-2xl font-bold font-mono-num text-[#141316]">
            {formatINRCompact(netWorthSummary.totalAssets)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-0.5 font-mono-num">
            Physical/Bank {formatINRCompact(netWorthSummary.physicalAndBankAssets)} + Inv.{' '}
            {formatINRCompact(netWorthSummary.investmentAssets)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#524C48]">Less: Total Liabilities</p>
          <p className="mt-1 text-2xl font-bold font-mono-num text-rose-700">
            − {formatINRCompact(netWorthSummary.totalLiabilities)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-0.5 font-mono-num">
            Total Monthly EMIs: {formatINR(netWorthSummary.totalMonthlyEmi)}/mo
          </p>
        </div>
        <div className="md:col-span-2 md:border-l md:border-black/10 md:pl-6">
          <p className="text-xs font-semibold text-[#524C48]">
            Total Net Worth (Total Assets − Total Liabilities)
          </p>
          <p className="mt-1 text-3xl font-bold font-mono-num text-[#141316]">
            {formatINR(netWorthSummary.netWorth)}
          </p>
          <p className="text-[11px] text-[#524C48] mt-1">
            Debt-to-Asset Ratio:{' '}
            <span className="font-mono-num font-semibold">
              {netWorthSummary.totalAssets > 0
                ? ((netWorthSummary.totalLiabilities / netWorthSummary.totalAssets) * 100).toFixed(1)
                : '0.0'}
              %
            </span>
          </p>
        </div>
      </div>

      {/* Valuation Method Methodology Note */}
      <div className="rounded-2xl glass-card px-4 py-3 flex items-start gap-2.5 text-xs text-[#3E3936]">
        <Info className="w-4 h-4 text-[#B46927] shrink-0 mt-0.5" />
        <p>
          <strong>Personal Market Valuation vs Tax Depreciation:</strong> Property, land, gold, and equity holdings reflect estimated current market value appreciation, while vehicles reflect resale market value depreciation. These personal net-worth estimates are distinct from business accounting or Income Tax Act Section 32 WDV depreciation.
        </p>
      </div>

      {/* Assets Table */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#141316] font-display">Assets Register</h2>
            <p className="text-xs text-[#524C48]">
              Includes your synced Investment Portfolio alongside real estate, vehicles, gold, and deposits.
            </p>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-black/10 text-[11px] font-semibold text-[#6B625B]">
              <th className="py-3 pr-4">Asset &amp; Valuation Method</th>
              <th className="py-3 px-3 text-right">Purchase / Cost</th>
              <th className="py-3 px-3 text-right">Current Estimated Value</th>
              <th className="py-3 px-3 text-right">Appreciation / Dep.</th>
              <th className="py-3 px-3">Purchase Date</th>
              <th className="py-3 pl-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/8">
            {/* Synced Investments Row */}
            <tr className="bg-white/35">
              <td className="py-3.5 pr-4">
                <p className="font-semibold text-[#141316]">
                  Consolidated Investment Portfolio ({state.investments.length} holdings)
                </p>
                <p className="text-xs text-[#524C48] mt-0.5">
                  Investments · Market Value Appreciation · Synced automatically
                </p>
              </td>
              <td className="py-3.5 px-3 text-right font-mono-num text-[#3E3936]">
                {formatINR(portfolioSummary.totalInvested)}
              </td>
              <td className="py-3.5 px-3 text-right font-mono-num font-bold text-[#141316]">
                {formatINR(portfolioSummary.currentValue)}
              </td>
              <td className="py-3.5 px-3 text-right font-mono-num font-semibold text-emerald-800">
                +{formatINR(portfolioSummary.unrealizedGain)} (
                {formatPercent(portfolioSummary.returnPercent)})
              </td>
              <td className="py-3.5 px-3 text-xs text-[#6B625B]">Ongoing</td>
              <td className="py-3.5 pl-3 text-right text-xs text-[#B46927] font-semibold">
                Synced
              </td>
            </tr>

            {state.assets.map((asset) => {
              const diff = asset.currentValue - asset.purchaseValue;
              const pct = asset.purchaseValue > 0 ? (diff / asset.purchaseValue) * 100 : 0;
              const isPos = diff >= 0;

              return (
                <tr key={asset.id} className="hover:bg-white/45 transition-colors">
                  <td className="py-3.5 pr-4">
                    <p className="font-semibold text-[#141316]">{asset.name}</p>
                    <p className="text-xs text-[#524C48] mt-0.5">
                      {asset.category} · {asset.valuationMethod}
                      {asset.locationOrInstitution ? ` · ${asset.locationOrInstitution}` : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num text-[#3E3936]">
                    {formatINR(asset.purchaseValue)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num font-semibold text-[#141316]">
                    {formatINR(asset.currentValue)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num">
                    <span
                      className={`inline-flex items-center gap-0.5 font-semibold ${
                        isPos ? 'text-emerald-800' : 'text-rose-700'
                      }`}
                    >
                      {isPos ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {isPos ? '+' : ''}
                      {formatINR(diff)}
                    </span>
                    <span className="block text-[11px] text-[#6B625B]">{formatPercent(pct)}</span>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-[#524C48] font-mono-num">
                    {formatDateIN(asset.purchaseDate)}
                  </td>
                  <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditAsset(asset)}
                      aria-label={`Edit ${asset.name}`}
                      className="p-2 rounded-lg text-[#524C48] hover:text-[#141316] hover:bg-white/60 cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAsset(asset.id)}
                      aria-label={`Delete ${asset.name}`}
                      className="p-2 rounded-lg text-[#524C48] hover:text-rose-700 hover:bg-rose-50/75 cursor-pointer ml-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Liabilities Table */}
      <section className="glass-card rounded-3xl p-4 sm:p-6 overflow-x-auto">
        <h2 className="text-base font-bold text-[#141316] font-display mb-4">
          Liabilities &amp; Active Loans
        </h2>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-black/10 text-[11px] font-semibold text-[#6B625B]">
              <th className="py-3 pr-4">Liability &amp; Lender</th>
              <th className="py-3 px-3 text-right">Outstanding Balance</th>
              <th className="py-3 px-3 text-right">Monthly EMI</th>
              <th className="py-3 px-3 text-right">Interest Rate</th>
              <th className="py-3 px-3 text-right">Remaining Tenure</th>
              <th className="py-3 pl-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/8">
            {state.liabilities.map((liab) => (
              <tr key={liab.id} className="hover:bg-white/45 transition-colors">
                <td className="py-3.5 pr-4">
                  <p className="font-semibold text-[#141316]">{liab.name}</p>
                  <p className="text-xs text-[#524C48] mt-0.5">
                    {liab.category} · {liab.lender}
                  </p>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num font-bold text-rose-700">
                  {formatINR(liab.outstandingBalance)}
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num text-[#141316]">
                  {liab.monthlyEmi > 0 ? formatINR(liab.monthlyEmi) : 'Full Statement'}
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num text-[#3E3936]">
                  {liab.interestRate > 0 ? `${liab.interestRate.toFixed(2)}% p.a.` : '0% (Cycle)'}
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num text-[#3E3936]">
                  {liab.remainingTenureMonths >= 12
                    ? `${Math.floor(liab.remainingTenureMonths / 12)}y ${
                        liab.remainingTenureMonths % 12
                      }m`
                    : `${liab.remainingTenureMonths} mo`}
                </td>
                <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEditLiab(liab)}
                    aria-label={`Edit ${liab.name}`}
                    className="p-2 rounded-lg text-[#524C48] hover:text-[#141316] hover:bg-white/60 cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLiability(liab.id)}
                    aria-label={`Delete ${liab.name}`}
                    className="p-2 rounded-lg text-[#524C48] hover:text-rose-700 hover:bg-rose-50/75 cursor-pointer ml-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Asset Modal */}
      <Modal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title={editingAssetId ? 'Edit Asset Record' : 'Add New Asset'}
      >
        <form onSubmit={handleSaveAsset} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Asset Name</label>
              <input
                type="text"
                required
                value={assetForm.name}
                onChange={(e) => setAssetForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. 2BHK Apartment, Pune"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Category</label>
              <select
                value={assetForm.category}
                onChange={(e) =>
                  setAssetForm((p) => ({ ...p, category: e.target.value as AssetCategory }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              >
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Valuation Method
              </label>
              <select
                value={assetForm.valuationMethod}
                onChange={(e) =>
                  setAssetForm((p) => ({
                    ...p,
                    valuationMethod: e.target.value as ValuationMethod,
                  }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              >
                {VALUATION_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Purchase Value (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={assetForm.purchaseValue}
                onChange={(e) =>
                  setAssetForm((p) => ({ ...p, purchaseValue: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Current Estimated Value (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={assetForm.currentValue}
                onChange={(e) =>
                  setAssetForm((p) => ({ ...p, currentValue: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                required
                value={assetForm.purchaseDate}
                onChange={(e) => setAssetForm((p) => ({ ...p, purchaseDate: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Location / Bank
              </label>
              <input
                type="text"
                value={assetForm.locationOrInstitution || ''}
                onChange={(e) =>
                  setAssetForm((p) => ({ ...p, locationOrInstitution: e.target.value }))
                }
                placeholder="e.g. Bengaluru / SBI"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-violet-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAssetModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5B546B] hover:bg-violet-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl glass-pill-active px-5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {editingAssetId ? 'Save Asset' : 'Add Asset'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Liability Modal */}
      <Modal
        open={liabModalOpen}
        onClose={() => setLiabModalOpen(false)}
        title={editingLiabId ? 'Edit Liability' : 'Add Liability / Loan'}
      >
        <form onSubmit={handleSaveLiab} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Loan Name</label>
              <input
                type="text"
                required
                value={liabForm.name}
                onChange={(e) => setLiabForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Lender</label>
              <input
                type="text"
                required
                value={liabForm.lender}
                onChange={(e) => setLiabForm((p) => ({ ...p, lender: e.target.value }))}
                placeholder="e.g. HDFC Bank"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Category</label>
              <select
                value={liabForm.category}
                onChange={(e) =>
                  setLiabForm((p) => ({ ...p, category: e.target.value as LiabilityCategory }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              >
                {LIABILITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Outstanding Balance (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={liabForm.outstandingBalance}
                onChange={(e) =>
                  setLiabForm((p) => ({
                    ...p,
                    outstandingBalance: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Monthly EMI (₹)
              </label>
              <input
                type="number"
                min={0}
                value={liabForm.monthlyEmi}
                onChange={(e) =>
                  setLiabForm((p) => ({ ...p, monthlyEmi: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Interest Rate (% p.a.)
              </label>
              <input
                type="number"
                min={0}
                step={0.05}
                value={liabForm.interestRate}
                onChange={(e) =>
                  setLiabForm((p) => ({ ...p, interestRate: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Remaining Tenure (Months)
              </label>
              <input
                type="number"
                min={1}
                value={liabForm.remainingTenureMonths}
                onChange={(e) =>
                  setLiabForm((p) => ({
                    ...p,
                    remainingTenureMonths: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-violet-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLiabModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5B546B] hover:bg-violet-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl glass-pill-active px-5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {editingLiabId ? 'Save Liability' : 'Add Liability'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
