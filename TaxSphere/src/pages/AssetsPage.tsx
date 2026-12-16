import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Info,
  Loader2,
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
import { PersonalFinanceStatusBanner } from '../components/PersonalFinanceStatusBanner';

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

const PAGE_SIZE = 20;

export const AssetsPage: React.FC = () => {
  const {
    state,
    netWorthSummary,
    portfolioSummary,
    isLoadingPersonalFinance,
    personalFinanceError,
    reloadPersonalFinance,
    addAsset,
    updateAsset,
    deleteAsset,
    addLiability,
    updateLiability,
    deleteLiability,
  } = useFinance();

  const [assetPage, setAssetPage] = useState(0);
  const [liabPage, setLiabPage] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetForm, setAssetForm] = useState<Omit<AssetRecord, 'id'>>(EMPTY_ASSET);
  const [isSavingAsset, setIsSavingAsset] = useState(false);
  const [assetModalError, setAssetModalError] = useState<string | null>(null);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);

  const [liabModalOpen, setLiabModalOpen] = useState(false);
  const [editingLiabId, setEditingLiabId] = useState<string | null>(null);
  const [liabForm, setLiabForm] = useState<Omit<LiabilityRecord, 'id'>>(EMPTY_LIABILITY);
  const [isSavingLiab, setIsSavingLiab] = useState(false);
  const [liabModalError, setLiabModalError] = useState<string | null>(null);
  const [deletingLiabId, setDeletingLiabId] = useState<string | null>(null);

  const assetTotalPages = Math.max(1, Math.ceil(state.assets.length / PAGE_SIZE));
  const safeAssetPage = Math.min(assetPage, assetTotalPages - 1);
  const pagedAssets = useMemo(
    () => state.assets.slice(safeAssetPage * PAGE_SIZE, (safeAssetPage + 1) * PAGE_SIZE),
    [state.assets, safeAssetPage]
  );

  const liabTotalPages = Math.max(1, Math.ceil(state.liabilities.length / PAGE_SIZE));
  const safeLiabPage = Math.min(liabPage, liabTotalPages - 1);
  const pagedLiabilities = useMemo(
    () => state.liabilities.slice(safeLiabPage * PAGE_SIZE, (safeLiabPage + 1) * PAGE_SIZE),
    [state.liabilities, safeLiabPage]
  );

  const openAddAsset = () => {
    setEditingAssetId(null);
    setAssetForm(EMPTY_ASSET);
    setAssetModalError(null);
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
    setAssetModalError(null);
    setAssetModalOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.name.trim()) {
      setAssetModalError('Asset name is required.');
      return;
    }
    setIsSavingAsset(true);
    setAssetModalError(null);
    try {
      if (editingAssetId) await updateAsset(editingAssetId, assetForm);
      else await addAsset(assetForm);
      setAssetModalOpen(false);
    } catch (err) {
      setAssetModalError(err instanceof Error ? err.message : 'Failed to save asset.');
    } finally {
      setIsSavingAsset(false);
    }
  };

  const handleDeleteAsset = async (id: string) => {
    setDeletingAssetId(id);
    setActionError(null);
    try {
      await deleteAsset(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete asset.');
    } finally {
      setDeletingAssetId(null);
    }
  };

  const openAddLiab = () => {
    setEditingLiabId(null);
    setLiabForm(EMPTY_LIABILITY);
    setLiabModalError(null);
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
      annualInterestPaid: l.annualInterestPaid,
    });
    setLiabModalError(null);
    setLiabModalOpen(true);
  };

  const handleSaveLiab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liabForm.name.trim() || !liabForm.lender.trim()) {
      setLiabModalError('Loan name and lender are required.');
      return;
    }
    setIsSavingLiab(true);
    setLiabModalError(null);
    try {
      if (editingLiabId) await updateLiability(editingLiabId, liabForm);
      else await addLiability(liabForm);
      setLiabModalOpen(false);
    } catch (err) {
      setLiabModalError(err instanceof Error ? err.message : 'Failed to save liability.');
    } finally {
      setIsSavingLiab(false);
    }
  };

  const handleDeleteLiab = async (id: string) => {
    setDeletingLiabId(id);
    setActionError(null);
    try {
      await deleteLiability(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete liability.');
    } finally {
      setDeletingLiabId(null);
    }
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

      <PersonalFinanceStatusBanner
        isLoading={isLoadingPersonalFinance}
        loadError={personalFinanceError}
        onRetry={() => void reloadPersonalFinance()}
        actionError={actionError}
        onDismissActionError={() => setActionError(null)}
      />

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

            {isLoadingPersonalFinance && state.assets.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[#6B625B]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#B46927]" />
                    Loading assets from PostgreSQL…
                  </span>
                </td>
              </tr>
            ) : state.assets.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[#6B625B]">
                  No physical or bank assets recorded yet. Click &ldquo;Add Asset&rdquo; to track real estate, vehicles, gold, or deposits.
                </td>
              </tr>
            ) : (
              pagedAssets.map((asset) => {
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
                      disabled={deletingAssetId === asset.id}
                      onClick={() => void handleDeleteAsset(asset.id)}
                      aria-label={`Delete ${asset.name}`}
                      className="p-2 rounded-lg text-[#524C48] hover:text-rose-700 hover:bg-rose-50/75 cursor-pointer ml-1 disabled:opacity-50"
                    >
                      {deletingAssetId === asset.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </td>
                </tr>
              );
            })
            )}
          </tbody>
        </table>
        {state.assets.length > PAGE_SIZE && (
          <div className="mt-4 pt-4 border-t border-black/10 flex items-center justify-between text-xs text-[#524C48]">
            <span>
              Page {safeAssetPage + 1} of {assetTotalPages} ({state.assets.length} assets)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeAssetPage === 0}
                onClick={() => setAssetPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safeAssetPage + 1 >= assetTotalPages}
                onClick={() => setAssetPage((p) => Math.min(assetTotalPages - 1, p + 1))}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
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
            {isLoadingPersonalFinance && state.liabilities.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[#6B625B]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#B46927]" />
                    Loading liabilities from PostgreSQL…
                  </span>
                </td>
              </tr>
            ) : state.liabilities.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[#6B625B]">
                  No liabilities or loans recorded yet. Click &ldquo;Add Liability&rdquo; if you have loans or credit card dues to track.
                </td>
              </tr>
            ) : (
              pagedLiabilities.map((liab) => (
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
                    disabled={deletingLiabId === liab.id}
                    onClick={() => void handleDeleteLiab(liab.id)}
                    aria-label={`Delete ${liab.name}`}
                    className="p-2 rounded-lg text-[#524C48] hover:text-rose-700 hover:bg-rose-50/75 cursor-pointer ml-1 disabled:opacity-50"
                  >
                    {deletingLiabId === liab.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </td>
              </tr>
            ))
            )}
          </tbody>
        </table>
        {state.liabilities.length > PAGE_SIZE && (
          <div className="mt-4 pt-4 border-t border-black/10 flex items-center justify-between text-xs text-[#524C48]">
            <span>
              Page {safeLiabPage + 1} of {liabTotalPages} ({state.liabilities.length} liabilities)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeLiabPage === 0}
                onClick={() => setLiabPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safeLiabPage + 1 >= liabTotalPages}
                onClick={() => setLiabPage((p) => Math.min(liabTotalPages - 1, p + 1))}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Asset Modal */}
      <Modal
        open={assetModalOpen}
        onClose={() => !isSavingAsset && setAssetModalOpen(false)}
        title={editingAssetId ? 'Edit Asset Record' : 'Add New Asset'}
      >
        <form onSubmit={handleSaveAsset} className="space-y-4">
          {assetModalError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{assetModalError}</span>
            </div>
          )}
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
              disabled={isSavingAsset}
              onClick={() => setAssetModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5B546B] hover:bg-violet-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingAsset}
              className="inline-flex items-center gap-1.5 rounded-xl glass-pill-active px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSavingAsset && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSavingAsset ? 'Saving…' : editingAssetId ? 'Save Asset' : 'Add Asset'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Liability Modal */}
      <Modal
        open={liabModalOpen}
        onClose={() => !isSavingLiab && setLiabModalOpen(false)}
        title={editingLiabId ? 'Edit Liability' : 'Add Liability / Loan'}
      >
        <form onSubmit={handleSaveLiab} className="space-y-4">
          {liabModalError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{liabModalError}</span>
            </div>
          )}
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
                Original Principal (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={liabForm.originalPrincipal}
                onChange={(e) =>
                  setLiabForm((p) => ({
                    ...p,
                    originalPrincipal: Math.max(0, Number(e.target.value) || 0),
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
                max={100}
                step={0.05}
                value={liabForm.interestRate}
                onChange={(e) =>
                  setLiabForm((p) => ({ ...p, interestRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Remaining Tenure (Months)
              </label>
              <input
                type="number"
                min={0}
                value={liabForm.remainingTenureMonths}
                onChange={(e) =>
                  setLiabForm((p) => ({
                    ...p,
                    remainingTenureMonths: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Annual Interest Paid (Optional ₹)
              </label>
              <input
                type="number"
                min={0}
                value={liabForm.annualInterestPaid ?? ''}
                onChange={(e) =>
                  setLiabForm((p) => ({
                    ...p,
                    annualInterestPaid:
                      e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                placeholder="Optional"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-violet-100 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSavingLiab}
              onClick={() => setLiabModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5B546B] hover:bg-violet-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingLiab}
              className="inline-flex items-center gap-1.5 rounded-xl glass-pill-active px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSavingLiab && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSavingLiab ? 'Saving…' : editingLiabId ? 'Save Liability' : 'Add Liability'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
