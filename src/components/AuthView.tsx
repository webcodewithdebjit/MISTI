import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, ShieldCheck, MailCheck } from 'lucide-react';
import {
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
  requestPasswordReset,
} from '../lib/firebase';
import { MediaFrame } from './MediaFrame';
import { LegalPoliciesModal, MISTI_COPYRIGHT_TEXT, type LegalTab } from './LegalPoliciesModal';
import { validateRegistrationInput, formatAuthErrorMessage } from '../utils/validation';

const AUTH_EDITORIAL_HERO = '/src/assets/images/misti_editorial_hero_1797523508078.jpg';

interface AuthViewProps {
  onContinueAsVisitor: () => void;
  onRegistrationValidated: (meta: {
    username: string;
    displayName: string;
    dob: string;
    ageGroup: 'teen_13_17' | 'adult_18_plus';
    isAdultVerified: boolean;
  }) => void;
  unverifiedUser?: {
    email: string | null;
    onReloadCheck: () => Promise<boolean>;
    onResendVerification: () => Promise<void>;
    onSignOut: () => Promise<void>;
  } | null;
}

export const AuthView: React.FC<AuthViewProps> = ({
  onContinueAsVisitor,
  onRegistrationValidated,
  unverifiedUser,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [infoMessage, setInfoMessage] = useState('');
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  const handleGoogleSignIn = async () => {
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setFieldErrors({});

    if (mode === 'reset') {
      if (!email.trim()) {
        setFieldErrors({ email: 'Enter your account email address.' });
        return;
      }
      setLoading(true);
      try {
        await requestPasswordReset(email.trim());
        setInfoMessage('Password reset instructions have been sent to your email.');
      } catch (err: unknown) {
        setError(formatAuthErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('Please enter both your email and password.');
        return;
      }
      setLoading(true);
      try {
        await signInWithEmail(email.trim(), password);
      } catch (err: unknown) {
        setError(formatAuthErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    // Registration: client check + server-side age & eligibility validation
    const clientValidation = validateRegistrationInput({
      fullName,
      username,
      email,
      password,
      dob,
      termsAccepted,
    });
    if (!clientValidation.valid) {
      setFieldErrors(clientValidation.errors);
      setError('Please review the highlighted registration fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/validate-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          username,
          email,
          password,
          dob,
          termsAccepted,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setFieldErrors(data.errors || {});
        setError('Server age and eligibility validation failed.');
        setLoading(false);
        return;
      }

      onRegistrationValidated({
        username: data.normalizedUsername,
        displayName: fullName.trim(),
        dob,
        ageGroup: data.ageGroup,
        isAdultVerified: Boolean(data.isAdultVerified),
      });

      await registerWithEmail(email.trim(), password, fullName.trim());
      setInfoMessage('Account created! Please check your inbox to verify your email address.');
    } catch (err: unknown) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] grid lg:grid-cols-2">
      {/* Editorial Showcase Split */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[#F3E4E8]/55 dark:bg-[#211A1E] border-r border-[#EDE5E5] dark:border-[#362B30]">
        <div>
          <span className="font-display text-4xl font-semibold tracking-tight text-[#6E3449] dark:text-[#D48DA3]">
            MISTI
          </span>
          <p className="mt-2 text-sm text-[#8A7D82] dark:text-[#B2A3A9]">
            Connect. Share. Discover.
          </p>
        </div>

        <div className="my-8">
          <div className="rounded-2xl overflow-hidden border border-[#EDE5E5] dark:border-[#362B30] shadow-sm aspect-[16/10]">
            <MediaFrame
              src={AUTH_EDITORIAL_HERO}
              alt="MISTI editorial studio lounge"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="font-display text-4xl leading-tight font-semibold mt-8 text-balance text-[#292326] dark:text-[#F7F1F3]">
            A calmer space for visual stories, thoughtful communities, and authentic connection.
          </h1>
          <p className="mt-3 text-sm text-[#8A7D82] dark:text-[#B2A3A9] max-w-lg leading-relaxed">
            Built with privacy-first controls, age-appropriate discovery, real-time conversations, and zero algorithmic noise.
          </p>
        </div>

        <div className="space-y-2 text-xs text-[#8A7D82] dark:text-[#B2A3A9]">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-[#6E3449] dark:text-[#D48DA3] shrink-0" />
            <span>Minimal data collection · Age-verified community · Granular privacy center</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-7 text-[11px]">
            <span>{MISTI_COPYRIGHT_TEXT}</span>
            <button type="button" onClick={() => setLegalTab('privacy')} className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setLegalTab('terms')} className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline">
              Terms
            </button>
            <button type="button" onClick={() => setLegalTab('copyright')} className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline">
              Copyright
            </button>
          </div>
        </div>
      </div>

      {/* Authentication Card */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="lg:hidden mb-6">
            <span className="font-display text-3xl font-semibold text-[#6E3449] dark:text-[#D48DA3]">MISTI</span>
            <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9]">Connect. Share. Discover.</p>
          </div>

          {unverifiedUser ? (
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3] flex items-center justify-center">
                <MailCheck className="w-5 h-5" />
              </div>
              <h2 className="font-display text-2xl font-semibold">Verify your email to continue</h2>
              <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] leading-relaxed">
                We sent a verification link to{' '}
                <span className="font-medium text-[#292326] dark:text-[#F7F1F3]">
                  {unverifiedUser.email || 'your email address'}
                </span>
                . Click the link in your inbox, then continue below.
              </p>

              {error && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
                  {error}
                </div>
              )}
              {infoMessage && (
                <div role="status" className="p-3 rounded-xl bg-[#F3E4E8] dark:bg-[#35232C] text-xs text-[#6E3449] dark:text-[#D48DA3]">
                  {infoMessage}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setError('');
                    setInfoMessage('');
                    setLoading(true);
                    try {
                      const verified = await unverifiedUser.onReloadCheck();
                      if (!verified) {
                        setError('Email is not verified yet. Check your inbox (and spam folder) and click the link first.');
                      }
                    } catch (err: unknown) {
                      setError(formatAuthErrorMessage(err));
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#6E3449] hover:bg-[#5c2a3c] text-white text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {loading ? 'Checking status...' : "I've verified my email — Continue"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setError('');
                    setInfoMessage('');
                    setLoading(true);
                    try {
                      await unverifiedUser.onResendVerification();
                      setInfoMessage('Verification email sent again.');
                    } catch (err: unknown) {
                      setError(formatAuthErrorMessage(err));
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] text-xs font-medium hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
                >
                  Resend verification email
                </button>
                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      await unverifiedUser.onSignOut();
                    }}
                    className="text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]"
                  >
                    Use another account
                  </button>
                  <button
                    type="button"
                    onClick={onContinueAsVisitor}
                    className="inline-flex items-center gap-1 font-medium text-[#6E3449] dark:text-[#D48DA3] hover:underline"
                  >
                    Explore Public Feed
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30] mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); setFieldErrors({}); }}
              className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm'
                  : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); setFieldErrors({}); }}
              className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm'
                  : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => { setMode('reset'); setError(''); setFieldErrors({}); }}
              className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'reset'
                  ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm'
                  : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
              }`}
            >
              Reset
            </button>
          </div>

          <h2 className="font-display text-2xl font-semibold mb-1">
            {mode === 'login' && 'Welcome back to MISTI'}
            {mode === 'register' && 'Join MISTI'}
            {mode === 'reset' && 'Reset your password'}
          </h2>
          <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] mb-5">
            {mode === 'login' && 'Sign in with Google or your verified account credentials.'}
            {mode === 'register' && 'We collect only essential details. Date of birth is locked for age safety.'}
            {mode === 'reset' && 'Enter your email address to receive a secure reset link.'}
          </p>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
              {error}
            </div>
          )}

          {infoMessage && (
            <div role="status" className="mb-4 p-3 rounded-xl bg-[#F3E4E8] dark:bg-[#35232C] border border-[#EDE5E5] dark:border-[#362B30] text-xs text-[#6E3449] dark:text-[#D48DA3] flex items-center gap-2">
              <MailCheck className="w-4 h-4 shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] hover:bg-[#F3E4E8]/60 dark:hover:bg-[#35232C] text-sm font-medium flex items-center justify-center gap-2.5 transition-colors"
              >
                <span className="w-4 h-4 rounded-full bg-[#6E3449] text-white text-[10px] font-bold flex items-center justify-center">G</span>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-[#8A7D82]">
                <span className="h-px flex-1 bg-[#EDE5E5] dark:bg-[#362B30]" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-[#EDE5E5] dark:bg-[#362B30]" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-medium mb-1">Full name</label>
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E3449]"
                  />
                  {fieldErrors.fullName && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.fullName}</p>}
                </div>

                <div>
                  <label htmlFor="auth-username" className="block text-xs font-medium mb-1">Username</label>
                  <input
                    id="auth-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="your.username"
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E3449]"
                  />
                  {fieldErrors.username && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.username}</p>}
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium mb-1">Email address</label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E3449]"
              />
              {fieldErrors.email && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.email}</p>}
            </div>

            {mode !== 'reset' && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium mb-1">Password</label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 chars, upper, lower, number"
                    required
                    className="w-full px-3.5 py-2 pr-10 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E3449]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.password}</p>}
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-dob" className="block text-xs font-medium mb-1">
                    Date of birth <span className="text-[#8A7D82] font-normal">(used for age safety, never shown publicly)</span>
                  </label>
                  <input
                    id="auth-dob"
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E3449]"
                  />
                  {fieldErrors.dob && <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.dob}</p>}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#8A7D82] dark:text-[#B2A3A9] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#6E3449]"
                  />
                  <span>
                    I accept the{' '}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLegalTab('terms'); }}
                      className="text-[#6E3449] dark:text-[#D48DA3] font-medium underline"
                    >
                      Community Terms
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLegalTab('privacy'); }}
                      className="text-[#6E3449] dark:text-[#D48DA3] font-medium underline"
                    >
                      Privacy Policy
                    </button>
                    , and{' '}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLegalTab('copyright'); }}
                      className="text-[#6E3449] dark:text-[#D48DA3] font-medium underline"
                    >
                      Copyright Notice
                    </button>
                    . I confirm my date of birth is accurate and understand adult-only content is restricted for users under 18.
                  </span>
                </label>
                {fieldErrors.termsAccepted && <p className="text-[11px] text-rose-600">{fieldErrors.termsAccepted}</p>}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#6E3449] hover:bg-[#5c2a3c] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {loading
                ? 'Validating...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Account'
                : 'Send Reset Link'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#EDE5E5] dark:border-[#362B30] flex items-center justify-between">
            <span className="text-xs text-[#8A7D82]">Want to browse first?</span>
            <button
              type="button"
              onClick={onContinueAsVisitor}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E3449] dark:text-[#D48DA3] hover:underline"
            >
              Explore Public Feed
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
            </>
          )}
          <div className="mt-5 pt-4 border-t border-[#EDE5E5] dark:border-[#362B30] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">
            <span>{MISTI_COPYRIGHT_TEXT}</span>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setLegalTab('privacy')} className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline">
                Privacy Policy
              </button>
              <button type="button" onClick={() => setLegalTab('terms')} className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline">
                Terms
              </button>
              <button type="button" onClick={() => setLegalTab('copyright')} className="hover:text-[#6E3449] dark:hover:text-[#D48DA3] underline">
                Copyright
              </button>
            </div>
          </div>
        </div>
      </div>

      <LegalPoliciesModal
        isOpen={Boolean(legalTab)}
        initialTab={legalTab || 'privacy'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
};
