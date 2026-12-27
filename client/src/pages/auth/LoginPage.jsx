import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight, ShieldCheck, Scale, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Logo } from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';
import { api, getErrorMessage } from '../../services/api';
import { getHomePathForRole } from '../../routes/ProtectedRoute';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotSending, setForgotSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    try {
      setLoading(true);
      const data = await login(email.trim(), password);
      if (remember) localStorage.setItem('sc_last_email', email.trim());
      else localStorage.removeItem('sc_last_email');

      if (data.mustChangePassword) {
        toast('Please set a new permanent password to continue.', { icon: '🔐' });
        navigate('/change-password', { replace: true });
      } else {
        toast.success(`Welcome back, ${data.user.name}!`);
        navigate(getHomePathForRole(data.user.role), { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    try {
      setForgotSending(true);
      const { data } = await api.post('/auth/forgot-password', {
        email: forgotEmail.trim(),
        note: forgotNote.trim(),
      });
      toast.success(data.message);
      setForgotOpen(false);
      setForgotEmail('');
      setForgotNote('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setForgotSending(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-cream-100">
      {/* LEFT SIDE — Full-height fresh grocery visual panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-brand-950 p-10 xl:p-14 text-white">
        {/* Background layered grocery studio photography */}
        <div className="absolute inset-0 grid grid-cols-2 gap-1 opacity-45">
          <img src="/images/cat-vegetables.jpg" alt="" className="h-full w-full object-cover" />
          <img src="/images/cat-grains.jpg" alt="" className="h-full w-full object-cover" />
          <img src="/images/cat-fruits.jpg" alt="" className="h-full w-full object-cover" />
          <img src="/images/cat-spices.jpg" alt="" className="h-full w-full object-cover" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-brand-950/92 via-brand-900/85 to-brand-950/90" />

        <div className="relative z-10">
          <Link to="/">
            <Logo light />
          </Link>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-harvest-400/20 border border-harvest-400/30 px-3.5 py-1.5 text-xs font-bold text-harvest-300">
            Hyperlocal Kirana Marketplace
          </span>
          <h1 className="font-display text-4xl xl:text-5xl font-extrabold leading-[1.1]">
            Your Local Stores,{' '}
            <span className="text-limeaccent-400">Just One Click</span> Away.
          </h1>
          <p className="text-base text-brand-100/85 leading-relaxed">
            Sign in with your assigned StoreConnect credentials to manage inventory, compare neighborhood prices, approve actual-weight bills, or oversee the platform.
          </p>

          <div className="grid grid-cols-3 gap-4 pt-4">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <ShieldCheck className="h-5 w-5 text-limeaccent-400" />
              <p className="mt-2 text-xs font-bold text-white">Controlled Access</p>
              <p className="text-[11px] text-brand-100/70">Admin-provisioned accounts</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <Scale className="h-5 w-5 text-harvest-400" />
              <p className="mt-2 text-xs font-bold text-white">Fair Billing</p>
              <p className="text-[11px] text-brand-100/70">Exact weight approval</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
              <Sparkles className="h-5 w-5 text-limeaccent-400" />
              <p className="mt-2 text-xs font-bold text-white">Smart AI</p>
              <p className="text-[11px] text-brand-100/70">Budget & recommendations</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-brand-100/55">
          StoreConnect Enterprise Portal · Unified authentication for Super Admin, Shopkeeper & Customer
        </p>
      </div>

      {/* RIGHT SIDE — Elegant Login Card */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <Link to="/">
              <Logo />
            </Link>
          </div>

          <div className="card p-7 sm:p-9 shadow-card">
            <div className="mb-6">
              <span className="badge bg-brand-50 text-brand-800 border border-brand-100">
                Secure Portal Sign In
              </span>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-brand-950">
                Welcome back
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter the email and password issued by your StoreConnect Administrator.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-800"
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-cream-300 text-brand-800 focus:ring-brand-700"
                  />
                  Remember email
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotOpen(true);
                  }}
                  className="text-xs font-bold text-brand-800 hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full !py-3 mt-2">
                {loading ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In to StoreConnect <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Security notice — intentionally NO public self-signup link */}
            <div className="mt-6 rounded-xl bg-cream-50 border border-cream-200 p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-brand-700 shrink-0 mt-0.5" />
              <p>
                <span className="font-bold text-brand-950">Controlled Registration:</span> Public self-signup is disabled. Contact the StoreConnect Super Admin to receive your account credentials.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            <Link to="/" className="font-semibold text-brand-800 hover:underline">
              ← Back to StoreConnect Marketplace
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot Password Request Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-cream-200">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-brand-950">Request Password Reset</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your request will be queued for the Super Admin to issue a new temporary password.
                </p>
              </div>
              <button onClick={() => setForgotOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-cream-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleForgotSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Registered Email</label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="input-field"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Note (optional)</label>
                <textarea
                  rows={3}
                  value={forgotNote}
                  onChange={(e) => setForgotNote(e.target.value)}
                  className="input-field"
                  placeholder="Any helpful details for the administrator..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setForgotOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={forgotSending} className="btn-primary">
                  {forgotSending ? 'Submitting...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
