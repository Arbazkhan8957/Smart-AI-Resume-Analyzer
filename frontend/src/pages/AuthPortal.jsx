import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function AuthPortal() {
  const navigate = useNavigate();
  const { login, register, forgotPassword, resetPassword, openDjangoAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('login'); // 'login', 'register', 'forgot', 'reset'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Form states
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register states
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Forgot / Reset states
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const clearMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const handleTabChange = (tab) => {
    clearMessages();
    setActiveTab(tab);
  };

  // Handle Login - Navigates directly to user Dashboard
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!loginEmail || !loginPassword) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
      // Navigate directly to Dashboard as requested
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Register
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!regEmail || !regPassword) {
      setError('Please provide an email and password.');

      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        username: regEmail.split('@')[0],
        email: regEmail,
        password: regPassword,
        name: regName || regEmail.split('@')[0]
      });
      setSuccess(res.message || 'Account created successfully! Please sign in with your password.');
      setLoginEmail(regEmail);
      setLoginPassword('');
      setRegPassword('');
      setRegConfirmPassword('');
      setTimeout(() => {
        setActiveTab('login');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Registration failed. User may already exist.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Forgot Password Request
  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!resetEmail) {
      setError('Please enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await forgotPassword(resetEmail);
      setSuccess(res.message || 'Verification code sent to your email!');
      if (res.dev_code) {
        setResetCode(res.dev_code);
      }
      setTimeout(() => {
        setActiveTab('reset');
      }, 1400);
    } catch (err) {
      setError(err.message || 'Error sending reset code. Verify your email.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Reset Password Submit
  const handleResetSubmit = async (e) => {
    e.preventDefault();
    clearMessages();
    if (!resetCode || !newPassword) {
      setError('Please enter verification code and new password.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword(resetEmail, resetCode, newPassword);
      setSuccess(res.message || 'Password reset successfully! Please sign in.');
      setTimeout(() => {
        setLoginEmail(resetEmail);
        setLoginPassword(newPassword);
        setActiveTab('login');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to reset password. Code may be invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-[100dvh] flex flex-col justify-between transition-colors duration-200 relative overflow-hidden ${isDark ? 'bg-[#0F070E] text-white dark-theme' : 'bg-gradient-to-br from-[#FFF0F5] via-[#FFE4E8] to-[#FFF5F8] text-[#1F101A] pink-white-theme'}`}>
      {/* Soft Ambient Background Glows */}
      <div className={`absolute -top-28 -left-28 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
        isDark ? 'bg-rose-900/20' : 'bg-rose-300/30'
      }`} />
      <div className={`absolute top-1/3 -right-28 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
        isDark ? 'bg-pink-900/15' : 'bg-pink-300/25'
      }`} />
      <div className={`absolute -bottom-28 left-1/3 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
        isDark ? 'bg-rose-950/30' : 'bg-rose-200/35'
      }`} />

      {/* Top Header Navbar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between z-10">
        <div className="flex items-center gap-3 group">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg border surface-card interactive-lift ${isDark ? 'bg-[#1F101B] text-rose-400 border-rose-900/50' : 'bg-white text-[#E11D48] border-pink-200'}`}>
            <i className="fas fa-file-waveform" />
          </div>
          <div>
            <h1 className={`font-extrabold text-lg sm:text-xl tracking-tight transition-colors duration-150 ${
              isDark ? 'text-white font-poppins' : 'text-[#1F101A] font-poppins'
            }`}>
              Smart AI Resume Analyzer
            </h1>
            <p className={`text-[11px] font-medium transition-colors duration-150 ${
              isDark ? 'text-rose-200/75' : 'text-[#7A4B60]'
            }`}>
              Career Architect &amp; ATS Compatibility Engine
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Direct Django Admin Link */}
          <button
            type="button"
            onClick={openDjangoAdmin}
            className={`hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border interactive-pill cursor-pointer surface-card ${
              isDark
                  ? 'border-rose-500/35 text-rose-200 bg-rose-950/45 hover:bg-rose-900/55 hover:border-rose-400/60'
                  : 'border-pink-200 text-[#BE185D] bg-white/95 hover:bg-white hover:border-[#E11D48]/50'
            }`}
            title="Open Django Admin Panel"
          >
            <i className="fas fa-shield-halved text-xs" />
            <span>Admin Console</span>
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold interactive-pill cursor-pointer surface-card ${
              isDark
                ? 'bg-[#21121C] border-rose-800/60 text-rose-200 hover:bg-rose-950/80 hover:border-rose-500/60'
                : 'bg-white border-pink-200 text-[#BE185D] hover:bg-pink-50 hover:border-[#E11D48]/50'
            }`}
            title="Toggle Dark / Light Theme"
          >
            <i className={`fas ${isDark ? 'fa-moon text-rose-300' : 'fa-sun text-amber-500'}`} />
            <span>{isDark ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 z-10">
        <div className="w-full max-w-md animate-modal-in">
          {/* Hero Branding */}
          <div className="text-center mb-5 space-y-1.5">
            <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              isDark ? 'text-white font-poppins' : 'text-[#1F101A] font-poppins'
            }`}>
              {activeTab === 'login' && 'Sign In to Your Account'}
              {activeTab === 'register' && 'Register New Account'}
              {activeTab === 'forgot' && 'Reset Password'}
              {activeTab === 'reset' && 'Set New Password'}
            </h2>
            <p className={`text-xs sm:text-sm font-normal ${
              isDark ? 'text-rose-200/75' : 'text-[#614A56]'
            }`}>
              {activeTab === 'login' && 'Sign in to access your Resume Analyzer, ATS Dashboard & Career Tools'}
              {activeTab === 'register' && 'Create your account to unlock full analysis & recommendations'}
              {activeTab === 'forgot' && 'Enter your email to receive a password reset code'}
              {activeTab === 'reset' && 'Enter verification code and choose a new password'}
            </p>
          </div>

          {/* Double-Bezel Auth Card Container */}
          <div className="bezel-shell surface-hover">
            <div className={`bezel-core p-6 sm:p-8 border ${isDark ? 'bg-[#170D14]/98 border-rose-900/50 text-white' : 'bg-white border-pink-200/90 text-[#1F101A]'}`}>
              {/* Tab Selector: Sign In / Register / Recover */}
              <div className={`grid grid-cols-3 p-1 rounded-2xl mb-6 border gap-1 ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-pink-50/80 border-pink-200/70'}`}>
                <button
                  type="button"
                  onClick={() => handleTabChange('login')}
                  className={`py-2 text-xs sm:text-sm font-bold rounded-xl interactive-pill cursor-pointer ${
                    activeTab === 'login'
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white shadow-md shadow-rose-500/25'
                      : isDark
                          ? 'text-rose-200/70 hover:text-white hover:bg-[#21121C]'
                          : 'text-[#614A56] hover:text-[#BE185D] hover:bg-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('register')}
                  className={`py-2 text-xs sm:text-sm font-bold rounded-xl interactive-pill cursor-pointer ${
                    activeTab === 'register'
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white shadow-md shadow-rose-500/25'
                      : isDark
                          ? 'text-rose-200/70 hover:text-white hover:bg-[#21121C]'
                          : 'text-[#614A56] hover:text-[#BE185D] hover:bg-white'
                  }`}
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange(activeTab === 'reset' ? 'reset' : 'forgot')}
                  className={`py-2 text-xs sm:text-sm font-bold rounded-xl interactive-pill cursor-pointer ${
                    activeTab === 'forgot' || activeTab === 'reset'
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white shadow-md shadow-rose-500/25'
                      : isDark
                          ? 'text-rose-200/70 hover:text-white hover:bg-[#21121C]'
                          : 'text-[#614A56] hover:text-[#BE185D] hover:bg-white'
                  }`}
                >
                  {activeTab === 'reset' ? 'New Code' : 'Recovery'}
                </button>
              </div>

              {/* Error Notification */}
              {error && (
                <div className={`mb-4 p-3.5 rounded-xl border text-xs flex items-center gap-2 animate-panel-deal font-medium ${isDark ? 'bg-rose-950/60 border-rose-700/60 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                  <i className="fas fa-circle-exclamation flex-shrink-0 text-sm" />
                  <span>{error}</span>
                </div>
              )}

              {/* Success Notification */}
              {success && (
                <div className={`mb-4 p-3.5 rounded-xl border text-xs flex items-center gap-2 animate-panel-deal font-medium ${isDark ? 'bg-emerald-950/55 border-emerald-700/60 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                  <i className="fas fa-circle-check flex-shrink-0 text-sm text-emerald-500" />
                  <span>{success}</span>
                </div>
              )}

              {/* TAB 1: SIGN IN */}
              {activeTab === 'login' && (
                <form key="login" onSubmit={handleLoginSubmit} className="space-y-4 animate-panel-deal">
                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Email or Username
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-envelope text-xs" />
                      </span>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="admin@example.com"
                        className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => handleTabChange('forgot')}
                        className={`text-xs hover:underline cursor-pointer ${
                          isDark ? 'text-rose-400 hover:text-rose-300' : 'text-[#E11D48] font-semibold'
                        }`}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-lock text-xs" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-rose-400/75 hover:text-[#E11D48] cursor-pointer transition-colors duration-150"
                      >
                        <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-xs`} />
                      </button>
                    </div>
                  </div>

                  {/* Submit Sign In Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm uppercase tracking-wider interactive-lift flex items-center justify-center gap-2 cursor-pointer mt-2 bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#E11D48] text-white shadow-lg shadow-rose-500/25 disabled:opacity-60"
                  >
                    <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-right-to-bracket'} text-xs`} />
                    <span>{loading ? 'Authenticating...' : 'Sign In to Dashboard'}</span>
                    {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
                  </button>
                </form>
              )}

              {/* TAB 2: REGISTER */}
              {activeTab === 'register' && (
                <form key="register" onSubmit={handleRegisterSubmit} className="space-y-4 animate-panel-deal">
                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Full Name
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-user text-xs" />
                      </span>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="John Doe"
                        className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Email Address
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-envelope text-xs" />
                      </span>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="john@example.com"
                        className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Password (Min. 6 chars)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-lock text-xs" />
                      </span>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-rose-400/75 hover:text-[#E11D48] cursor-pointer transition-colors duration-150"
                      >
                        <i className={`fas ${showRegPassword ? 'fa-eye-slash' : 'fa-eye'} text-xs`} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Confirm Password
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-shield text-xs" />
                      </span>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm uppercase tracking-wider interactive-lift flex items-center justify-center gap-2 cursor-pointer mt-2 bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#E11D48] text-white shadow-lg shadow-rose-500/25 disabled:opacity-60"
                  >
                    <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-user-plus'} text-xs`} />
                    <span>{loading ? 'Creating Account...' : 'Register Account'}</span>
                    {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
                  </button>
                </form>
              )}

              {/* TAB 3: FORGOT PASSWORD */}
              {activeTab === 'forgot' && (
                <form key="forgot" onSubmit={handleForgotSubmit} className="space-y-4 animate-panel-deal">
                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-rose-400">
                        <i className="fas fa-envelope text-xs" />
                      </span>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="your.email@example.com"
                        className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75 focus:border-rose-400'
                            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
                        }`}
                      />
                    </div>
                    <p className={`text-[11px] mt-1.5 ${isDark ? 'text-rose-200/75' : 'text-[#7A4B60]'}`}>
                      We will send a 6-digit verification code to this email.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm uppercase tracking-wider interactive-lift flex items-center justify-center gap-2 cursor-pointer mt-2 bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#E11D48] text-white shadow-lg shadow-rose-500/25 disabled:opacity-60"
                  >
                    <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-paper-plane'} text-xs`} />
                    <span>{loading ? 'Sending Code...' : 'Send Verification Code'}</span>
                    {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
                  </button>

                  <div className="flex items-center justify-between pt-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleTabChange('login')}
                      className={`hover:underline cursor-pointer font-medium ${
                        isDark ? 'text-rose-400' : 'text-[#BE185D]'
                      }`}
                    >
                      &larr; Back to Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTabChange('reset')}
                      className={`hover:underline cursor-pointer font-semibold ${
                        isDark ? 'text-rose-200/80 hover:text-white' : 'text-[#7A4B60] hover:text-[#BE185D]'
                      }`}
                    >
                      Already have code? &rarr;
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 4: RESET PASSWORD */}
              {activeTab === 'reset' && (
                <form key="reset" onSubmit={handleResetSubmit} className="space-y-4 animate-panel-deal">
                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                        isDark ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75' : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:bg-white'
                      }`}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-center tracking-widest font-mono text-base tabular-nums outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                        isDark
                          ? 'bg-[#120810] border-rose-500/50 text-rose-300'
                          : 'bg-[#FFF8FA] border-pink-200 text-[#BE185D] font-bold focus:bg-white'
                      }`}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                          isDark ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75' : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:bg-white'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-rose-400/75 hover:text-[#E11D48] cursor-pointer transition-colors duration-150"
                      >
                        <i className={`fas ${showNewPassword ? 'fa-eye-slash' : 'fa-eye'} text-xs`} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#1F101A]'}`}>
                      Confirm New Password
                    </label>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                        isDark ? 'bg-[#120910] border-rose-900/50 text-white placeholder-rose-200/75' : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:bg-white'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full py-3 px-6 rounded-xl font-bold text-xs sm:text-sm uppercase tracking-wider interactive-lift flex items-center justify-center gap-2 cursor-pointer mt-2 bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#E11D48] text-white shadow-lg shadow-rose-500/25 disabled:opacity-60"
                  >
                    <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-check'} text-xs`} />
                    <span>{loading ? 'Updating Password...' : 'Save Password & Login'}</span>
                    {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
                  </button>

                  <div className="flex items-center justify-between pt-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleTabChange('forgot')}
                      className={`hover:underline cursor-pointer font-medium ${
                        isDark ? 'text-rose-200/80 hover:text-white' : 'text-[#7A4B60] hover:text-[#BE185D]'
                      }`}
                    >
                      &larr; Resend Code
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTabChange('login')}
                      className={`hover:underline cursor-pointer font-semibold ${
                        isDark ? 'text-rose-400' : 'text-[#BE185D]'
                      }`}
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-6 px-4 text-xs max-w-2xl mx-auto space-y-1 select-none z-10">
        <p className={`font-bold font-poppins tracking-tight ${isDark ? 'text-rose-300' : 'text-[#7A4B60]'}`}>
          Smart AI Resume Analyzer &amp; Career Architect • Enterprise ATS Engine
        </p>
        <p className={`text-[11px] ${isDark ? 'text-rose-400/60' : 'text-[#9E6E82]'}`}>
          Private Session &amp; Local Verification • React · Django REST · Gemini AI · PyTorch
        </p>
      </footer>
    </div>
  );
}

