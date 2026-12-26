import { useEffect, useState } from 'react';
import { ShieldCheck, Award } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, InputField, TextareaField, Button, StatusPill, LoadingSpinner } from '../../components/common/UI.jsx';
import { ASSISTANCE_TYPES, TRAINING_MODULES, formatDateTime } from '../../utils/format.js';

export function CaptainOnboardingPage() {
  const { showToast } = useToast();
  const [captain, setCaptain] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    idDocumentType: 'Aadhaar (Masked)',
    idDocumentMasked: 'XXXX-XXXX-1234',
    backgroundCheckRef: '',
    serviceRadiusKm: 6,
    assistanceSkills: ['WALKING_SUPPORT'],
    languagesSpoken: ['en', 'hi', 'mr'],
    bio: '',
  });
  const [certRef, setCertRef] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProfile = () => {
    api
      .get('/captains/me/profile')
      .then((res) => {
        const c = res.data.data;
        setCaptain(c);
        setForm({
          idDocumentType: c.idDocumentType || 'Aadhaar (Masked)',
          idDocumentMasked: c.idDocumentMasked || '',
          backgroundCheckRef: c.backgroundCheckRef || '',
          serviceRadiusKm: c.serviceRadiusKm || 5,
          assistanceSkills: c.assistanceSkills?.length ? c.assistanceSkills : ['WALKING_SUPPORT'],
          languagesSpoken: c.languagesSpoken?.length ? c.languagesSpoken : ['en'],
          bio: c.bio || '',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const toggleSkill = (skill) => {
    setForm((f) => ({
      ...f,
      assistanceSkills: f.assistanceSkills.includes(skill)
        ? f.assistanceSkills.filter((s) => s !== skill)
        : [...f.assistanceSkills, skill],
    }));
  };

  const handleSaveOnboarding = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/captains/me/onboarding', {
        ...form,
        serviceRadiusKm: Number(form.serviceRadiusKm),
      });
      showToast('Identity verification profile submitted for review!', 'success');
      loadProfile();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitTraining = async (mod) => {
    try {
      await api.post('/captains/me/trainings', {
        moduleCode: mod.code,
        moduleTitle: mod.title,
        providerName: mod.provider,
        certificateRef: certRef || `CERT-${mod.code}-${Date.now().toString().slice(-4)}`,
        completedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
      });
      showToast(`Submitted "${mod.title}" for admin verification.`, 'success');
      loadProfile();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Captain Verification &amp; Training"
        subtitle="Identity verification, background checks, and all 3 required trainings must be approved before receiving assignments."
        action={<StatusPill status={captain?.verificationStatus || 'PENDING'} />}
      />

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-brand-700" aria-hidden="true" />
          Identity &amp; Competencies
        </h2>
        <form onSubmit={handleSaveOnboarding} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <InputField id="id-type" label="ID Document Type" required value={form.idDocumentType} onChange={(e) => setForm((f) => ({ ...f, idDocumentType: e.target.value }))} />
            <InputField id="id-masked" label="Masked Document Number" hint="Store masked ID only — never full raw ID." required value={form.idDocumentMasked} onChange={(e) => setForm((f) => ({ ...f, idDocumentMasked: e.target.value }))} />
            <InputField id="bg-ref" label="Background / Reference Check Ref" value={form.backgroundCheckRef} onChange={(e) => setForm((f) => ({ ...f, backgroundCheckRef: e.target.value }))} />
            <InputField id="rad-km" type="number" min="1" max="25" label="Service Radius (km)" value={form.serviceRadiusKm} onChange={(e) => setForm((f) => ({ ...f, serviceRadiusKm: e.target.value }))} />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-warm-900">Assistance Competencies</legend>
            <div className="grid sm:grid-cols-2 gap-2">
              {ASSISTANCE_TYPES.map((type) => (
                <label key={type.value} className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm cursor-pointer hover:bg-brand-50">
                  <input
                    type="checkbox"
                    checked={form.assistanceSkills.includes(type.value)}
                    onChange={() => toggleSkill(type.value)}
                    className="accent-teal-700 h-4 w-4"
                  />
                  <span className="font-medium">{type.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <TextareaField id="cap-bio" label="Short Bio for Families" value={form.bio} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))} />
          <Button type="submit" loading={saving}>Submit Verification Profile</Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
          <Award className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          Mandatory Training Modules (3 Required)
        </h2>
        <InputField
          id="cert-ref"
          label="Certificate Reference (Optional)"
          placeholder="e.g., CERT-2026-881"
          value={certRef}
          onChange={(e) => setCertRef(e.target.value)}
        />
        <div className="space-y-3">
          {TRAINING_MODULES.map((mod) => {
            const record = captain?.trainings?.find((t) => t.moduleCode === mod.code);
            return (
              <div key={mod.code} className="rounded-xl border border-brand-100 bg-brand-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-brand-950">{mod.title}</p>
                  <p className="text-xs text-stone-600">{mod.provider} · Code: {mod.code}</p>
                  {record && <p className="text-xs text-stone-500 mt-0.5">Submitted: {formatDateTime(record.completedAt)}</p>}
                </div>
                <div className="flex items-center gap-3">
                  {record ? <StatusPill status={record.status} /> : <span className="text-xs font-semibold text-stone-500">Not submitted</span>}
                  {record?.status !== 'APPROVED' && (
                    <Button size="sm" variant="outline" onClick={() => handleSubmitTraining(mod)}>
                      {record ? 'Resubmit' : 'Submit Completion'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
