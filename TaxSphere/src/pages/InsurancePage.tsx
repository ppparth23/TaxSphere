import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Loader2,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { InsuranceCategory, InsurancePolicy, PremiumFrequency } from '../types/finance';
import { daysUntil, formatDateIN, formatINR, formatINRCompact } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { PersonalFinanceStatusBanner } from '../components/PersonalFinanceStatusBanner';

const INSURANCE_CATEGORIES: InsuranceCategory[] = [
  'Health Insurance',
  'Life Insurance',
  'Term Insurance',
  'Vehicle Insurance',
  'Home Insurance',
  'Other Insurance',
];

const FREQUENCIES: PremiumFrequency[] = ['Annual', 'Semi-Annual', 'Quarterly', 'Monthly'];

const EMPTY_POLICY: Omit<InsurancePolicy, 'id'> = {
  provider: '',
  policyName: '',
  policyNumber: '',
  category: 'Health Insurance',
  coverageAmount: 10_00_000,
  annualPremium: 18_000,
  paymentFrequency: 'Annual',
  startDate: '2025-04-01',
  renewalDate: '2026-12-20',
  expiryDate: '2026-12-20',
  nomineeName: '',
  nomineeRelation: 'Spouse',
  taxSection: '80D (Self)',
};

const PAGE_SIZE = 20;

