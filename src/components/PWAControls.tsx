import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-full glass-pill-active text-white font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        Install TaxSphere
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-full glass-pill-light font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-xs'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl bg-[#FAF8F5] p-6 shadow-2xl border border-white/70">
              <h3 className="text-lg font-bold text-[#141316]">Install TaxSphere on iOS</h3>
              <p className="mt-2 text-sm text-[#524C48] leading-relaxed">
                1. Tap the <strong>Share</strong> button in your Safari toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-full glass-pill-active py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 xl:bottom-4 left-3 sm:left-4 z-50 flex items-center gap-2 rounded-2xl bg-amber-600/95 backdrop-blur-md border border-white/30 px-3.5 py-2 text-xs font-medium text-white shadow-lg no-print"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Local financial data remains available.</span>
    </div>
  );
};
