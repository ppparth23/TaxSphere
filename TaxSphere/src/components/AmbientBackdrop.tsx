import React from 'react';

/**
 * Pure multi-layered animated aurora gradient backdrop.
 * Zero external or raster background images; uses GPU-composited transforms only.
 */
export const AmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 overflow-hidden pointer-events-none z-0 select-none"
    >
      {/* Primary drifting warm amber & champagne glass aura */}
      <div className="ambient-orb ambient-orb-1" />
      {/* Secondary drifting twilight lavender & plum aura */}
      <div className="ambient-orb ambient-orb-2" />
      {/* Deep horizon rose-copper glow */}
      <div className="ambient-orb ambient-orb-3" />
      {/* Cool slate-indigo prism highlight */}
      <div className="ambient-orb ambient-orb-4" />
      {/* Subtle ultra-fine glass grain veil for gradient smoothness */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.6) 0.6px, transparent 0.6px)',
          backgroundSize: '22px 22px',
        }}
      />
    </div>
  );
};