export const InsurancePage: React.FC = () => {
  const {
    state,
    insuranceSummary,
    isLoadingPersonalFinance,
    personalFinanceError,
    reloadPersonalFinance,
    addInsurance,
    updateInsurance,
    deleteInsurance,
  } = useFinance();
  const [filterCat, setFilterCat] = useState<string>('All');
  const [page, setPage] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<InsurancePolicy, 'id'>>(EMPTY_POLICY);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filterCat === 'All') return state.insurance;
    return state.insurance.filter((p) => p.category === filterCat);
  }, [state.insurance, filterCat]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedPolicies = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage]
  );

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_POLICY);
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (p: InsurancePolicy) => {
    setEditingId(p.id);
    setForm({
      provider: p.provider,
      policyName: p.policyName,
      policyNumber: p.policyNumber,
      category: p.category,
      coverageAmount: p.coverageAmount,
      annualPremium: p.annualPremium,
      paymentFrequency: p.paymentFrequency,
      startDate: p.startDate,
      renewalDate: p.renewalDate,
      expiryDate: p.expiryDate,
      nomineeName: p.nomineeName,
      nomineeRelation: p.nomineeRelation,
      taxSection: p.taxSection || 'None',
    });
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.provider.trim() || !form.policyName.trim() || !form.policyNumber.trim() || !form.nomineeName.trim()) {
      setModalError('Provider, policy name, policy number, and nominee name are required.');
      return;
    }
    if (form.expiryDate < form.startDate) {
      setModalError('Expiry date cannot be earlier than start date.');
      return;
    }
    if (form.renewalDate < form.startDate) {
      setModalError('Renewal date cannot be earlier than start date.');
      return;
    }
    setIsSaving(true);
    setModalError(null);
    try {
      if (editingId) {
        await updateInsurance(editingId, form);
      } else {
        await addInsurance(form);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save insurance policy.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteInsurance(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete insurance policy.');
    } finally {
      setDeletingId(null);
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
              Insurance Protection · {state.insurance.length} Active Policies
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Insurance Management
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Track Health, Term, Life, Vehicle, and Home insurance policies, nominees, and renewal reminders.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-full glass-pill-light px-4 py-2.5 text-xs font-semibold hover:scale-[1.01] transition-transform cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Policy
        </button>
      </div>

      <PersonalFinanceStatusBanner
        isLoading={isLoadingPersonalFinance}
        loadError={personalFinanceError}
        onRetry={() => void reloadPersonalFinance()}
        actionError={actionError}
        onDismissActionError={() => setActionError(null)}
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card-lavender rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Total Insurance Coverage</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
            {formatINRCompact(insuranceSummary.totalCoverage)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1 font-mono-num">
            {formatINR(insuranceSummary.totalCoverage)} combined sum assured
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Total Annual Premium</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
            {formatINR(insuranceSummary.totalAnnualPremium)}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1 font-mono-num">
            Avg {formatINR(Math.round(insuranceSummary.totalAnnualPremium / 12))} / month
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Upcoming Renewals (90 Days)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#B46927]">
            {insuranceSummary.upcomingRenewals.length} Policies
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1">Automated due alerts active</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">80D Health Premium Tracked</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
            {formatINR(
              state.insurance
                .filter((p) => p.category === 'Health Insurance')
                .reduce((s, p) => s + p.annualPremium, 0)
            )}
          </p>
          <p className="text-[11px] text-[#6B625B] mt-1">Self + Senior Parents coverage</p>
        </div>
      </div>

      {/* Upcoming Reminders Banner */}
      {insuranceSummary.upcomingRenewals.length > 0 && (
        <section className="glass-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-3">
            <BellRing className="w-4 h-4 text-[#B46927]" />
            <h2 className="text-sm font-bold text-[#141316] font-display">
              Upcoming Premium Payments, Renewals &amp; Expirations
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {insuranceSummary.upcomingRenewals.map((pol) => {
              const d = daysUntil(pol.renewalDate);
              return (
                <div
                  key={pol.id}
                  className="rounded-2xl bg-white/85 border border-black/10 p-4 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#524C48]">{pol.category}</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          d <= 20 ? 'text-rose-700' : 'text-[#B46927]'
                        }`}
                      >
                        {d <= 0 ? 'Due Today' : `In ${d} days`}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#141316] mt-1">
                      {pol.provider} — {pol.policyName}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-black/8">
                    <span className="text-[#524C48] font-mono-num">
                      Renewal: {formatDateIN(pol.renewalDate)}
                    </span>
                    <span className="font-mono-num font-bold text-[#141316]">
                      {formatINR(pol.annualPremium)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Tabs + Policy Cards Grid */}
      <div className="space-y-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {['All', ...INSURANCE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setFilterCat(cat);
                setPage(0);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterCat === cat
                  ? 'glass-pill-light text-[#141316]'
                  : 'glass-capsule-dark text-white/80 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pagedPolicies.map((pol) => {
            const renewDays = daysUntil(pol.renewalDate);
            return (
              <div key={pol.id} className="glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#B46927]">
                        {pol.category}
                        {pol.taxSection && pol.taxSection !== 'None' ? ` · ${pol.taxSection}` : ''}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-[#141316] font-display">
                        {pol.provider} — {pol.policyName}
                      </h3>
                      <p className="text-xs text-[#6B625B] font-mono-num mt-0.5">
                        Policy No: {pol.policyNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(pol)}
                        aria-label={`Edit ${pol.policyName}`}
                        className="p-1.5 rounded-lg text-[#524C48] hover:text-[#141316] hover:bg-black/5 cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === pol.id}
                        onClick={() => void handleDelete(pol.id)}
                        aria-label={`Delete ${pol.policyName}`}
                        className="p-1.5 rounded-lg text-[#524C48] hover:text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {deletingId === pol.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 pt-4 border-t border-black/10">
                    <div>
                      <p className="text-[11px] text-[#6B625B]">Sum Assured / Coverage</p>
                      <p className="text-base font-bold font-mono-num text-[#141316] mt-0.5">
                        {formatINR(pol.coverageAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6B625B]">
                        Annual Premium ({pol.paymentFrequency})
                      </p>
                      <p className="text-base font-bold font-mono-num text-[#141316] mt-0.5">
                        {formatINR(pol.annualPremium)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-black/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#524C48]">
                  <div>
                    <span className="block text-[#8A829C]">Start</span>
                    <span className="font-mono-num font-medium text-[#181523]">
                      {formatDateIN(pol.startDate)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#8A829C]">Renewal</span>
                    <span
                      className={`font-mono-num font-semibold ${
                        renewDays <= 30 ? 'text-amber-700' : 'text-[#181523]'
                      }`}
                    >
                      {formatDateIN(pol.renewalDate)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#8A829C]">Expiry</span>
                    <span className="font-mono-num font-medium text-[#181523]">
                      {formatDateIN(pol.expiryDate)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#8A829C]">Nominee</span>
                    <span className="font-medium text-[#181523]">
                      {pol.nomineeName} ({pol.nomineeRelation})
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {isLoadingPersonalFinance && filtered.length === 0 && (
            <div className="md:col-span-2 glass-card rounded-3xl p-10 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#B46927] mx-auto mb-2" />
              <p className="text-xs text-[#524C48]">Loading insurance policies from PostgreSQL…</p>
            </div>
          )}

          {!isLoadingPersonalFinance && filtered.length === 0 && (
            <div className="md:col-span-2 glass-card rounded-3xl p-10 text-center">
              <Shield className="w-8 h-8 text-violet-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#181523]">No policies in this category</p>
              <p className="text-xs text-[#6B6280] mt-1">
                Add a policy to track coverage, premiums, nominees, and tax benefits.
              </p>
            </div>
          )}
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="glass-card rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-[#524C48]">
            <span>
              Page {safePage + 1} of {totalPages} ({filtered.length} policies)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safePage + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Policy Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !isSaving && setModalOpen(false)}
        title={editingId ? 'Edit Insurance Policy' : 'Add Insurance Policy'}
        subtitle="Track renewal reminders, coverage limits, and Section 80D/80C eligibility."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {modalError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Provider</label>
              <input
                type="text"
                required
                value={form.provider}
                onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
                placeholder="e.g. HDFC ERGO"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Policy Name</label>
              <input
                type="text"
                required
                value={form.policyName}
                onChange={(e) => setForm((p) => ({ ...p, policyName: e.target.value }))}
                placeholder="e.g. Optima Secure"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Policy Number</label>
              <input
                type="text"
                required
                value={form.policyNumber}
                onChange={(e) => setForm((p) => ({ ...p, policyNumber: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as InsuranceCategory }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              >
                {INSURANCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Coverage Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.coverageAmount}
                onChange={(e) =>
                  setForm((p) => ({ ...p, coverageAmount: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Annual Premium (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.annualPremium}
                onChange={(e) =>
                  setForm((p) => ({ ...p, annualPremium: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">
                Payment Frequency
              </label>
              <select
                value={form.paymentFrequency}
                onChange={(e) =>
                  setForm((p) => ({ ...p, paymentFrequency: e.target.value as PremiumFrequency }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Tax Section</label>
              <select
                value={form.taxSection || 'None'}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    taxSection: e.target.value as InsurancePolicy['taxSection'],
                  }))
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              >
                <option value="None">None</option>
                <option value="80D (Self)">Section 80D (Self &amp; Family)</option>
                <option value="80D (Parents)">Section 80D (Parents)</option>
                <option value="80C">Section 80C (Life/Term)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Start Date</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Renewal Date</label>
              <input
                type="date"
                required
                value={form.renewalDate}
                onChange={(e) => setForm((p) => ({ ...p, renewalDate: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Expiry Date</label>
              <input
                type="date"
                required
                value={form.expiryDate}
                onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))}
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Nominee Name</label>
              <input
                type="text"
                required
                value={form.nomineeName}
                onChange={(e) => setForm((p) => ({ ...p, nomineeName: e.target.value }))}
                placeholder="e.g. Meera Sharma"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3D3650] mb-1">Nominee Relation</label>
              <input
                type="text"
                required
                value={form.nomineeRelation}
                onChange={(e) => setForm((p) => ({ ...p, nomineeRelation: e.target.value }))}
                placeholder="e.g. Spouse, Parent, Child"
                className="w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#6B6280] pt-1">
            <CalendarClock className="w-4 h-4 text-violet-700" />
            <span>Renewal reminders automatically surface 90 days prior to the renewal date.</span>
          </div>

          <div className="pt-3 border-t border-violet-100 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#5B546B] hover:bg-violet-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl glass-pill-active px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSaving ? 'Saving…' : editingId ? 'Save Policy' : 'Add Policy'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
