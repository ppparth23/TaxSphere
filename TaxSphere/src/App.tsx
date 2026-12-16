/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { TopNavLayout } from './components/TopNavLayout';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { OfflineIndicator } from './components/PWAControls';
import { AuthView } from './components/AuthView';
import { AnimatedPage } from './components/MotionPrimitives';
import { HomeDashboard } from './pages/HomeDashboard';
import { StatementsPage } from './pages/StatementsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { SearchPage } from './pages/SearchPage';
import { SalaryPage } from './pages/SalaryPage';
import { InvestmentsPage } from './pages/InvestmentsPage';
import { InsurancePage } from './pages/InsurancePage';
import { TaxItrPage } from './pages/TaxItrPage';
import { AssetsPage } from './pages/AssetsPage';
import { ProfilePage } from './pages/ProfilePage';

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const { state } = useFinance();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <AnimatedPage key={`${location.pathname}-${state.persona}`}>
        <Routes location={location}>
          <Route path="/" element={<HomeDashboard />} />
          <Route path="/statements" element={<StatementsPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/salary" element={<SalaryPage />} />
          <Route path="/investments" element={<InvestmentsPage />} />
          <Route path="/insurance" element={<InsurancePage />} />
          <Route path="/tax" element={<TaxItrPage />} />
          <Route path="/assets" element={<AssetsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatedPage>
    </AnimatePresence>
  );
};

const AppShell: React.FC = () => {
  const { session, isVerifyingSession } = useFinance();

  if (isVerifyingSession) {
    return (
      <div className="min-h-screen taxsphere-canvas flex items-center justify-center px-4">
        <div className="glass-card rounded-3xl px-6 py-5 text-center shadow-xl max-w-sm w-full">
          <p className="text-sm font-bold text-[#141316] font-display">
            Verifying TaxSphere Session
          </p>
          <p className="text-xs text-[#524C48] mt-1">
            Checking authentication status with Spring Boot on localhost:8080...
          </p>
        </div>
      </div>
    );
  }

  if (!session.signedIn) {
    return <AuthView />;
  }

  return (
    <BrowserRouter>
      <TopNavLayout>
        <AnimatedRoutes />
      </TopNavLayout>
      <AiAssistantDrawer />
      <OfflineIndicator />
    </BrowserRouter>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FinanceProvider>
        <AppShell />
      </FinanceProvider>
    </MotionConfig>
  );
}
