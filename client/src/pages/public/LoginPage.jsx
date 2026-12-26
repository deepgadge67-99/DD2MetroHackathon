import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, Card, InputField, Alert } from '../../components/common/UI.jsx';
import { getDashboardPath } from '../../utils/format.js';

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'customer@dadidadadrop.demo', desc: 'Book escorts & track trips' },
  { label: 'Captain (Verified)', email: 'captain1@dadidadadrop.demo', desc: 'Accept & verify handovers' },
  { label: 'Admin Supervisor', email: 'admin@dadidadadrop.demo', desc: 'Verify, approve & monitor' },
  { label: 'Parking Partner', email: 'partner@dadidadadrop.demo', desc: 'Manage lots & meeting points' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      showToast(`Welcome back, ${user.fullName}!`, 'success');
      const target = location.state?.from || getDashboardPath(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('DemoPassword@123');
    setError('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-12 gap-8 items-start">
      <Card className="md:col-span-7 space-y-6">
        <div>
          <h1 id="main-heading" tabIndex={-1} className="text-3xl font-extrabold text-brand-950 outline-none">
            Sign In
          </h1>
          <p className="text-stone-600 mt-1">Access your Dadi-Dada Drop account securely.</p>
        </div>

        {error && <Alert variant="error" title="Could not sign in">{error}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <InputField
            id="login-email"
            name="email"
            type="email"
            label="Email address"
            autoComplete="username"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            placeholder="you@example.com"
          />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-sm font-semibold text-warm-900">
                Password <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-800 hover:underline px-2 py-1"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              className="w-full min-h-[48px] rounded-xl border border-stone-400 px-4 py-2.5 text-base bg-white"
            />
          </div>

          <Button type="submit" size="lg" loading={submitting} className="w-full">
            <LogIn className="h-5 w-5" aria-hidden="true" />
            Sign In
          </Button>
        </form>

        <p className="text-sm text-stone-600 text-center">
          New to Dadi-Dada Drop?{' '}
          <Link to="/register" className="font-bold text-brand-800 hover:underline">
            Create an account
          </Link>
        </p>
      </Card>

      <Card className="md:col-span-5 bg-brand-50/70 border-brand-200 space-y-4">
        <div className="flex items-center gap-2 text-brand-900">
          <ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <h2 className="text-lg font-bold">Quick Demo Accounts</h2>
        </div>
        <p className="text-xs text-stone-600">
          Click any role below to autofill clearly labelled demo credentials (password: <code className="bg-white px-1.5 py-0.5 rounded border">DemoPassword@123</code>).
        </p>
        <div className="space-y-2.5">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.email}
              type="button"
              onClick={() => fillDemo(acct.email)}
              className="w-full text-left rounded-xl bg-white border border-brand-200 hover:border-brand-700 hover:bg-brand-50 p-3 transition-colors"
            >
              <p className="font-bold text-sm text-brand-950">{acct.label}</p>
              <p className="text-xs text-stone-600">{acct.desc}</p>
              <p className="text-xs text-brand-700 font-mono mt-0.5 truncate">{acct.email}</p>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
