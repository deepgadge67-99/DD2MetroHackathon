import { useEffect, useState } from 'react';
import { ParkingSquare, MapPin, ListChecks, CheckCircle2, Plus } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, StatCard, StatusPill, Button, InputField, SelectField, LoadingSpinner } from '../../components/common/UI.jsx';
import { formatDateTime, humanizeEnum } from '../../utils/format.js';

export function PartnerDashboard() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/partners/reports').then((res) => setReport(res.data.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  const s = report?.summary || {};

  return (
    <div className="space-y-6">
      <PageHeader title="Parking Partner Dashboard" subtitle="Manage legal parking plazas, shaded meeting bays, and captain coordination." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Locations" value={s.totalLocations || 0} icon={ParkingSquare} tone="teal" subtext={`${s.approvedLocations || 0} approved`} />
        <StatCard label="Available Slots" value={s.availableSlots || 0} icon={CheckCircle2} tone="green" subtext={`of ${s.totalSlots || 0} total`} />
        <StatCard label="Occupancy" value={`${s.occupancyPercent || 0}%`} icon={MapPin} tone="orange" />
        <StatCard label="Escort Bookings" value={s.totalEscortBookings || 0} icon={ListChecks} tone="teal" />
      </div>
    </div>
  );
}

export function PartnerLocationsPage() {
  const { showToast } = useToast();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    name: '',
    code: '',
    address: '',
    city: 'Pune',
    area: '',
    latitude: '18.5204',
    longitude: '73.8567',
    totalSlots: '50',
    availableSlots: '40',
    wheelchairFriendly: true,
    coveredParking: true,
  });

  const load = () => {
    api.get('/partners/locations').then((res) => setLocations(res.data.data || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/parking', {
        ...form,
        code: form.code.toUpperCase(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        totalSlots: Number(form.totalSlots),
        availableSlots: Number(form.availableSlots),
      });
      showToast('Parking location submitted for admin approval!', 'success');
      setForm({ ...form, name: '', code: '', address: '', area: '' });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Parking Locations" subtitle="Register approved legal parking lots for senior escort pickups." />
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2"><Plus className="h-5 w-5" aria-hidden="true" /> Submit New Parking Location</h2>
        <form onSubmit={handleSubmit} className="grid sm:grid-cols-3 gap-3">
          <InputField id="pl-name" label="Location Name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <InputField id="pl-code" label="Unique Code (UPPER-HYPHEN)" placeholder="PNQ-CAMP-05" required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />
          <InputField id="pl-area" label="Area / Hub" required value={form.area} onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))} />
          <InputField id="pl-addr" label="Address" required className="sm:col-span-2" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
          <InputField id="pl-city" label="City" required value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
          <InputField id="pl-tot" type="number" min="1" label="Total Slots" required value={form.totalSlots} onChange={(e) => setForm((f) => ({ ...f, totalSlots: e.target.value }))} />
          <InputField id="pl-avl" type="number" min="0" label="Available Slots" required value={form.availableSlots} onChange={(e) => setForm((f) => ({ ...f, availableSlots: e.target.value }))} />
          <div className="flex items-end">
            <Button type="submit" className="w-full">Submit for Approval</Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-3">
        {locations.map((loc) => (
          <Card key={loc.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-brand-950">{loc.name}</h3>
                <StatusPill status={loc.approvalStatus} />
              </div>
              <p className="text-sm text-stone-600">{loc.address} · {loc.availableSlots}/{loc.totalSlots} slots open</p>
            </div>
            <span className="font-mono text-xs font-bold text-brand-800">{loc.code}</span>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PartnerMeetingPointsPage() {
  const { showToast } = useToast();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ parkingLocationId: '', name: '', landmark: '', instructions: '' });

  const load = () => {
    api.get('/partners/locations').then((res) => {
      const locs = res.data.data || [];
      setLocations(locs);
      if (locs.length && !form.parkingLocationId) {
        setForm((f) => ({ ...f, parkingLocationId: locs[0].id }));
      }
    }).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    const loc = locations.find((l) => l.id === form.parkingLocationId);
    if (!loc) return;
    try {
      await api.post(`/parking/${loc.id}/meeting-points`, {
        name: form.name,
        landmark: form.landmark,
        instructions: form.instructions,
        latitude: loc.latitude,
        longitude: loc.longitude,
        hasSeating: true,
        hasShade: true,
        hasRamp: true,
      });
      showToast('Meeting point added!', 'success');
      setForm((f) => ({ ...f, name: '', landmark: '', instructions: '' }));
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Meeting Point Management" subtitle="Create shaded, seated, ramp-accessible pickup bays inside your parking plazas." />
      <Card className="space-y-4">
        <form onSubmit={handleAdd} className="grid sm:grid-cols-3 gap-3">
          <SelectField id="mp-loc" label="Parking Location" value={form.parkingLocationId} onChange={(e) => setForm((f) => ({ ...f, parkingLocationId: e.target.value }))}>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </SelectField>
          <InputField id="mp-name" label="Meeting Point Name" placeholder="Gate C Shaded Bay" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <InputField id="mp-land" label="Landmark" required value={form.landmark} onChange={(e) => setForm((f) => ({ ...f, landmark: e.target.value }))} />
          <InputField id="mp-inst" label="Waiting Instructions" className="sm:col-span-2" value={form.instructions} onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))} />
          <div className="flex items-end"><Button type="submit" className="w-full">Add Meeting Point</Button></div>
        </form>
      </Card>
      <div className="grid md:grid-cols-2 gap-4">
        {locations.map((l) => (
          <Card key={l.id} className="space-y-2">
            <h2 className="font-bold text-brand-950">{l.name}</h2>
            <ul className="space-y-2 text-sm">
              {(l.meetingPoints || []).map((mp) => (
                <li key={mp.id} className="rounded-xl bg-brand-50 border border-brand-100 p-3">
                  <p className="font-bold">{mp.name}</p>
                  <p className="text-xs text-stone-600">{mp.landmark} {mp.hasRamp ? '· Ramp' : ''} {mp.hasShade ? '· Shade' : ''}</p>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PartnerCoordinationPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/partners/bookings').then((res) => setBookings(res.data.data || [])).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Booking Coordination" subtitle="Data-minimized view of authorized escorts meeting at your locations." />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <caption className="visually-hidden">Partner coordinated bookings</caption>
          <thead className="border-b-2 border-brand-200 text-brand-900">
            <tr>
              <th scope="col" className="py-2.5 pr-4">Booking</th>
              <th scope="col" className="py-2.5 pr-4">Meeting Point</th>
              <th scope="col" className="py-2.5 pr-4">Assistance</th>
              <th scope="col" className="py-2.5 pr-4">Captain</th>
              <th scope="col" className="py-2.5 pr-4">Scheduled</th>
              <th scope="col" className="py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="py-3 pr-4 font-mono font-bold text-brand-800">{b.bookingCode}</td>
                <td className="py-3 pr-4">{b.meetingPoint?.name}</td>
                <td className="py-3 pr-4">{humanizeEnum(b.assistanceType)}</td>
                <td className="py-3 pr-4">{b.captain?.user?.fullName || 'Assigning'}</td>
                <td className="py-3 pr-4 text-stone-600">{formatDateTime(b.scheduledStartAt)}</td>
                <td className="py-3"><StatusPill status={b.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export function PartnerReportsPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/partners/reports').then((res) => setReport(res.data.data)).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Parking Utilization Reports" subtitle="Slot usage and escort pickup activity across your facilities." />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <caption className="visually-hidden">Parking partner location reports</caption>
          <thead className="border-b-2 border-brand-200 text-brand-900">
            <tr>
              <th scope="col" className="py-2.5 pr-4">Location</th>
              <th scope="col" className="py-2.5 pr-4">Code</th>
              <th scope="col" className="py-2.5 pr-4">Status</th>
              <th scope="col" className="py-2.5 pr-4">Available / Total</th>
              <th scope="col" className="py-2.5 text-right">Bookings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {(report?.locations || []).map((l) => (
              <tr key={l.id}>
                <td className="py-3 pr-4 font-bold">{l.name}</td>
                <td className="py-3 pr-4 font-mono text-xs">{l.code}</td>
                <td className="py-3 pr-4"><StatusPill status={l.approvalStatus} /></td>
                <td className="py-3 pr-4">{l.availableSlots} / {l.totalSlots}</td>
                <td className="py-3 text-right font-bold">{l.bookingCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
