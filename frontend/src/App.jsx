import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';

import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import PageShell from './components/layout/PageShell';
import RouteErrorBoundary from './components/ui/RouteErrorBoundary';

import AuthPortal from './pages/AuthPortal';
import Home from './pages/Home';
import Analyzer from './pages/Analyzer';
import Builder from './pages/Builder';
import Dashboard from './pages/Dashboard';
import JobSearch from './pages/JobSearch';
import Feedback from './pages/Feedback';
import About from './pages/About';
import CodingLab from './pages/CodingLab';
import InterviewLab from './pages/InterviewLab';
import FLLab from './pages/FLLab';
import NotFound from './pages/NotFound';

function AppContent() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#FFF5F8] dark:bg-[#0F070E] flex items-center justify-center px-4">
        <div className="bezel-shell animate-panel-deal">
          <div className="bezel-core bg-white dark:bg-[#170D14] px-8 py-7 text-center space-y-4 border border-pink-200/80 dark:border-rose-900/50">
            <div className="w-12 h-12 border-4 border-pink-200 border-t-[#E11D48] dark:border-rose-950 dark:border-t-rose-400 rounded-full animate-spin mx-auto" />
            <p className="text-[#2E0F1D] dark:text-white font-poppins text-sm font-semibold tracking-wide">
              Initializing Smart AI Resume Analyzer...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Gatekeeper: Unauthenticated users MUST log in or register before accessing any part of the site
  if (!user) {
    return <AuthPortal />;
  }

  // Once authenticated, render full application with all pages
  return (
    <PageShell>
      <RouteErrorBoundary resetKey={location.pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/analyzer" element={<Analyzer />} />
          <Route path="/coding-lab" element={<CodingLab />} />
          <Route path="/interview-lab" element={<InterviewLab />} />
          <Route path="/fl-lab" element={<FLLab />} />
          <Route path="/builder" element={<Builder />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/jobs" element={<JobSearch />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/about" element={<About />} />

          <Route path="/auth" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </RouteErrorBoundary>
    </PageShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
