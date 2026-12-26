import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, Card, InputField, SelectField, Alert } from '../../components/common/UI.jsx';
import { getDashboardPath } from '../../utils/format.js';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = ['CUSTOMER', 'CAPTAIN', 'PARKING_PARTNER'].includes(searchParams.get('role'))
    ? searchParams.get('role')
    : 'CUSTOMER';

  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: initialRole,
    preferredLanguage: 'en',
    city: 'Pune',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register(form);
      showToast('Account created successfully!', 'success');
      navigate(getDashboardPath(user.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
      <Card className="space-y-6">
        <div>
          <h1 id="main-heading" tabIndex={-1} className="text-3xl font-extrabold text-brand-950 outline-none">
            Create Your Account
          </h1>
          <p className="text-stone-600 mt-1">
            Join Dadi-Dada Drop as a family customer, trained captain applicant, or parking partner.
          </p>
        </div>

        {error && <Alert variant="error" title="Registration error">{error}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-warm-900">I want to join as</legend>
            <div className="grid sm:grid-cols-3 gap-2.5">
              {[
                { value: 'CUSTOMER', label: 'Customer', sub: 'Book escorts' },
                { value: 'CAPTAIN', label: 'Captain', sub: 'Assist elders' },
                { value: 'PARKING_PARTNER', label: 'Parking Partner', sub: 'List safe lots' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`flex flex-col rounded-xl border-2 p-3 cursor-pointer transition-colors ${
                    form.role === opt.value
                      ? 'border-brand-700 bg-brand-50'
                      : 'border-stone-200 hover:border-brand-300 bg-white'
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold text-sm text-brand-950">
                    <input
                      type="radio"
                      name="role"
                      value={opt.value}
                      checked={form.role === opt.value}
                      onChange={handleChange('role')}
                      className="accent-teal-700 h-4 w-4"
                    />
                    {opt.label}
                  </span>
                  <span className="text-xs text-stone-600 ml-6">{opt.sub}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <InputField
            id="reg-name"
            name="fullName"
            label="Full name"
            autoComplete="name"
            required
            value={form.fullName}
            onChange={handleChange('fullName')}
          />

          <InputField
            id="reg-email"
            name="email"
            type="email"
            label="Email address"
            autoComplete="username"
            autoCorrect="off"
            autoCapitalize="none"
            required
            value={form.email}
            onChange={handleChange('email')}
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <InputField
              id="reg-phone"
              name="phone"
              type="tel"
              label="Phone number"
              autoComplete="tel"
              required
              value={form.phone}
              onChange={handleChange('phone')}
              placeholder="+91-98XXXXXXXX"
            />
            <InputField
              id="reg-city"
              name="city"
              label="City"
              autoComplete="address-level2"
              value={form.city}
              onChange={handleChange('city')}
            />
          </div>

          <SelectField
            id="reg-lang"
            name="preferredLanguage"
            label="Preferred language"
            value={form.preferredLanguage}
            onChange={handleChange('preferredLanguage')}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="mr">मराठी (Marathi)</option>
          </SelectField>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="reg-password" className="text-sm font-semibold text-warm-900">
                Password <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-800 hover:underline"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="reg-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={8}
              aria-describedby="reg-pw-hint"
              required
              value={form.password}
              onChange={handleChange('password')}
              className="w-full min-h-[48px] rounded-xl border border-stone-400 px-4 py-2.5 text-base bg-white"
            />
            <span id="reg-pw-hint" className="text-xs text-stone-600">
              Minimum 8 characters, with at least 1 uppercase letter and 1 number.
            </span>
          </div>

          {form.role === 'CAPTAIN' && (
            <Alert variant="info" title="Verification Required">
              Captain accounts start in <strong>Pending</strong> status. You will not receive bookings until an Admin Supervisor verifies your identity, background check, and 3 mandatory training modules.
            </Alert>
          )}

          <Button type="submit" size="lg" loading={submitting} className="w-full">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            Create Account
          </Button>
        </form>

        <p className="text-sm text-stone-600 text-center">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-brand-800 hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
