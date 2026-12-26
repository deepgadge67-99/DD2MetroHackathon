import { ShieldCheck, Heart, Ban, AlertTriangle } from 'lucide-react';
import { Card, PageHeader, Alert } from '../../components/common/UI.jsx';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <PageHeader
        title="About Dadi-Dada Drop"
        subtitle="Building kinder, safer, congestion-free cities by connecting legal parking with verified human mobility assistance."
      />

      <Card className="space-y-4">
        <h2 className="text-xl font-bold text-brand-950">Why We Built This</h2>
        <p className="text-stone-700 leading-relaxed">
          In busy Indian commercial hubs, families avoid distant legal parking because walking from remote lots can be exhausting or unsafe for elderly parents and people with limited mobility. Drivers stop directly on congested main roads, risking passenger safety and slowing traffic for everyone.
        </p>
        <p className="text-stone-700 leading-relaxed">
          <strong>Dadi-Dada Drop</strong> solves both sides of the problem simultaneously: drivers park legally and calmly, while a trained, background-checked captain escorts passengers from shaded, ramp-accessible meeting points straight to the destination — and safely back again.
        </p>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="space-y-3 border-emerald-200">
          <div className="flex items-center gap-2 text-emerald-800">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            <h2 className="text-lg font-bold">Our Non-Negotiable Safety Standards</h2>
          </div>
          <ul className="space-y-2 text-sm text-stone-700 list-disc pl-5">
            <li>Identity and background verification before any captain can go online.</li>
            <li>Three mandatory approved training modules (Mobility, Dignity &amp; Consent, Emergency Protocol).</li>
            <li>Explicit passenger consent recorded before outbound or return escort begins.</li>
            <li>Multi-factor handover (QR + 6-digit OTP or Printed Trip Card + OTP) with replay protection.</li>
            <li>Automatic supervisor escalation if handover verification fails.</li>
          </ul>
        </Card>

        <Card className="space-y-3 border-red-200">
          <div className="flex items-center gap-2 text-red-800">
            <Ban className="h-6 w-6" aria-hidden="true" />
            <h2 className="text-lg font-bold">What Our Captains Never Do</h2>
          </div>
          <ul className="space-y-2 text-sm text-stone-700 list-disc pl-5">
            <li>Never leave a passenger unattended at any point during an active trip.</li>
            <li>Never force a passenger to accept assistance or assume lack of decision-making ability due to age.</li>
            <li>Never perform physical or clinical lifting without proper training and equipment.</li>
            <li>Never complete an unverified handover or release a passenger to an unauthorized recipient.</li>
            <li>Never act as or claim to be qualified medical caregivers.</li>
          </ul>
        </Card>
      </div>

      <Alert variant="warning" title="Clear Service Limitations">
        <span className="inline-flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            This MVP provides <strong>non-medical mobility assistance and human escort services only</strong>. Medical care, emergency ambulance transport, and clinical patient handling must be arranged separately through qualified medical providers.
          </span>
        </span>
      </Alert>

      <Card className="bg-brand-50/70 border-brand-200 flex items-start gap-4">
        <Heart className="h-8 w-8 text-brand-700 shrink-0 mt-1" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-bold text-brand-950">Technology Supports Human Care</h2>
          <p className="text-sm text-stone-700 mt-1">
            We design for dignity, autonomy, and inclusion — including large accessible controls, Marathi/Hindi/English language options, opt-in-only GPS tracking, and printable trip cards for seniors who prefer not to use smartphones.
          </p>
        </div>
      </Card>
    </div>
  );
}
