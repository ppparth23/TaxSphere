import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Bell,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CheckCheck,
  ChevronDown,
  FileSpreadsheet,
  Home,
  Landmark,
  LayoutGrid,
  LogOut,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
  Settings,
  Shield,
  TrendingUp,
  User,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AccountPersona } from '../types/finance';
import { SUPPORTED_FINANCIAL_YEARS } from '../utils/taxYear';
import { PWAInstallButton } from './PWAControls';
import { BrandLogo } from './BrandLogo';
import { AmbientBackdrop } from './AmbientBackdrop';
import { EASE_PREMIUM, SPRING_SNAPPY } from './MotionPrimitives';

const FY_OPTIONS: Array<{ value: string; label: string }> = [
  ...SUPPORTED_FINANCIAL_YEARS.map((fy) => ({ value: fy, label: fy })),
  { value: 'FY 2026-27', label: 'FY 2026-27 (Unsupported)' },
];

export const TopNavLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    session,
    selectedTaxYear,
    setFinancialYear,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    openAiDrawer,
    resetDemoData,
    signOutToAuth,
  } = useFinance();

  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/statements', label: 'Statements', icon: FileSpreadsheet },
    { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
    { to: '/search', label: 'Search', icon: Search },
    {
      to: '/salary',
      label:
        state.persona === 'gig'
          ? 'Gig Income'
          : state.persona === 'corporate'
          ? 'Payroll & Rev'
          : 'Salary',
      icon: Wallet,
    },
    {
      to: '/investments',
      label: state.persona === 'corporate' ? 'Treasury' : 'Investments',
      icon: TrendingUp,
    },
    { to: '/insurance', label: 'Insurance', icon: Shield },
    {
      to: '/tax',
      label:
        state.persona === 'gig'
          ? 'Tax & 44ADA'
          : state.persona === 'corporate'
          ? 'Corp Tax & GST'
          : 'Tax & ITR',
      icon: ReceiptIndianRupee,
    },
    { to: '/assets', label: 'Assets', icon: Landmark },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  // Compact 4 primary thumb-zone tabs + More trigger for smartphone dock
  const mobileDockTabs = [
    { to: '/', label: 'Home', icon: Home },
    {
      to: '/salary',
      label: state.persona === 'corporate' ? 'Payroll' : 'Income',
      icon: Wallet,
    },
    {
      to: '/investments',
      label: state.persona === 'corporate' ? 'Treasury' : 'Invest',
      icon: TrendingUp,
    },
    {
      to: '/tax',
      label: 'Tax',
      icon: ReceiptIndianRupee,
    },
  ];

  const personaMeta: Record<AccountPersona, { code: string; label: string }> = {
    individual: { code: '01A', label: 'Personal · Individual' },
    gig: { code: '01B', label: 'Personal · Gig Worker' },
    corporate: { code: '02', label: 'Corporate Portal' },
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const initials = state.profile.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isRouteActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  const isMoreRouteActive = !mobileDockTabs.some((tab) => isRouteActive(tab.to));

  return (
    <div className="min-h-screen taxsphere-canvas flex flex-col relative">
      <AmbientBackdrop />

      {/* Top Floating Glass Horizontal Navigation (Logo-only mark, compact on mobile) */}
      <header className="sticky top-0 z-40 px-2.5 sm:px-6 pt-2.5 sm:pt-3 pb-1.5 no-print">
        <div className="max-w-[1440px] mx-auto glass-nav rounded-full px-2.5 sm:px-4 h-13 sm:h-15 flex items-center justify-between gap-2 sm:gap-3">
          {/* Icon-only Logo Mark (Zero text above as requested) */}
          <NavLink
            to="/"
            aria-label="Home"
            title="Home"
            className="flex items-center justify-center shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#141316]/30"
          >
            <BrandLogo variant="header" className="!w-9 !h-9 sm:!w-10 sm:!h-10 !rounded-full" />
          </NavLink>

          {/* Horizontal 10-item Navigation Bar (Desktop) with Spring Sliding Active Pill */}
          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-0.5 overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => {
              const active = isRouteActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={`relative px-3 py-1.5 rounded-full text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active ? 'text-white' : 'text-[#3D3835] hover:text-[#141316] hover:bg-white/45'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktopNavPill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full glass-pill-active"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Utility Cluster: Compact FY Selector, AI Assistant, Notifications, Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Financial Year Selector */}
            <label className="relative flex items-center">
              <span className="sr-only">Financial Year</span>
              <Calendar className="w-3.5 h-3.5 text-[#141316] absolute left-2.5 pointer-events-none" />
              <select
                value={selectedTaxYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                aria-label="Select Financial Year"
                className="appearance-none rounded-full glass-subcard hover:bg-white/85 pl-7 sm:pl-8 pr-6 sm:pr-7 py-1.5 min-h-[38px] text-[11px] sm:text-xs font-semibold text-[#141316] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#141316]/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                {FY_OPTIONS.map((fy) => (
                  <option key={fy.value} value={fy.value}>
                    {fy.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#524C48] absolute right-2 pointer-events-none" />
            </label>

            {/* AI Tax Assistant Trigger */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => openAiDrawer()}
              aria-label="Open AI Help"
              className="inline-flex items-center justify-center gap-1.5 rounded-full glass-pill-active text-white w-9.5 h-9.5 sm:w-auto sm:px-3.5 sm:h-9.5 text-xs font-semibold transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[#F4D3A1]" />
              <span className="hidden sm:inline">AI Help</span>
            </motion.button>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative w-9.5 h-9.5 rounded-full glass-subcard hover:bg-white/85 flex items-center justify-center text-[#141316] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B46927] text-white text-[10px] font-bold flex items-center justify-center font-mono-num shadow-sm">
                    {unreadNotificationCount}
                  </span>
                )}
              </motion.button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.18, ease: EASE_PREMIUM }}
                    className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-17 sm:top-auto sm:mt-2 sm:w-96 rounded-3xl glass-card shadow-2xl overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-black/10 bg-white/45 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-[#141316] font-display">Notifications</p>
                        <p className="text-[11px] text-[#524C48]">
                          {unreadNotificationCount} unread · {personaMeta[state.persona].label}
                        </p>
                      </div>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#141316] hover:opacity-75 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-black/8">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.targetRoute);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-white/55 transition-colors cursor-pointer ${
                            n.read ? 'opacity-65' : 'bg-white/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B645F]">
                            <span className="font-bold text-[#B46927]">{n.category}</span>
                            <span className="font-mono-num">{n.date}</span>
                          </div>
                          <p className="text-xs font-semibold text-[#141316] mt-0.5">{n.title}</p>
                          <p className="text-xs text-[#524C48] mt-0.5 leading-snug">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Avatar & Quick Persona Switcher Dropdown */}
            <div className="relative" ref={profileRef}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="Account menu"
                className="flex items-center gap-1.5 rounded-full p-1 sm:pr-2.5 min-h-[38px] glass-subcard hover:bg-white/85 transition-colors cursor-pointer"
              >
                {!avatarFailed && state.profile.avatarUrl && state.persona === 'individual' ? (
                  <img
                    src={state.profile.avatarUrl}
                    alt={state.profile.fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-7 h-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#141316] text-white text-[11px] font-bold flex items-center justify-center">
                    {initials}
                  </div>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-[#524C48] hidden sm:block" />
              </motion.button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.18, ease: EASE_PREMIUM }}
                    className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-17 sm:top-auto sm:mt-2 sm:w-72 rounded-3xl glass-card shadow-2xl overflow-hidden z-50"
                  >
                    <div className="px-4 py-3.5 border-b border-black/8 bg-white/45">
                      <p className="text-sm font-bold text-[#141316] truncate">
                        {state.profile.fullName}
                      </p>
                      <p className="text-xs text-[#524C48] truncate">{session.email || state.profile.email}</p>
                      <p className="text-[11px] text-[#B46927] mt-1 font-semibold">
                        {personaMeta[state.persona].code} · {personaMeta[state.persona].label}
                        {state.isDemoData ? ' (Synthetic Demo)' : ' (PostgreSQL User)'}
                      </p>
                    </div>

                    <div className="p-2 border-b border-black/8">
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B645F]">
                        Active Account Workspace
                      </p>
                      {[
                        { id: 'individual' as const, label: '01A · Salaried Individual', icon: Briefcase },
                        { id: 'gig' as const, label: '01B · Gig Worker (44ADA)', icon: Zap },
                        { id: 'corporate' as const, label: '02 · Corporate (115BAA)', icon: Building2 },
                      ].map((role) => {
                        const Icon = role.icon;
                        const active = state.persona === role.id;
                        return (
                          <div
                            key={role.id}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium ${
                              active
                                ? 'bg-[#141316] text-white'
                                : 'text-[#6B645F] opacity-70'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <Icon className="w-3.5 h-3.5" />
                              {role.label}
                            </span>
                            {active && <span className="text-[10px] opacity-80">Active</span>}
                          </div>
                        );
                      })}
                      <p className="px-2.5 pt-1 text-[10px] text-[#6B645F]">
                        Sign out below to authenticate as another account.
                      </p>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#2C2826] hover:bg-white/60 cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-[#524C48]" />
                        Profile &amp; Entity Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          navigate('/tax');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#2C2826] hover:bg-white/60 cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#524C48]" />
                        Tax Engine Settings
                      </button>
                      <div className="px-3 py-1">
                        <PWAInstallButton compact />
                      </div>
                      {state.isDemoData && (
                        <button
                          type="button"
                          onClick={() => {
                            resetDemoData();
                            setProfileMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#2C2826] hover:bg-white/60 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#524C48]" />
                          Reset Active Demo Data
                        </button>
                      )}
                      <div className="my-1 border-t border-black/8" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          signOutToAuth();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50/80 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out to Login Portal
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container (Bottom padding clears smartphone thumb dock cleanly) */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-24 xl:pb-14">
        {children}
      </main>

      {/* Quiet Translucent Footer (Hidden above bottom dock on small phones to preserve space, shown on md+) */}
      <footer className="relative z-10 hidden md:block max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-24 xl:pb-6 no-print">
        <div className="glass-capsule-dark rounded-full px-5 py-3 text-xs text-white/80 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="capsule" className="!w-7 !h-7 !rounded-full" />
            <p className="font-medium text-white">
              {personaMeta[state.persona].label} ({selectedTaxYear})
            </p>
          </div>
          <p className="text-[11px] text-white/70 text-center sm:text-right">
            Demo data is clearly labeled · Deterministic Indian tax engine · Verify before official portal filing.
          </p>
        </div>
      </footer>

      {/* =====================================================================
          SMARTPHONE & TABLET THUMB-ZONE BOTTOM GLASS DOCK + ALL-PAGES SHEET
          ===================================================================== */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileMenuOpen(false)}
            className="xl:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-end justify-center no-print"
          >
            <motion.nav
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              aria-label="Mobile Navigation Sheet"
              className="w-full max-w-xl glass-nav rounded-t-[30px] p-5 pb-24 shadow-2xl border-t border-white/80"
            >
              <div className="w-10 h-1 rounded-full bg-black/20 mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-bold text-[#141316] font-display">All Workspaces &amp; Pages</p>
                  <p className="text-[11px] text-[#524C48]">
                    {personaMeta[state.persona].code} · {personaMeta[state.persona].label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-10 h-10 rounded-full glass-subcard flex items-center justify-center text-[#141316] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.to);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3.5 py-3 min-h-[46px] rounded-2xl text-xs font-semibold transition-all ${
                        active
                          ? 'glass-pill-active text-white'
                          : 'glass-subcard text-[#141316] hover:bg-white/85'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F4D3A1]' : 'text-[#524C48]'}`} />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Compact Smartphone Thumb Dock (< xl) */}
      <nav
        aria-label="Smartphone Thumb Navigation"
        className="xl:hidden fixed bottom-2.5 left-2.5 right-2.5 sm:left-6 sm:right-6 max-w-xl mx-auto z-50 no-print"
      >
        <div className="glass-mobile-dock rounded-[26px] px-1.5 py-1.5 grid grid-cols-5 items-center gap-1">
          {mobileDockTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isRouteActive(tab.to) && !mobileMenuOpen;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === '/'}
                className={`relative flex flex-col items-center justify-center min-h-[46px] rounded-2xl py-1 transition-colors ${
                  active ? 'text-white' : 'text-[#3D3835]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileDockPill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-2xl glass-pill-active"
                  />
                )}
                <Icon className={`relative z-10 w-4 h-4 ${active ? 'text-[#F4D3A1]' : ''}`} />
                <span className="relative z-10 text-[10px] font-semibold mt-0.5 tracking-tight">
                  {tab.label}
                </span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label="All pages menu"
            className={`relative flex flex-col items-center justify-center min-h-[46px] rounded-2xl py-1 transition-colors cursor-pointer ${
              mobileMenuOpen || isMoreRouteActive ? 'text-white' : 'text-[#3D3835]'
            }`}
          >
            {(mobileMenuOpen || isMoreRouteActive) && (
              <motion.span
                layoutId="mobileDockPill"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-2xl glass-pill-active"
              />
            )}
            <LayoutGrid
              className={`relative z-10 w-4 h-4 ${
                mobileMenuOpen || isMoreRouteActive ? 'text-[#F4D3A1]' : ''
              }`}
            />
            <span className="relative z-10 text-[10px] font-semibold mt-0.5 tracking-tight">
              More
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
