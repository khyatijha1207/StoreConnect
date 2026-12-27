import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Check, Eye, EyeOff, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { Logo } from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';
import { api, getErrorMessage } from '../../services/api';
import { getHomePathForRole } from '../../routes/ProtectedRoute';

const RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter (a-z)', test: (p) => /[a-z]/.test(p) },
  { label: 'One number (0-9)', test: (p) => /[0-9]/.test(p) },
  { label: 'One special symbol (!@#$...)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export function ChangePasswordPage() {
  const { user, completePasswordChange, logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const allPassed = RULES.every((r) => r.test(newPassword));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!allPassed) {
      setError('Please meet all password strength requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    try {
      setSubmitting(true);
      const { data } = await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      completePasswordChange(data.token, data.user);
      toast.success('Password updated! Welcome to StoreConnect.');
      navigate(getHomePathForRole(data.user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg card p-7 sm:p-9 shadow-card">
        <div className="flex items-center justify-between mb-6">
          <Logo />
          <button
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            className="text-xs font-semibold text-slate-500 hover:text-red-600"
          >
            Sign Out
          </button>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 mb-6">
          <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <p className="font-bold text-sm">Mandatory First-Login Password Change</p>
            <p className="mt-1">
              Hi <span className="font-semibold">{user?.name}</span>, dashboard and API access are locked until you replace your temporary password with a strong personal password.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Temporary / Current Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type={show ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="input-field pl-10 pr-10"
                placeholder="Enter your temporary password"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              New Password
            </label>
            <input
              type={show ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="input-field"
              placeholder="Create a strong password"
            />
            <ul className="mt-2.5 grid sm:grid-cols-2 gap-1.5">
              {RULES.map((rule) => {
                const ok = rule.test(newPassword);
                return (
                  <li key={rule.label} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                    <Check className="h-3.5 w-3.5" /> {rule.label}
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Confirm New Password
            </label>
            <input
              type={show ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="input-field"
              placeholder="Re-enter your new password"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
            {submitting ? 'Updating Password...' : 'Save Password & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
