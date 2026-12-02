import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function AuthModal({ isOpen, onClose, initialTab = 'login' }) {
  const { login, register, forgotPassword, resetPassword } = useAuth();
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState(initialTab); // 'login' | 'register' | 'forgot' | 'reset'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [devCode, setDevCode] = useState('');

  // Form states
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regIsStaff, setRegIsStaff] = useState(false);
  const [showRegPwd, setShowRegPwd] = useState(false);

  const [forgotEmail, setForgotEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
      setSuccess('Logged in successfully! Redirecting...');
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await register({
        name: regName,
        email: regEmail,
        username: regUsername || regEmail.split('@')[0],
        password: regPassword,
        is_staff: regIsStaff,
      });
      setSuccess('Account created successfully! Please sign in with your credentials.');
      setTimeout(() => {
        setLoginEmail(regEmail);
        setActiveTab('login');
      }, 1200);
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setDevCode('');
    setLoading(true);
    try {
      const res = await forgotPassword(forgotEmail);
      setSuccess(res.message || 'Verification code sent to your email!');
      if (res.dev_code) {
        setDevCode(res.dev_code);
      }
      setResetEmail(forgotEmail);
      setTimeout(() => setActiveTab('reset'), 1500);
    } catch (err) {
      setError(err.message || 'Error sending reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(resetEmail, resetCode, newPassword);
      setSuccess('Password updated successfully! Please sign in.');
      setTimeout(() => {
        setLoginEmail(resetEmail);
        setActiveTab('login');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="bezel-shell w-full max-w-md animate-modal-in surface-hover">
        <div
          className={`bezel-core relative p-6 sm:p-8 border ${
            isDark
              ? 'bg-[#170D14] border-rose-900/55 text-white'
              : 'bg-white border-pink-200/90 text-[#2B0F1C]'
          }`}
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className={`absolute top-4 right-4 w-8 h-8 rounded-xl interactive-pill flex items-center justify-center cursor-pointer ${
              isDark
                ? 'text-rose-300/80 hover:text-white hover:bg-[#21121C]'
                : 'text-[#614A56] hover:text-[#BE185D] hover:bg-pink-50'
            }`}
            aria-label="Close modal"
          >
            <i className="fas fa-xmark text-base" />
          </button>

          {/* Modal Header */}
          <div className="text-center mb-5">
            <div
              className={`inline-flex items-center justify-center w-12 h-12 rounded-2xl text-xl mb-3 surface-card ${
                isDark
                  ? 'bg-[#21121C] border border-rose-900/50 text-rose-400'
                  : 'bg-pink-50 border border-pink-200 text-[#BE185D]'
              }`}
            >
              <i className="fas fa-file-waveform" />
            </div>
            <h2 className={`text-2xl font-extrabold ${isDark ? 'text-white font-poppins' : 'text-[#2B0F1C] font-poppins'}`}>
              {activeTab === 'login' && 'Sign In to Your Account'}
              {activeTab === 'register' && 'Create Your Account'}
              {activeTab === 'forgot' && 'Reset Password'}
              {activeTab === 'reset' && 'Set New Password'}
            </h2>
            <p className={`text-xs mt-1 font-normal ${isDark ? 'text-rose-200/75' : 'text-[#614A56]'}`}>
              {activeTab === 'login' && 'Sign in to access AI Resume Analyzer & Dashboard'}
              {activeTab === 'register' && 'Create your account to unlock all features'}
              {activeTab === 'forgot' && 'Enter your email to receive a 6-digit verification code'}
              {activeTab === 'reset' && 'Enter the 6-digit code received on your email'}
            </p>
          </div>

          {/* Navigation Tabs */}
          <div
            className={`grid grid-cols-4 gap-1 p-1 rounded-2xl mb-5 border text-xs font-bold ${
              isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-pink-50/80 border-pink-200/70'
            }`}
          >
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Register' },
              { id: 'forgot', label: 'Forgot' },
              { id: 'reset', label: 'Reset' },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setError('');
                    setSuccess('');
                  }}
                  className={`py-2 text-center rounded-xl interactive-pill cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white shadow-sm shadow-rose-500/20'
                      : isDark
                        ? 'text-rose-200/70 hover:text-white hover:bg-[#21121C]'
                        : 'text-[#614A56] hover:text-[#BE185D] hover:bg-white'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Alert Messages */}
          {error && (
            <div className={`mb-4 p-3 rounded-xl border text-xs flex items-center gap-2 animate-panel-deal ${isDark ? 'bg-rose-950/60 border-rose-700/60 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
              <i className="fas fa-exclamation-circle text-rose-500" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className={`mb-4 p-3 rounded-xl border text-xs flex items-center gap-2 animate-panel-deal ${isDark ? 'bg-emerald-950/55 border-emerald-700/60 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
              <i className="fas fa-check-circle text-emerald-500" />
              <span>{success}</span>
            </div>
          )}
          {devCode && (
            <div className={`mb-4 p-3 rounded-xl border text-xs animate-panel-deal ${isDark ? 'bg-[#21121C] border-rose-800/50 text-rose-200' : 'bg-pink-50 border-pink-200 text-[#BE185D]'}`}>
              <p className="font-semibold flex items-center gap-1.5">
                <i className="fas fa-key text-[#E11D48]" />
                <span>Verification Code Generated:</span>
              </p>
              <p className={`text-base font-mono font-bold tracking-widest mt-1 tabular-nums ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>{devCode}</p>
            </div>
          )}

          {/* TAB 1: LOGIN */}
          {activeTab === 'login' && (
            <form key="modal-login" onSubmit={handleLoginSubmit} className="space-y-4 animate-panel-deal">
              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                  Email or Username
                </label>
                <input
                  type="text"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className={`w-full rounded-xl px-3.5 py-2.5 text-xs sm:text-sm border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                    isDark
                      ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                      : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showLoginPwd ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`w-full rounded-xl pl-3.5 pr-10 py-2.5 text-xs sm:text-sm border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                      isDark
                        ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                        : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPwd((v) => !v)}
                    aria-label={showLoginPwd ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-rose-400/75 hover:text-[#E11D48] cursor-pointer"
                  >
                    <i className={`fas ${showLoginPwd ? 'fa-eye-slash' : 'fa-eye'} text-xs`} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider text-white shadow-md shadow-rose-500/20 interactive-lift disabled:opacity-50 cursor-pointer bg-gradient-to-r from-[#E11D48] to-[#BE185D] flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
                {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
              </button>
            </form>
          )}

          {/* TAB 2: REGISTER */}
          {activeTab === 'register' && (
            <form key="modal-register" onSubmit={handleRegisterSubmit} className="space-y-3 animate-panel-deal">
              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="John Doe"
                  className={`w-full rounded-xl px-3.5 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                    isDark
                      ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                      : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="john@example.com"
                  className={`w-full rounded-xl px-3.5 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                    isDark
                      ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                      : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPwd ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className={`w-full rounded-xl pl-3 pr-8 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                        isDark
                          ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                          : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPwd((v) => !v)}
                      aria-label={showRegPwd ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-rose-400/75 hover:text-[#E11D48] cursor-pointer"
                    >
                      <i className={`fas ${showRegPwd ? 'fa-eye-slash' : 'fa-eye'} text-[11px]`} />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                    Confirm
                  </label>
                  <input
                    type={showRegPwd ? 'text' : 'password'}
                    required
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Repeat"
                    className={`w-full rounded-xl px-3.5 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                      isDark
                        ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                        : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-rose-500/20 interactive-lift disabled:opacity-50 mt-2 cursor-pointer bg-gradient-to-r from-[#E11D48] to-[#BE185D] flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
                {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
              </button>
            </form>
          )}

          {/* TAB 3: FORGOT PASSWORD */}
          {activeTab === 'forgot' && (
            <form key="modal-forgot" onSubmit={handleForgotSubmit} className="space-y-4 animate-panel-deal">
              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                  Registered Email Address
                </label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className={`w-full rounded-xl px-3.5 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                    isDark
                      ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                      : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-rose-500/20 interactive-lift disabled:opacity-50 cursor-pointer bg-gradient-to-r from-[#E11D48] to-[#BE185D] flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Sending Code...' : 'Send Verification Code'}</span>
                {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
              </button>
            </form>
          )}

          {/* TAB 4: RESET PASSWORD */}
          {activeTab === 'reset' && (
            <form key="modal-reset" onSubmit={handleResetSubmit} className="space-y-3 animate-panel-deal">
              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.trim())}
                  placeholder="123456"
                  className={`w-full rounded-xl px-3.5 py-2 text-xs text-center font-mono font-bold tracking-widest tabular-nums border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                    isDark
                      ? 'bg-[#0F0A0E] border-rose-900/60 text-rose-300 placeholder-rose-200/75 focus:border-rose-400'
                      : 'bg-[#FFF8FA] border-pink-200 text-[#BE185D] placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showResetPwd ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className={`w-full rounded-xl pl-3 pr-8 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                        isDark
                          ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                          : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPwd((v) => !v)}
                      aria-label={showResetPwd ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-rose-400/75 hover:text-[#E11D48] cursor-pointer"
                    >
                      <i className={`fas ${showResetPwd ? 'fa-eye-slash' : 'fa-eye'} text-[11px]`} />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
                    Confirm
                  </label>
                  <input
                    type={showResetPwd ? 'text' : 'password'}
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat"
                    className={`w-full rounded-xl px-3.5 py-2 text-xs border outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                      isDark
                        ? 'bg-[#0F0A0E] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
                        : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-rose-500/20 interactive-lift disabled:opacity-50 mt-2 cursor-pointer bg-gradient-to-r from-[#E11D48] to-[#BE185D] flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Updating Password...' : 'Save Password & Proceed'}</span>
                {!loading && <i className="fas fa-arrow-right text-[11px] icon-nudge" />}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
