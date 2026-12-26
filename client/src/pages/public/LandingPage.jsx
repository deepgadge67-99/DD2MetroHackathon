import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  MapPin,
  HeartHandshake,
  QrCode,
  PhoneCall,
  CheckCircle2,
  ParkingSquare,
  ArrowRight,
  Users,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { Card } from '../../components/common/UI.jsx';

export function LandingPage() {
  const { t } = useLanguage();

  const pillars = [
    {
      icon: ParkingSquare,
      title: 'Park Far, Stress Free',
      desc: 'Choose approved civic parking lots with shaded benches, ramps, and zero roadside congestion.',
    },
    {
      icon: ShieldCheck,
      title: 'Verified & Trained Captains',
      desc: 'Every captain passes identity verification, background checks, and 3 mandatory dignity & mobility trainings.',
    },
    {
      icon: QrCode,
      title: 'Safe Dual-Check Handover',
      desc: 'Short-lived QR code plus 6-digit OTP, printed card fallback, and explicit passenger consent.',
    },
    {
      icon: HeartHandshake,
      title: 'Human First, Always',
      desc: 'Technology coordinates booking and safety — warmth, patience, and walking support stay genuinely human.',
    },
  ];

  const steps = [
    { num: '1', title: 'Select Approved Parking', desc: 'Pick a legal, accessible parking plaza and shaded meeting point.' },
    { num: '2', title: 'Match a Trained Captain', desc: 'Our multi-factor scoring assigns a verified, available captain — never unverified staff.' },
    { num: '3', title: 'Consent & Gentle Escort', desc: 'Passenger consent is recorded before walking support or wheelchair escort begins.' },
    { num: '4', title: 'Verified Return & Handover', desc: 'Request return help anytime and confirm safe drop-off with QR + OTP verification.' },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-50 via-white to-teal-100/70 border-b border-brand-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-verified-bg border border-verified-border text-verified-text text-sm font-semibold">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {t('hero.badge')}
            </span>

            <h1 id="main-heading" tabIndex={-1} className="text-4xl sm:text-5xl font-extrabold text-brand-950 leading-[1.12] tracking-tight outline-none">
              {t('hero.title')}
            </h1>

            <p className="text-lg sm:text-xl text-stone-700 max-w-2xl leading-relaxed">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-brand-700 text-white font-bold text-base hover:bg-brand-800 shadow-elevated min-h-[52px]"
              >
                {t('hero.ctaBook')}
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                to="/how-it-works"
                className="inline-flex items-center gap-2 px-6 py-4 rounded-xl border-2 border-brand-700 bg-white text-brand-900 font-bold text-base hover:bg-brand-50 min-h-[52px]"
              >
                {t('hero.ctaHow')}
              </Link>
              <Link
                to="/register?role=CAPTAIN"
                className="inline-flex items-center gap-2 px-5 py-4 rounded-xl text-brand-800 font-semibold text-base hover:bg-brand-100/70 min-h-[52px]"
              >
                {t('hero.ctaCaptain')}
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-sm font-medium text-stone-700">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" /> Non-medical mobility escort</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" /> Printed card for non-smartphone elders</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" /> English · हिन्दी · मराठी</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="bg-white/95 border-brand-200 shadow-elevated space-y-5 p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Live Trip Safety Preview</p>
                  <p className="text-lg font-extrabold text-brand-950">Deccan Civic Parking → FC Road</p>
                </div>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-verified-bg border border-verified-border text-verified-text text-xs font-bold">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                </span>
              </div>

              <div className="space-y-3 text-sm">
                {[
                  { icon: MapPin, text: 'Shaded Meeting Point: Gate A Elevator Bench', sub: 'Ramp available · Seated waiting' },
                  { icon: Users, text: 'Captain Prakash Jadhav (Score: 93.5/100)', sub: 'Background checked · 3/3 Trainings approved' },
                  { icon: Sparkles, text: 'Passenger Consent Recorded', sub: 'Verbal confirmation · Voluntary pace' },
                  { icon: QrCode, text: 'Safe Handover Ready (QR + 6-Digit OTP)', sub: 'Single-use token + Printed card backup' },
                ].map((item) => (
                  <div key={item.text} className="flex items-start gap-3 rounded-xl bg-brand-50/70 border border-brand-100 p-3">
                    <item.icon className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-warm-900">{item.text}</p>
                      <p className="text-xs text-stone-600">{item.sub}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-brand-100 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> Zero main-road parking stop</span>
                <span className="font-semibold text-brand-800">Test Mode Ready</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl font-extrabold text-brand-950">Designed for Elder Dignity &amp; Cleaner Roads</h2>
          <p className="text-stone-600 mt-2">
            Every rule in Dadi-Dada Drop puts human safety, informed consent, and legal parking first.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map((p) => (
            <Card key={p.title} className="flex flex-col gap-3">
              <div className="h-12 w-12 rounded-xl bg-brand-100 text-brand-800 flex items-center justify-center">
                <p.icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-brand-950">{p.title}</h3>
              <p className="text-sm text-stone-600 leading-relaxed">{p.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="bg-white border-y border-brand-100 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold text-brand-950 text-center mb-10">How Dadi-Dada Drop Works</h2>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((s) => (
              <li key={s.num} className="rounded-2xl bg-brand-50/70 border border-brand-100 p-6 space-y-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 text-white font-extrabold text-lg">
                  {s.num}
                </span>
                <h3 className="text-lg font-bold text-brand-950 pt-1">{s.title}</h3>
                <p className="text-sm text-stone-600">{s.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-3xl bg-brand-800 text-white p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-elevated">
          <div className="space-y-2 text-center md:text-left">
            <h2 className="text-2xl sm:text-3xl font-extrabold">{t('taglineFull')}</h2>
            <p className="text-brand-100 max-w-xl">
              Try the full platform right now as a Customer, Captain, Admin Supervisor, or Parking Partner.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-brand-900 font-bold hover:bg-brand-50 min-h-[48px]"
            >
              Try Demo Login
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border-2 border-brand-200 text-white font-semibold hover:bg-brand-700 min-h-[48px]"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              Care Desk
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
