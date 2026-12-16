import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  FinancialYear,
  PaymentMethod,
  TransactionCategory,
  TransactionRecord,
  TransactionStatus,
} from '../types/finance';
import { PagedResponse } from '../services/api';
import { formatDateIN, formatINR } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { PersonalFinanceStatusBanner } from '../components/PersonalFinanceStatusBanner';
import { SPRING_SNAPPY, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';

const CATEGORIES: TransactionCategory[] = [
  'Salary Credit',
  'Bonus & Incentive',
  'Other Income',
  'Household Expenses',
  'Investments',
  'Insurance',
  'Tax Payments',
  'Loan Repayments',
  'Savings Transfer',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Transfer (NEFT)',
  'UPI',
  'Auto-Debit (ECS)',
  'Credit Card',
  'NetBanking',
  'Direct Payroll',
];

const STATUSES: TransactionStatus[] = ['Completed', 'Pending', 'Scheduled'];

const EMPTY_TXN: Omit<TransactionRecord, 'id'> = {
  date: '2026-11-18',
  description: '',
  category: 'Household Expenses',
  type: 'Debit',
  amount: 2_500,
  paymentMethod: 'UPI',
  status: 'Completed',
  financialYear: 'FY 2025-26',
};

const PAGE_SIZE = 20;

export const TransactionsPage: React.FC = () => {
  const {
    state,
    session,
    isLoadingPersonalFinance,
    personalFinanceError,
    reloadPersonalFinance,
    loadTransactionsPage,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useFinance();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Credit' | 'Debit'>('All');
  const [fyFilter, setFyFilter] = useState<'All' | FinancialYear>('All');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);

  const [pagedData, setPagedData] = useState<PagedResponse<TransactionRecord>>({
    items: [],
    page: 0,
    size: PAGE_SIZE,
    totalElements: 0,
    totalPages: 0,
    hasNext: false,
  });
  const [isFetchingPage, setIsFetchingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<TransactionRecord, 'id'>>(EMPTY_TXN);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const fetchCurrentPage = useCallback(async () => {
    if (!session.signedIn) return;
    setIsFetchingPage(true);
    setPageError(null);
    try {
      const res = await loadTransactionsPage({
        category: categoryFilter,
        type: typeFilter,
        financialYear: fyFilter === 'All' ? undefined : fyFilter,
        query: debouncedQuery || undefined,
        sortBy,
        sortDir,
        page,
        size: PAGE_SIZE,
      });
      setPagedData(res);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to load transactions page.');
    } finally {
      setIsFetchingPage(false);
    }
  }, [
    session.signedIn,
    loadTransactionsPage,
    categoryFilter,
    typeFilter,
    fyFilter,
    debouncedQuery,
    sortBy,
    sortDir,
    page,
  ]);

  useEffect(() => {
    void fetchCurrentPage();
  }, [fetchCurrentPage]);

  const filtered = pagedData.items;

  const toggleSort = (col: 'date' | 'amount') => {
    setPage(0);
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_TXN, financialYear: state.selectedFY });
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (t: TransactionRecord) => {
    setEditingId(t.id);
    setForm({
      date: t.date,
      description: t.description,
      category: t.category,
      type: t.type,
      amount: t.amount,
      paymentMethod: t.paymentMethod,
      status: t.status,
      financialYear: t.financialYear,
    });
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) {
      setModalError('Description is required.');
      return;
    }
    if (form.amount <= 0) {
      setModalError('Transaction amount must be positive.');
      return;
    }
    setIsSaving(true);
    setModalError(null);
    try {
      if (editingId) await updateTransaction(editingId, form);
      else await addTransaction(form);
      setModalOpen(false);
      await fetchCurrentPage();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteTransaction(id);
      if (filtered.length === 1 && page > 0) {
        setPage((p) => Math.max(0, p - 1));
      } else {
        await fetchCurrentPage();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete transaction.');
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
              {state.persona === 'corporate' ? 'Corporate Cashflow Ledger' : 'Personal Cashflow Ledger'} · {pagedData.totalElements} matching records
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Transactions
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Search, filter, sort, and manage credits, SIPs, EMIs, insurance premiums, and tax challans.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-4 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Transaction
        </button>
      </div>

      <PersonalFinanceStatusBanner
        isLoading={isFetchingPage || isLoadingPersonalFinance}
        loadError={pageError || personalFinanceError}
        onRetry={() => {
          void reloadPersonalFinance();
          void fetchCurrentPage();
        }}
        actionError={actionError}
        onDismissActionError={() => setActionError(null)}
      />

      {/* Filter & Search Bar */}
      <div className="glass-card rounded-2xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B625B] absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by transaction description..."
            className="w-full min-h-[42px] rounded-full glass-subcard pl-10 pr-4 py-2 text-xs text-[#141316] focus:outline-none focus:ring-2 focus:ring-black/20 focus:bg-white/90"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={fyFilter}
            onChange={(e) => {
              setFyFilter(e.target.value as 'All' | FinancialYear);
              setPage(0);
            }}
            aria-label="Filter by financial year"
            className="min-h-[40px] rounded-full glass-subcard px-3.5 py-2 text-xs font-medium text-[#141316]"
          >
            <option value="All">All FYs</option>
            <option value="FY 2025-26">FY 2025-26</option>
            <option value="FY 2024-25">FY 2024-25</option>
            <option value="FY 2023-24">FY 2023-24</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by category"
            className="min-h-[40px] rounded-full glass-subcard px-3.5 py-2 text-xs font-medium text-[#141316]"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center p-1 glass-subcard rounded-full">
            {(['All', 'Credit', 'Debit'] as const).map((t) => {
              const active = typeFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setPage(0);
                  }}
                  className={`relative px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-[#524C48] hover:text-[#141316]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="txnTypePill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full glass-pill-active"
                    />
                  )}
                  <span className="relative z-10">{t}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Smartphone Glass Card List (< sm) */}
      <div className="sm:hidden space-y-2.5">
        {isFetchingPage && filtered.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center text-xs text-[#524C48] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#B46927]" />
            <span>Loading transactions…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center text-xs text-[#524C48]">
            {debouncedQuery || categoryFilter !== 'All' || typeFilter !== 'All' || fyFilter !== 'All'
              ? 'No transactions match your search or filters.'
              : 'No transactions recorded yet. Click "Add Transaction" to create one.'}
          </div>
        ) : (
          <StaggerGrid className="space-y-2.5" stagger={0.025}>
            {filtered.map((t) => (
              <StaggerItem key={t.id} className="glass-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#141316] truncate">{t.description}</p>
                    <p className="text-[11px] text-[#524C48] mt-0.5">
                      {t.category} · {t.paymentMethod}
                    </p>
                  </div>
                  <p
                    className={`font-mono-num text-sm font-bold whitespace-nowrap shrink-0 ${
                      t.type === 'Credit' ? 'text-emerald-800' : 'text-[#141316]'
                    }`}
                  >
                    {t.type === 'Credit' ? '+' : '−'}
                    {formatINR(t.amount)}
                  </p>
                </div>

                <div className="pt-2 border-t border-black/8 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 text-[#6B625B]">
                    <span className="font-mono-num">{formatDateIN(t.date)}</span>
                    <span>·</span>
                    <span
                      className={
                        t.status === 'Completed'
                          ? 'text-emerald-800 font-semibold'
                          : t.status === 'Pending'
                          ? 'text-amber-800 font-semibold'
                          : 'text-[#B46927] font-semibold'
                      }
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      aria-label={`Edit ${t.description}`}
                      className="w-9 h-9 rounded-xl glass-subcard flex items-center justify-center text-[#141316] cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === t.id}
                      onClick={() => void handleDelete(t.id)}
                      aria-label={`Delete ${t.description}`}
                      className="w-9 h-9 rounded-xl glass-subcard flex items-center justify-center text-rose-700 cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === t.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </div>

      {/* Desktop & Tablet Ledger Table */}
      <div className="hidden sm:block glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-black/10 text-[11px] font-semibold text-[#6B625B]">
              <th className="py-3 pr-4">
                <button
                  type="button"
                  onClick={() => toggleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-[#141316] cursor-pointer"
                >
                  Date
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3">Description</th>
              <th className="py-3 px-3">Category</th>
              <th className="py-3 px-3">Type</th>
              <th className="py-3 px-3">Payment Method</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('amount')}
                  className="inline-flex items-center gap-1 hover:text-[#141316] cursor-pointer"
                >
                  Amount
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 pl-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/8">
            {isFetchingPage && filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-[#6B625B]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#B46927]" />
                    Loading transactions from PostgreSQL…
                  </span>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-[#6B625B]">
                  {debouncedQuery || categoryFilter !== 'All' || typeFilter !== 'All' || fyFilter !== 'All'
                    ? 'No transactions match your search or filters.'
                    : 'No transactions recorded yet. Click "Add Transaction" to create one.'}
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr key={t.id} className="hover:bg-white/45 transition-colors">
                  <td className="py-3.5 pr-4 font-mono-num text-xs text-[#524C48] whitespace-nowrap">
                    {formatDateIN(t.date)}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[#141316]">{t.description}</td>
                  <td className="py-3.5 px-3 text-xs text-[#524C48]">{t.category}</td>
                  <td className="py-3.5 px-3 text-xs font-medium text-[#3E3936]">{t.type}</td>
                  <td className="py-3.5 px-3 text-xs text-[#524C48]">{t.paymentMethod}</td>
                  <td className="py-3.5 px-3 text-xs font-medium">
                    <span
                      className={
                        t.status === 'Completed'
                          ? 'text-emerald-800'
                          : t.status === 'Pending'
                          ? 'text-amber-800'
                          : 'text-[#B46927]'
                      }
                    >
                      {t.status}
                    </span>
                  </td>
                  <td
                    className={`py-3.5 px-3 text-right font-mono-num font-bold whitespace-nowrap ${
                      t.type === 'Credit' ? 'text-emerald-800' : 'text-[#141316]'
                    }`}
                  >
                    {t.type === 'Credit' ? '+' : '−'}
                    {formatINR(t.amount)}
                  </td>
                  <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      aria-label={`Edit ${t.description}`}
                      className="p-2 rounded-lg text-[#524C48] hover:text-[#141316] hover:bg-white/60 cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === t.id}
                      onClick={() => void handleDelete(t.id)}
                      aria-label={`Delete ${t.description}`}
                      className="p-2 rounded-lg text-[#524C48] hover:text-rose-700 hover:bg-rose-50/70 cursor-pointer ml-1 disabled:opacity-50"
                    >
                      {deletingId === t.id ? (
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
      </div>

      {/* Server-Backed Pagination Bar */}
      {pagedData.totalElements > 0 && (
        <div className="glass-card rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#524C48]">
          <span>
            Showing page <span className="font-mono-num font-semibold text-[#141316]">{pagedData.page + 1}</span> of{' '}
            <span className="font-mono-num font-semibold text-[#141316]">{Math.max(1, pagedData.totalPages)}</span> ·{' '}
            <span className="font-mono-num">{pagedData.totalElements}</span> total records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || isFetchingPage}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3.5 py-1.5 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={!pagedData.hasNext || isFetchingPage}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3.5 py-1.5 font-semibold hover:bg-black/5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Transaction Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !isSaving && setModalOpen(false)}
        title={editingId ? 'Edit Transaction' : 'Add Transaction'}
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
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Description</label>
              <input
                type="text"
                required
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="e.g. Monthly PPF Contribution"
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Amount (₹)</label>
              <input
                type="number"
                min={1}
                required
                value={form.amount}
                onChange={(e) =>
                  setForm((p) => ({ ...p, amount: Math.max(1, Number(e.target.value) || 0) }))
                }
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm((p) => ({ ...p, type: e.target.value as 'Credit' | 'Debit' }))
                }
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              >
                <option value="Debit">Debit</option>
                <option value="Credit">Credit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as TransactionCategory }))
                }
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                Payment Method
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((p) => ({ ...p, paymentMethod: e.target.value as PaymentMethod }))
                }
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value as TransactionStatus }))
                }
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                Financial Year
              </label>
              <select
                value={form.financialYear}
                onChange={(e) =>
                  setForm((p) => ({ ...p, financialYear: e.target.value as FinancialYear }))
                }
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
              >
                <option value="FY 2025-26">FY 2025-26</option>
                <option value="FY 2024-25">FY 2024-25</option>
                <option value="FY 2023-24">FY 2023-24</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-black/10 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setModalOpen(false)}
              className="rounded-full px-4 py-2.5 text-xs font-semibold text-[#524C48] hover:bg-black/5 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-5 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSaving ? 'Saving…' : editingId ? 'Save Transaction' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
