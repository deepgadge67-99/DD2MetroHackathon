import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { LandingPage } from '../pages/public/LandingPage.jsx';
import { LoginPage } from '../pages/public/LoginPage.jsx';
import { StatusPill, InputField, Button } from '../components/common/UI.jsx';
import { LanguageSwitcher } from '../components/common/Brand.jsx';
import { formatINR, getDashboardPath } from '../utils/format.js';

function renderWithProviders(ui) {
  return render(
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}

describe('Dadi-Dada Drop — Frontend Accessibility, Branding & Localization Tests', () => {
  it('renders LandingPage with accessible headline, CTAs, and human-first pillars', () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Safe, Gentle Escorts/i);
    expect(screen.getByRole('link', { name: /Book an Escort/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /See How It Works/i })).toBeInTheDocument();
  });

  it('switches UI language live between English, Hindi, and Marathi', () => {
    renderWithProviders(
      <>
        <LanguageSwitcher />
        <LandingPage />
      </>
    );

    fireEvent.click(screen.getByRole('button', { name: /मराठी/i }));
    expect(document.documentElement.lang).toBe('mr');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/कायदेशीर पार्किंगपासून/);

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(document.documentElement.lang).toBe('hi');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/वैध पार्किंग से/);

    fireEvent.click(screen.getByRole('button', { name: /English/i }));
    expect(document.documentElement.lang).toBe('en');
  });

  it('renders LoginPage with labeled inputs, password visibility toggle, and demo quick-fill buttons', () => {
    renderWithProviders(<LoginPage />);
    const emailInput = screen.getByLabelText(/Email address/i);
    const pwInput = screen.getByLabelText(/Password/i);
    expect(emailInput).toBeInTheDocument();
    expect(pwInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /Show password/i });
    fireEvent.click(toggleBtn);
    expect(pwInput).toHaveAttribute('type', 'text');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Admin Supervisor/i }));
    expect(emailInput).toHaveValue('admin@dadidadadrop.demo');
  });

  it('exposes non-color status labels and icons on StatusPill', () => {
    render(<StatusPill status="VERIFIED" />);
    expect(screen.getByText('Verified')).toBeInTheDocument();

    render(<StatusPill status="HANDOVER_FAILED" />);
    expect(screen.getByText('Handover Failed')).toBeInTheDocument();
  });

  it('links InputField errors with aria-invalid and role="alert"', () => {
    render(<InputField id="test-otp" label="OTP Code" error="Enter 6 digits" />);
    const input = screen.getByLabelText(/OTP Code/i);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter 6 digits');
  });

  it('disables Button when loading and formats currency & role paths accurately', () => {
    render(<Button loading>Saving</Button>);
    expect(screen.getByRole('button', { name: /Saving/i })).toBeDisabled();
    expect(formatINR(14900)).toBe('₹149.00');
    expect(getDashboardPath('ADMIN')).toBe('/admin');
    expect(getDashboardPath('CAPTAIN')).toBe('/captain');
    expect(getDashboardPath('PARKING_PARTNER')).toBe('/partner');
    expect(getDashboardPath('CUSTOMER')).toBe('/customer');
  });
});
