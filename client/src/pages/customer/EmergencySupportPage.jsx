import { useState, useEffect } from 'react';
import { ShieldAlert, PhoneCall } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, SelectField, TextareaField, Button, Alert, StatusPill } from '../../components/common/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export function EmergencySupportPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [form, setForm] = useState({ category: 'SOS_EMERGENCY', severity: 'HIGH', description: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadReports = () => {
    api.get('/safety/reports/my').then((res) => setReports(res.data.data || []));
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/safety/reports', form);
      showToast('Safety report submitted and supervisor alerted!', 'success');
      setForm({ category: 'DELAY', severity: 'MEDIUM', description: '' });
      loadReports();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Emergency &amp; Safety Support" subtitle="Immediate supervisor escalation for any concern during an escort." />

      <Alert variant="error" title="Urgent Medical Emergency?">
        <span className="inline-flex items-center gap-2">
          <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
          Call <strong>108 / 112</strong> immediately. Operations Care Desk (Demo): <strong>1800-000-DADI</strong>.
        </span>
      </Alert>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-red-700" aria-hidden="true" />
          Report Safety Concern / Trigger SOS
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <SelectField id="sr-cat" label="Category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
              <option value="SOS_EMERGENCY">Emergency SOS</option>
              <option value="HANDOVER_FAILURE">Handover Concern</option>
              <option value="FALL_RISK">Fall / Accessibility Hazard</option>
              <option value="DELAY">Captain Delay</option>
              <option value="CONDUCT">Conduct Issue</option>
              <option value="OTHER">Other</option>
            </SelectField>
            <SelectField id="sr-sev" label="Severity" value={form.severity} onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical (Instant Escalation)</option>
            </SelectField>
          </div>
          <TextareaField id="sr-desc" label="Description" required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          <Button type="submit" variant="danger" loading={submitting}>Submit Safety Report</Button>
        </form>
      </Card>

      {reports.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-brand-950">Your Submitted Reports</h2>
          <div className="divide-y divide-brand-100">
            {reports.map((r) => (
              <div key={r.id} className="py-3 flex flex-wrap items-start justify-between gap-2 text-sm">
                <div>
                  <p className="font-bold text-warm-900">{r.reportCode} · {r.category.replace(/_/g, ' ')}</p>
                  <p className="text-stone-600">{r.description}</p>
                  <p className="text-xs text-stone-500 mt-0.5">{formatDateTime(r.createdAt)}</p>
                </div>
                <StatusPill status={r.status} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
