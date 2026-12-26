import { Link } from 'react-router-dom';
import { ShieldCheck, QrCode, RefreshCw, ParkingSquare, UserCheck, ArrowRight } from 'lucide-react';
import { Card, PageHeader } from '../../components/common/UI.jsx';

export function HowItWorksPage() {
  const scoring = [
    { factor: 'Assistance Competency Match', weight: '25 pts', desc: 'Must hold matching skill (hard gate) + extra mobility versatility.' },
    { factor: 'Distance to Parking Lot', weight: '25 pts', desc: 'Distance is NEVER the sole deciding factor.' },
    { factor: 'Approved Training Depth', weight: '15 pts', desc: '3 mandatory modules required before eligibility + bonus for extra training.' },
    { factor: 'Service & Safety Rating', weight: '15 pts', desc: 'Verified customer safety and patience ratings.' },
    { factor: 'Workload Balance', weight: '10 pts', desc: 'Avoids overloading a single captain; prevents double assignments.' },
    { factor: 'Customer & Language Preference', weight: '10 pts', desc: 'Matches Marathi, Hindi, or English speaking comfort when possible.' },
  ];

  const lifecycle = [
    { icon: ParkingSquare, title: '1. Book Legal Parking & Meeting Point', body: 'Pick an admin-approved parking plaza, shaded meeting point, destination, and mobility need.' },
    { icon: UserCheck, title: '2. Atomic Captain Assignment', body: 'Only verified, background-checked, trained, and available captains enter the scoring pool. DB transactions block duplicate assignments.' },
    { icon: ShieldCheck, title: '3. Meet & Record Consent', body: 'Captain greets passenger at the shaded bay and records voluntary consent before walking escort starts.' },
    { icon: QrCode, title: '4. Multi-Factor Safe Handover', body: 'Customer shows single-use QR or printed trip card code plus 6-digit OTP. Failed checks escalate to supervisor immediately.' },
    { icon: RefreshCw, title: '5. One-Tap Return Escort', body: 'When shopping or the visit ends, request return assistance to get escorted back to your parked car.' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <PageHeader
        title="How Dadi-Dada Drop Works"
        subtitle="Transparent end-to-end human escort workflow, backed by verified safety rules and fair captain scoring."
      />

      <ol className="space-y-4">
        {lifecycle.map((step) => (
          <li key={step.title}>
            <Card className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-brand-100 text-brand-800 flex items-center justify-center shrink-0">
                <step.icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-brand-950">{step.title}</h2>
                <p className="text-sm text-stone-700 mt-1 leading-relaxed">{step.body}</p>
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <Card className="space-y-4">
        <h2 className="text-xl font-bold text-brand-950">Documented Captain Assignment Scoring Model (100 Points)</h2>
        <p className="text-sm text-stone-600">
          Before scoring begins, hard eligibility gates permanently exclude any unverified, background-unchecked, suspended, busy, or untrained captain.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <caption className="visually-hidden">Captain scoring weights out of 100 points</caption>
            <thead>
              <tr className="border-b-2 border-brand-200 text-brand-900">
                <th scope="col" className="py-3 pr-4 font-bold">Factor</th>
                <th scope="col" className="py-3 pr-4 font-bold">Weight</th>
                <th scope="col" className="py-3 font-bold">How It Works</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {scoring.map((row) => (
                <tr key={row.factor}>
                  <td className="py-3 pr-4 font-semibold text-warm-900">{row.factor}</td>
                  <td className="py-3 pr-4 font-bold text-brand-800 whitespace-nowrap">{row.weight}</td>
                  <td className="py-3 text-stone-600">{row.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="text-center">
        <Link
          to="/register"
          className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-brand-700 text-white font-bold hover:bg-brand-800 shadow-sm min-h-[52px]"
        >
          Start Your First Booking
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
