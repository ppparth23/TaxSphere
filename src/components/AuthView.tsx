import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Check,
  Copy,
  Globe,
  Lock,
  Mail,
  RefreshCw,
  User,
  Zap,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { DEMO_ACCOUNTS, resolveDemoPersonaByEmail, VISUAL_ASSETS } from '../data/demoData';
import { AccountPersona } from '../types/finance';
import { BrandLogo } from './BrandLogo';
import { AmbientBackdrop } from './AmbientBackdrop';
import { EASE_PREMIUM, SPRING_SNAPPY } from './MotionPrimitives';

export const AuthView: React.FC = () => {
  const { signInUser } = useFinance();

  const [track, setTrack] = useState<'personal' | 'corporate'>('personal');
  const [personalSubRole, setPersonalSubRole] = useState<'individual' | 'gig'>('individual');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const activePersona: AccountPersona = track === 'corporate' ? 'corporate' : personalSubRole;
  const activeDemo =
    DEMO_ACCOUNTS.find((a) => a.persona === activePersona) ?? DEMO_ACCOUNTS[0];

  const [fullName, setFullName] = useState(activeDemo.userName);
  const [email, setEmail] = useState(activeDemo.email);
  const [password, setPassword] = useState(activeDemo.password);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectPersona = (nextPersona: AccountPersona) => {
    const target = DEMO_ACCOUNTS.find((a) => a.persona === nextPersona) ?? DEMO_ACCOUNTS[0];
    if (nextPersona === 'corporate') {
      setTrack('corporate');
    } else {
      setTrack('personal');
      setPersonalSubRole(nextPersona);
    }
    setEmail(target.email);
    setPassword(target.password);
    setFullName(target.userName);
    setError(null);
  };

  const handleCopyEmail = (val: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(val);
      setCopiedEmail(val);
      setTimeout(() => setCopiedEmail(null), 1600);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (authMode === 'register' && fullName.trim().length < 2) {
      setError('Please enter your full name or organization name.');
      return;
    }
    if (password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError(null);

    const matchedDemoPersona = resolveDemoPersonaByEmail(email);
    const resolvedPersona = matchedDemoPersona ?? activePersona;
    const demoAccount = DEMO_ACCOUNTS.find((a) => a.persona === resolvedPersona);

    signInUser({
      persona: resolvedPersona,
      fullName:
        authMode === 'register'
          ? fullName.trim()
          : matchedDemoPersona && demoAccount
          ? demoAccount.userName
          : fullName.trim() || activeDemo.userName,
      email: email.trim(),
      isDemoAccount: Boolean(matchedDemoPersona),
    });
  };

  const handleInstantDemoLaunch = (persona: AccountPersona) => {
    const target = DEMO_ACCOUNTS.find((a) => a.persona === persona) ?? DEMO_ACCOUNTS[0];
    signInUser({
      persona: target.persona,
      fullName: target.userName,
      email: target.email,
      isDemoAccount: true,
    });
  };

  return (
    <div className="min-h-screen taxsphere-canvas flex flex-col justify-between px-3 sm:px-6 lg:px-10 py-3.5 sm:py-6 relative">
      <AmbientBackdrop />

      {/* TOP FLOATING SMOKED-GLASS PILL BAR (Logo-only emblem above, responsive on phones) */}
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_PREMIUM }}
        className="relative z-10 w-full max-w-[1160px] mx-auto"
      >
        <div className="glass-capsule-dark rounded-full px-3 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-4 sm:gap-6">
            {/* Pure Logo Emblem Only — No TaxSphere wordmark text above */}
            <BrandLogo variant="capsule" className="!w-9 !h-9 !rounded-full" />

            <nav aria-label="Portal Tracks" className="hidden md:flex items-center gap-2 text-xs font-medium text-white/80">
              {[
                { label: 'Personal', active: track === 'personal', onClick: () => selectPersona(personalSubRole) },
                { label: 'Corporate', active: track === 'corporate', onClick: () => selectPersona('corporate') },
                { label: 'Gig · 44ADA', active: activePersona === 'gig', onClick: () => selectPersona('gig') },
                { label: 'Salaried · ITR', active: activePersona === 'individual', onClick: () => selectPersona('individual') },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className={`relative px-3 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    item.active ? 'text-white font-semibold' : 'text-white/75 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Mobile Quick Switch Pills */}
          <div className="flex md:hidden items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15">
            <button
              type="button"
              onClick={() => selectPersona(personalSubRole)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                track === 'personal' ? 'bg-white text-[#141316]' : 'text-white/80'
              }`}
            >
              Personal
            </button>
            <button
              type="button"
              onClick={() => selectPersona('corporate')}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                track === 'corporate' ? 'bg-white text-[#141316]' : 'text-white/80'
              }`}
            >
              Corporate
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] text-white/85 whitespace-nowrap">
            <Globe className="w-4 h-4 text-white/75 hidden sm:block" />
            <div className="text-right leading-tight">
              <p className="font-semibold tracking-wide text-white text-[10px] sm:text-[11px]">INDIA SUITE</p>
              <p className="text-[10px] text-white/65 font-mono-num">FY 2025-26</p>
            </div>
          </div>
        </div>
      </motion.header>

      {/* CENTRAL SPATIAL FROSTED-GLASS HERO FRAME */}
      <motion.main
        initial={{ opacity: 0, y: 18, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, delay: 0.06, ease: EASE_PREMIUM }}
        className="relative z-10 w-full max-w-[1160px] mx-auto my-4 sm:my-5"
      >
        <div className="glass-frame-hero rounded-[28px] sm:rounded-[34px] p-4 sm:p-7 lg:p-8 text-[#141316]">
          {/* Editorial Top Spec Strip */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 sm:gap-5 pb-5 sm:pb-6">
            <div className="flex items-start gap-3.5 sm:gap-7">
              <div className="pt-0.5 hidden sm:block">
                <BrandLogo variant="header" />
              </div>

              {/* Ultra-Bold Tall Condensed Index Numeral (Antonio) */}
              <div className="flex items-start gap-4 sm:gap-6">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={activeDemo.indexCode}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                    className="font-condensed text-5xl sm:text-7xl font-bold leading-[0.86] text-[#141316] select-none"
                    aria-hidden="true"
                  >
                    {activeDemo.indexCode}
                  </motion.span>
                </AnimatePresence>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-[11px] leading-snug max-w-xl">
                  <div>
                    <p className="font-bold tracking-wider uppercase text-[#141316]">
                      {track === 'personal' ? 'PERSONAL TAX PORTAL' : 'CORPORATE FINANCE PORTAL'}
                    </p>
                    <p className="text-[#3C3734] mt-0.5 font-medium">{activeDemo.label}</p>
                    <p className="text-[#56504C] mt-0.5 sm:mt-1">{activeDemo.tagline}</p>
                  </div>
                  <div className="hidden sm:block">
                    <p className="font-bold tracking-wider uppercase text-[#141316]">
                      ENGINE CAPABILITIES
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[#3C3734]">
                      {activeDemo.highlights.map((h) => (
                        <li key={h}>· {h}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Top-Right Animated Mode Switcher & Launch Button */}
            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0 self-stretch sm:self-start">
              <div className="flex items-center p-1 rounded-full glass-subcard">
                {(['login', 'register'] as const).map((mode) => {
                  const isActive = authMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setAuthMode(mode);
                        setError(null);
                      }}
                      className={`relative px-4 py-1.5 min-h-[36px] rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isActive ? 'text-white' : 'text-[#3C3734] hover:text-[#141316]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="authModePill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-full glass-pill-active"
                        />
                      )}
                      <span className="relative z-10">
                        {mode === 'login' ? 'Log in' : 'Sign up'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => handleInstantDemoLaunch(activePersona)}
                title="Instant Demo Launch"
                aria-label="Enter selected demo workspace"
                className="w-10.5 h-10.5 rounded-full glass-pill-active text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" />
              </motion.button>
            </div>
          </div>

          {/* ASYMMETRIC 2-COLUMN BENTO INSIDE MAIN FROSTED FRAME */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* LEFT COLUMN: 01 PERSONAL (Individual + Gig Worker) & 02 CORPORATE SELECTOR */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3.5 sm:gap-4">
              <div className="space-y-3">
                {/* 01 PERSONAL TRACK */}
                <motion.div
                  layout
                  className={`rounded-3xl p-4 sm:p-5 transition-all border backdrop-blur-xl ${
                    track === 'personal'
                      ? 'bg-white/75 border-white/90 shadow-lg'
                      : 'bg-white/40 border-white/45 hover:bg-white/58'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectPersona(personalSubRole)}
                    className="w-full text-left flex items-center justify-between gap-3 cursor-pointer min-h-[44px]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-condensed text-3xl font-bold leading-none text-[#141316]">
                        01
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#141316]">Personal Account</p>
                        <p className="text-[11px] text-[#524C48]">
                          Choose Individual or Gig Worker workspace
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        track === 'personal'
                          ? 'bg-[#141316] text-white'
                          : 'bg-black/10 text-[#141316]'
                      }`}
                    >
                      <User className="w-4 h-4" />
                    </span>
                  </button>

                  {/* TWO SUB-OPTIONS INSIDE PERSONAL: INDIVIDUAL & GIG WORKER */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => selectPersona('individual')}
                      className={`rounded-2xl p-3 text-left transition-all cursor-pointer border min-h-[82px] ${
                        activePersona === 'individual'
                          ? 'glass-pill-active text-white border-transparent'
                          : 'glass-subcard text-[#141316] hover:bg-white/85'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Briefcase className="w-4 h-4 opacity-85" />
                        <span className="font-condensed text-sm tracking-wide opacity-75">01A</span>
                      </div>
                      <p className="mt-2 text-xs font-bold">Salaried Individual</p>
                      <p
                        className={`text-[10px] mt-0.5 leading-snug ${
                          activePersona === 'individual' ? 'text-white/75' : 'text-[#5A5450]'
                        }`}
                      >
                        CTC, HRA, Form 16 &amp; ITR-1/2
                      </p>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => selectPersona('gig')}
                      className={`rounded-2xl p-3 text-left transition-all cursor-pointer border min-h-[82px] ${
                        activePersona === 'gig'
                          ? 'glass-pill-active text-white border-transparent'
                          : 'glass-subcard text-[#141316] hover:bg-white/85'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Zap className="w-4 h-4 opacity-85" />
                        <span className="font-condensed text-sm tracking-wide opacity-75">01B</span>
                      </div>
                      <p className="mt-2 text-xs font-bold">Gig Worker</p>
                      <p
                        className={`text-[10px] mt-0.5 leading-snug ${
                          activePersona === 'gig' ? 'text-white/75' : 'text-[#5A5450]'
                        }`}
                      >
                        44ADA 50%, 194J &amp; GST ₹20L
                      </p>
                    </motion.button>
                  </div>
                </motion.div>

                {/* 02 CORPORATE TRACK */}
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => selectPersona('corporate')}
                  className={`w-full rounded-3xl p-4 sm:p-5 text-left transition-all cursor-pointer border backdrop-blur-xl min-h-[68px] ${
                    track === 'corporate'
                      ? 'glass-pill-active text-white border-white/25'
                      : 'bg-white/52 text-[#141316] border-white/65 hover:bg-white/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-condensed text-3xl font-bold leading-none">02</span>
                      <div>
                        <p className="text-sm font-bold">Corporate Login</p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            track === 'corporate' ? 'text-white/75' : 'text-[#524C48]'
                          }`}
                        >
                          Sec 115BAA, Payroll TDS 192, GST ITC &amp; ROC
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        track === 'corporate'
                          ? 'bg-white text-[#141316]'
                          : 'bg-black/10 text-[#141316]'
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                    </span>
                  </div>
                </motion.button>
              </div>

              {/* ALL 3 DEMO LOGIN CREDENTIALS DIRECTORY */}
              <div className="rounded-3xl glass-card p-3.5 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#141316]">
                    Demo Login Emails (All 3 Roles)
                  </p>
                  <button
                    type="button"
                    onClick={() => selectPersona(activePersona)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#524C48] hover:text-[#141316] cursor-pointer min-h-[32px] px-1.5"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Auto-fill
                  </button>
                </div>

                <div className="space-y-1.5">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const isSelected = acc.persona === activePersona;
                    return (
                      <div
                        key={acc.persona}
                        className={`rounded-2xl px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2 transition-all border ${
                          isSelected
                            ? 'bg-[#141316]/8 border-[#141316]/25 shadow-xs'
                            : 'glass-subcard hover:bg-white/85'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectPersona(acc.persona)}
                          className="text-left min-w-0 flex-1 cursor-pointer py-0.5"
                        >
                          <p className="text-[11px] font-bold text-[#141316] truncate">
                            {acc.indexCode} · {acc.label}
                          </p>
                          <p className="text-[11px] font-mono-num text-[#4A4440] truncate">
                            {acc.email} <span className="text-[#7A726D]">· {acc.password}</span>
                          </p>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyEmail(acc.email)}
                            title="Copy demo email"
                            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/10 text-[#524C48] cursor-pointer"
                          >
                            {copiedEmail === acc.email ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => handleInstantDemoLaunch(acc.persona)}
                            className="px-3 py-1.5 min-h-[32px] rounded-full glass-pill-active text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Enter
                          </motion.button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: CENTERPIECE GLASS-ORB VISUAL + SIGN IN FORM */}
            <div className="lg:col-span-7 relative rounded-[26px] overflow-hidden border border-white/70 min-h-[380px] sm:min-h-[460px] flex flex-col justify-between p-4 sm:p-6 shadow-xl">
              <AnimatePresence mode="wait">
                <motion.img
                  key={activeDemo.orbImage}
                  src={activeDemo.orbImage}
                  alt={`${activeDemo.label} spatial glass sphere visual`}
                  referrerPolicy="no-referrer"
                  initial={{ opacity: 0.4, scale: 1.04 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.4 }}
                  transition={{ duration: 0.45, ease: EASE_PREMIUM }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </AnimatePresence>
              {/* Measured Contrast Scrim for Crisp Legibility */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#121015]/88 via-[#1A161A]/32 to-[#141316]/35" />

              {/* Top Overlay Inside Orb Frame */}
              <div className="relative z-10 flex items-start justify-between gap-4 text-white">
                <div>
                  <span className="font-condensed text-3xl font-bold leading-none">
                    {activeDemo.indexCode}
                  </span>
                  <p className="text-[11px] uppercase tracking-widest text-white/85 font-semibold mt-0.5">
                    {activeDemo.label}
                  </p>
                </div>
                <div className="text-right text-[11px] text-white/85 max-w-[200px] sm:max-w-[240px]">
                  <p className="font-semibold text-white truncate">{activeDemo.userName}</p>
                  <p className="text-white/75 truncate">{activeDemo.entityLine}</p>
                </div>
              </div>

              {/* Frosted Glass Credential Form Overlay */}
              <form
                onSubmit={handleSubmit}
                className="relative z-10 mt-6 sm:mt-auto rounded-3xl glass-card p-4 sm:p-5 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h1 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                      {authMode === 'login'
                        ? `Sign in as ${activeDemo.label}`
                        : `Create ${activeDemo.label} Account`}
                    </h1>
                    <p className="text-xs text-[#524C48]">
                      Use the pre-filled demo credentials or enter your own email.
                    </p>
                  </div>
                </div>

                {authMode === 'register' && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3C3734] mb-1">
                      {track === 'corporate' ? 'Organization / CFO Name' : 'Full Name'}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#6B645F] absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={track === 'corporate' ? 'Acme Systems Pvt. Ltd.' : 'Priya Nair'}
                        className="w-full min-h-[42px] rounded-xl glass-subcard pl-10 pr-3.5 py-2 text-sm text-[#141316] focus:outline-none focus:ring-2 focus:ring-[#141316]/25 focus:bg-white/95"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3C3734] mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6B645F] absolute left-3.5 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl glass-subcard pl-10 pr-3.5 py-2 text-xs font-mono-num text-[#141316] focus:outline-none focus:ring-2 focus:ring-[#141316]/25 focus:bg-white/95"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3C3734] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B645F] absolute left-3.5 top-3" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl glass-subcard pl-10 pr-3.5 py-2 text-xs font-mono-num text-[#141316] focus:outline-none focus:ring-2 focus:ring-[#141316]/25 focus:bg-white/95"
                      />
                    </div>
                  </div>
                </div>

                {error && (
                  <p className="text-xs font-medium text-rose-800 bg-rose-50/90 border border-rose-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-[#524C48]">
                    Local session · Demo data clearly labeled · AI server-protected
                  </p>
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full glass-pill-active text-white px-6 py-2.5 text-xs font-semibold shadow-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {authMode === 'login' ? 'Enter Workspace' : 'Create & Launch'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </motion.button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </motion.main>

      {/* BOTTOM FLOATING SMOKED-GLASS CAPSULE BAR */}
      <motion.footer
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.12, ease: EASE_PREMIUM }}
        className="relative z-10 w-full max-w-[1160px] mx-auto pb-safe"
      >
        <div className="glass-capsule-dark rounded-[26px] sm:rounded-full px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3 sm:gap-4 text-white">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img
              src={VISUAL_ASSETS.orbCorporate}
              alt="Spatial glass orb emblem"
              referrerPolicy="no-referrer"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border border-white/40 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-condensed text-base sm:text-2xl tracking-wide leading-tight text-white truncate">
                MULTI-PERSONA FY 25-26 ↗
              </p>
              <p className="text-[11px] text-white/70 truncate">
                Personal Individual · Gig Worker 44ADA · Corporate 115BAA &amp; GST
              </p>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-8 text-[10px] uppercase tracking-wider text-white/70 shrink-0">
            <div>
              <p className="text-white font-semibold">DETERMINISTIC ENGINE</p>
              <p>BUDGET 2025 SLABS</p>
            </div>
            <div>
              <p className="text-white font-semibold">AI TAX ASSISTANT</p>
              <p>SERVER PROXY</p>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => handleInstantDemoLaunch(activePersona)}
            aria-label="Quick launch selected workspace"
            className="w-10.5 h-10.5 sm:w-11 sm:h-11 rounded-full border border-white/45 hover:bg-white hover:text-[#141316] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowUpRight className="w-5 h-5" />
          </motion.button>
        </div>
      </motion.footer>
    </div>
  );
};
