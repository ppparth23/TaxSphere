import React from 'react';

interface BrandLogoProps {
  variant?: 'header' | 'capsule' | 'compact';
  className?: string;
}

/**
 * Icon-only bespoke TaxSphere geometric emblem.
 * Renders crisp intersecting orbital rings and an illuminated prism core
 * without accompanying wordmark text.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'header',
  className = '',
}) => {
  const isDarkSurface = variant === 'capsule';

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-2xl transition-transform duration-200 hover:scale-105 active:scale-95 select-none ${
        isDarkSurface
          ? 'w-10 h-10 bg-white/12 border border-white/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_20px_-6px_rgba(0,0,0,0.5)]'
          : variant === 'compact'
          ? 'w-9 h-9 bg-[#141316]/90 border border-white/55 shadow-[0_6px_16px_-4px_rgba(20,19,22,0.35)]'
          : 'w-10 h-10 bg-gradient-to-br from-[#1F1C24] via-[#141316] to-[#2C201B] border border-white/60 shadow-[0_8px_22px_-6px_rgba(20,19,22,0.42),inset_0_1px_0_rgba(255,255,255,0.28)]'
      } ${className}`}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-6 h-6"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tsOrbGold" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F9DFBA" />
            <stop offset="52%" stopColor="#D78942" />
            <stop offset="100%" stopColor="#B88EE8" />
          </linearGradient>
          <linearGradient id="tsArcFrost" x1="6" y1="28" x2="30" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#F4D3A1" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {/* Outer Orbital Ring */}
        <circle
          cx="18"
          cy="18"
          r="12.5"
          stroke="url(#tsOrbGold)"
          strokeWidth="1.75"
          strokeOpacity="0.9"
        />

        {/* Tilted Equatorial Glass Orbit */}
        <ellipse
          cx="18"
          cy="18"
          rx="13.5"
          ry="5.2"
          transform="rotate(-28 18 18)"
          stroke="url(#tsArcFrost)"
          strokeWidth="1.5"
        />

        {/* Intersecting Vertical Meridian */}
        <ellipse
          cx="18"
          cy="18"
          rx="5.4"
          ry="12.2"
          transform="rotate(22 18 18)"
          stroke="#FFFFFF"
          strokeOpacity="0.36"
          strokeWidth="1.1"
        />

        {/* Luminous Core Node */}
        <circle cx="18" cy="18" r="3.4" fill="url(#tsOrbGold)" />
        <circle cx="16.9" cy="16.9" r="1.1" fill="#FFFFFF" fillOpacity="0.85" />
      </svg>
    </span>
  );
};
