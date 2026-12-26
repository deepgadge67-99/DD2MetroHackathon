import { useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, InputField, SelectField, Button } from '../../components/common/UI.jsx';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    preferredLanguage: user?.preferredLanguage || 'en',
    city: user?.city || '',
    addressLine: user?.addressLine || '',
  });
  const [contacts, setContacts] = useState([]);
  const [newContact, setNewContact] = useState({ name: '', relationship: '', phone: '', isPrimary: false });
  const [saving, setSaving] = useState(false);

  const loadContacts = () => {
    api.get('/users/emergency-contacts').then((res) => setContacts(res.data.data || []));
  };

  useEffect(() => {
    loadContacts();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/users/profile', profile);
      await refreshUser();
      showToast('Profile saved!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/emergency-contacts', newContact);
      setNewContact({ name: '', relationship: '', phone: '', isPrimary: false });
      showToast('Emergency contact added.', 'success');
      loadContacts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteContact = async (id) => {
    try {
      await api.delete(`/users/emergency-contacts/${id}`);
      loadContacts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Profile &amp; Emergency Contacts" subtitle="Keep your contact details and trusted family contacts updated." />

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950">Personal Details</h2>
        <form onSubmit={handleSaveProfile} className="grid sm:grid-cols-2 gap-4">
          <InputField id="pf-name" label="Full Name" required value={profile.fullName} onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))} />
          <InputField id="pf-phone" label="Phone" required value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} />
          <InputField id="pf-city" label="City" value={profile.city} onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))} />
          <SelectField id="pf-lang" label="Preferred Language" value={profile.preferredLanguage} onChange={(e) => setProfile((p) => ({ ...p, preferredLanguage: e.target.value }))}>
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="mr">मराठी (Marathi)</option>
          </SelectField>
          <div className="sm:col-span-2">
            <Button type="submit" loading={saving}>Save Profile</Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950">Trusted Emergency Contacts</h2>
        <form onSubmit={handleAddContact} className="grid sm:grid-cols-3 gap-3 items-end">
          <InputField id="nc-name" label="Name" required value={newContact.name} onChange={(e) => setNewContact((c) => ({ ...c, name: e.target.value }))} />
          <InputField id="nc-rel" label="Relationship" required value={newContact.relationship} onChange={(e) => setNewContact((c) => ({ ...c, relationship: e.target.value }))} />
          <InputField id="nc-phone" type="tel" label="Phone" required value={newContact.phone} onChange={(e) => setNewContact((c) => ({ ...c, phone: e.target.value }))} />
          <Button type="submit" size="sm" variant="secondary" className="sm:col-span-3 w-fit">
            <UserPlus className="h-4 w-4" aria-hidden="true" /> Add Emergency Contact
          </Button>
        </form>

        <div className="divide-y divide-brand-100">
          {contacts.map((c) => (
            <div key={c.id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-warm-900">{c.name} <span className="text-xs font-normal text-stone-600">({c.relationship})</span></p>
                <p className="text-sm text-stone-600">{c.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteContact(c.id)}
                aria-label={`Remove ${c.name}`}
                className="p-2 rounded-lg text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
