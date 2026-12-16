import React from 'react';
import { AlertCircle, Loader2, RefreshCw, X } from 'lucide-react';

interface PersonalFinanceStatusBannerProps {
  isLoading: boolean;
  loadError: string | null;
  onRetry: () => void;
  actionError?: string | null;
  onDismissActionError?: () => void;
}

export const PersonalFinanceStatusBanner: React.FC<PersonalFinanceStatusBannerProps> = ({
  isLoading,
  loadError,
  onRetry,
  actionError,
  onDismissActionError,
}) => {
  if (!isLoading && !loadError && !actionError) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {isLoading && (
        <div
          role="status"
          className="rounded-2xl glass-card px-4 py-3 flex items-center gap-2.5 text-xs text-[#3E3936]"
        >
          <Loader2 className="w-4 h-4 animate-spin text-[#B46927] shrink-0" />
          <span>Syncing your records from PostgreSQL…</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50/95 border border-rose-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Could not load records from PostgreSQL</p>
              <p className="text-rose-800 mt-0.5">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-rose-100 border border-rose-300 px-3.5 py-1.5 text-xs font-semibold text-rose-900 cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50/95 border border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
          {onDismissActionError && (
            <button
              type="button"
              onClick={onDismissActionError}
              aria-label="Dismiss error"
              className="p-1 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
