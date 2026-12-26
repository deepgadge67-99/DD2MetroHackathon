import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X, ShieldAlert } from 'lucide-react';
import { AccessibilityLogo, LanguageSwitcher } from '../components/common/Brand.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getDashboardPath } from '../utils/format.js';

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  const navLinks = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/how-it-works', label: t('nav.howItWorks') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.support') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-brand-50/30">
      <a href="#main-content" className="skip-link visually-hidden">
        {t('common.skipToContent')}
      </a>

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-brand-100 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0" aria-label="Dadi-Dada Drop Home">
            <AccessibilityLogo showTagline />
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    isActive ? 'bg-brand-100 text-brand-900' : 'text-stone-700 hover:bg-brand-50 hover:text-brand-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher />
            {user ? (
              <>
                <Link
                  to={getDashboardPath(user.role)}
                  className="px-4 py-2.5 rounded-xl bg-brand-700 text-white text-sm font-semibold hover:bg-brand-800"
                >
                  {t('nav.dashboard')}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-stone-700 hover:bg-brand-50"
                >
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-brand-900 hover:bg-brand-50"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="px-5 py-2.5 rounded-xl bg-brand-700 text-white text-sm font-semibold hover:bg-brand-800 shadow-sm"
                >
                  {t('nav.register')}
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden p-2.5 rounded-xl border border-brand-200 text-brand-900"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>

        {menuOpen && (
          <nav aria-label="Mobile" className="md:hidden border-t border-brand-100 bg-white px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className="block px-4 py-3 rounded-xl font-semibold text-stone-800 hover:bg-brand-50"
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-brand-100">
              <LanguageSwitcher />
              <div className="flex gap-2">
                {user ? (
                  <Link
                    to={getDashboardPath(user.role)}
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-brand-700 text-white text-sm font-semibold"
                  >
                    {t('nav.dashboard')}
                  </Link>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMenuOpen(false)} className="px-4 py-2.5 rounded-xl border border-brand-700 text-brand-800 text-sm font-semibold">
                      {t('nav.login')}
                    </Link>
                    <Link to="/register" onClick={() => setMenuOpen(false)} className="px-4 py-2.5 rounded-xl bg-brand-700 text-white text-sm font-semibold">
                      {t('nav.register')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-brand-950 text-brand-50 mt-16 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="text-xl font-extrabold tracking-tight">{t('brand')}</p>
            <p className="text-brand-200 font-medium mt-1">{t('taglineFull')}</p>
            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-brand-900/70 border border-brand-800 p-3.5 text-xs text-brand-100">
              <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{t('disclaimer')}</p>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-300 mb-3">Platform</h2>
            <ul className="space-y-2 text-sm text-brand-100">
              <li><Link to="/how-it-works" className="hover:underline">How It Works</Link></li>
              <li><Link to="/about" className="hover:underline">About & Safety Ethics</Link></li>
              <li><Link to="/register" className="hover:underline">Book or Join as Captain</Link></li>
              <li><Link to="/contact" className="hover:underline">Support & Accessibility</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-300 mb-3">Helpline (Demo)</h2>
            <ul className="space-y-2 text-sm text-brand-100">
              <li>24x7 Care Desk: 1800-000-DADI</li>
              <li>Email: care@dadidadadrop.demo</li>
              <li>Languages: English · हिन्दी · मराठी</li>
              <li className="text-brand-300 text-xs pt-2">Payments run in Razorpay Test Mode</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-brand-900 py-4 text-center text-xs text-brand-300">
          © {new Date().getFullYear()} Dadi-Dada Drop. Built with human-first accessibility & verified safety.
        </div>
      </footer>
    </div>
  );
}
