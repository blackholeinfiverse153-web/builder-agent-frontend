import React, { useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../components/common/fieldStyles';

/** The two ways in. "Create Account" and "Register Account" are kept verbatim for the browser checks. */
const TABS = [
  { id: 'auth-tab-signin', label: 'Sign in', register: false },
  { id: 'auth-tab-register', label: 'Create Account', register: true },
] as const;

export const LoginPage: React.FC = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [validationError, setValidationError] = useState<{ field: 'email' | 'password'; text: string } | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const { login, register, loading, error, clearError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/';

  const choose = (register: boolean, focus = false) => {
    setIsRegister(register);
    clearError();
    setValidationError(null);
    if (focus) tabs.current[register ? 1 : 0]?.focus();
  };

  // Arrow keys, Home and End move between the two tabs (the tablist keyboard pattern).
  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowLeft'
        ? !isRegister
        : event.key === 'Home'
          ? false
          : event.key === 'End'
            ? true
            : null;
    if (next === null) return;
    event.preventDefault();
    choose(next, true);
  };

  const validate = () => {
    setValidationError(null);
    clearError();
    if (!email.trim() || !email.includes('@')) {
      setValidationError({ field: 'email', text: 'Enter your email address, for example name@example.com.' });
      return false;
    }
    if (password.length < 6) {
      setValidationError({ field: 'password', text: 'Use a password with at least 6 characters.' });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      if (isRegister) {
        await register(email, password, fullName.trim() || undefined);
      } else {
        await login(email, password);
      }
      navigate(from, { replace: true });
    } catch {
      // Error is stored in auth context
    }
  };

  const message = validationError?.text || error;
  // A field points at the error that concerns it (any server error concerns both) and at its hint.
  const describedBy = (field: 'email' | 'password') =>
    [
      message && (!validationError || validationError.field === field) ? 'auth-error' : null,
      field === 'password' && isRegister ? 'login-password-hint' : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div className="relative min-h-screen bg-surface-950 flex flex-col justify-center items-center px-4 pb-10 pt-16 sm:pt-4 selection:bg-brand-500 selection:text-on-accent">
      {/* Theme toggle, so the theme can be switched before signing in. On phones the page keeps
          64px (pt-16) above the lockup, so at 320px the heading never runs into the toggle. */}
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <header className="mb-6 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-100 text-base font-bold text-surface-950"
          >
            B
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-white">BHIV Builder</h1>
            <p className="text-sm text-surface-300">Plan, build and review work with your mentor.</p>
          </div>
        </header>

        <div className="rounded-lg border border-surface-800 bg-surface-900 p-6 sm:p-8">
          <div role="tablist" aria-label="Your account" className="mb-6 flex border-b border-surface-800">
            {TABS.map((tab, index) => {
              const selected = tab.register === isRegister;
              return (
                <button
                  key={tab.id}
                  ref={(element) => {
                    tabs.current[index] = element;
                  }}
                  id={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="auth-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => choose(tab.register)}
                  onKeyDown={onTabKey}
                  className={`-mb-px flex-1 border-b-2 pb-3 text-center text-sm transition-colors ${
                    selected
                      ? 'border-current font-semibold text-white'
                      : 'border-transparent font-medium text-surface-400 hover:text-surface-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div id="auth-panel" role="tabpanel" aria-labelledby={isRegister ? 'auth-tab-register' : 'auth-tab-signin'}>
            {message && (
              <div
                id="auth-error"
                role="alert"
                className="mb-5 flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">{message}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {isRegister && (
                <div>
                  <label htmlFor="login-name" className={FIELD_LABEL_CLASS}>
                    Full name (optional)
                  </label>
                  <input
                    id="login-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={`${FIELD_CLASS} mt-1.5 py-2.5`}
                  />
                </div>
              )}

              <div>
                <label htmlFor="login-email" className={FIELD_LABEL_CLASS}>
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  aria-invalid={validationError?.field === 'email' || undefined}
                  aria-describedby={describedBy('email')}
                  className={`${FIELD_CLASS} mt-1.5 py-2.5`}
                />
              </div>

              <div>
                <label htmlFor="login-password" className={FIELD_LABEL_CLASS}>
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-invalid={validationError?.field === 'password' || undefined}
                  aria-describedby={describedBy('password')}
                  className={`${FIELD_CLASS} mt-1.5 py-2.5`}
                />
                {isRegister && (
                  <p id="login-password-hint" className="mt-1.5 text-sm text-surface-400">
                    At least 6 characters.
                  </p>
                )}
              </div>

              <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" loading={loading}>
                {isRegister ? 'Register Account' : 'Sign in'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
