import { useState } from 'react';
import { PhoneCall, Mail, Clock, ShieldAlert } from 'lucide-react';
import { Card, PageHeader, InputField, TextareaField, Button, Alert } from '../../components/common/UI.jsx';

export function ContactSupportPage() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    setName('');
    setPhone('');
    setMessage('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <PageHeader
        title="Contact &amp; Support"
        subtitle="We are here to help families, seniors, captains, and parking partners in English, Hindi, and Marathi."
      />

      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-5 space-y-4">
          <Card className="space-y-4">
            <h2 className="text-lg font-bold text-brand-950">Direct Care Desk (Demo)</h2>
            <div className="flex items-start gap-3 text-sm">
              <PhoneCall className="h-5 w-5 text-brand-700 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold text-warm-900">1800-000-DADI (Toll Free)</p>
                <p className="text-stone-600">For trip support, printed card help, or handover assistance.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm">
              <Mail className="h-5 w-5 text-brand-700 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold text-warm-900">care@dadidadadrop.demo</p>
                <p className="text-stone-600">General questions &amp; parking partner inquiries.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm">
              <Clock className="h-5 w-5 text-brand-700 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold text-warm-900">Daily 06:00 AM – 11:00 PM</p>
                <p className="text-stone-600">24x7 escalation line for active trip safety alerts.</p>
              </div>
            </div>
          </Card>

          <Alert variant="error" title="Medical Emergency?">
            <span className="inline-flex items-start gap-1.5">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>For medical emergencies, please dial <strong>108 / 112</strong> immediately. Dadi-Dada Drop provides non-medical mobility escort only.</span>
            </span>
          </Alert>
        </div>

        <Card className="md:col-span-7 space-y-5">
          <h2 className="text-lg font-bold text-brand-950">Send a Message</h2>
          {sent && (
            <Alert variant="success" title="Request Received">
              Thank you for reaching out. Our Care Desk team will call you back shortly in your preferred language.
            </Alert>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <InputField id="sup-name" label="Your Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <InputField id="sup-phone" type="tel" label="Phone Number" required value={phone} onChange={(e) => setPhone(e.target.value)} />
            <TextareaField id="sup-msg" label="How can we help?" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} />
            <Button type="submit" size="md">Send Support Request</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
