import { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  ParkingSquare,
  ShieldAlert,
  CreditCard,
  Activity,
  Download,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  PageHeader,
  Card,
  StatCard,
  StatusPill,
  Button,
  InputField,
  LoadingSpinner,
  Alert,
} from '../../components/common/UI.jsx';
import { formatDateTime, formatINR, humanizeEnum } from '../../utils/format.js';

const CHART_COLORS = ['#0f766e', '#14b8a6', '#f59e0b', '#059669', '#2563eb', '#dc2626'];

export function AdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/overview').then((res) => setOverview(res.data.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  const k = overview?.kpis || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Command Center"
        subtitle="Real-time governance across captains, legal parking plazas, bookings, payments, and safety escalations."
        action={
          <a
            href="/api/v1/analytics/report.csv"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-700 text-white text-sm font-semibold hover:bg-brand-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV Report
          </a>
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Bookings" value={k.totalBookings || 0} icon={Activity} tone="teal" subtext={`${k.activeBookings || 0} active now`} />
        <StatCard label="Verified Captains" value={k.verifiedCaptains || 0} icon={UserCheck} tone="green" subtext={`${k.pendingCaptains || 0} pending review`} />
        <StatCard label="Approved Parking Lots" value={k.approvedParking || 0} icon={ParkingSquare} tone="orange" subtext={`${k.pendingParking || 0} awaiting approval`} />
        <StatCard label="Open Safety Alerts" value={k.openSafetyReports || 0} icon={ShieldAlert} tone={k.openSafetyReports > 0 ? 'red' : 'green'} />
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard label="Captured Revenue (Test)" value={formatINR(k.totalRevenuePaise || 0)} icon={CreditCard} tone="green" subtext={`${k.successfulPayments || 0} verified payments`} />
        <StatCard label="Curbside Stops Saved" value={k.estimatedCurbsideStopsSaved || 0} icon={CheckCircle2} tone="teal" subtext="Completed safe escorts" />
        <StatCard label="Avg Safety Rating" value={`★ ${k.averageSafetyRating || 5.0}`} icon={Users} tone="teal" />
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/admin/users').then((res) => setUsers(res.data.data || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const toggle = async (id) => {
    try {
      const res = await api.patch(`/admin/users/${id}/toggle-active`);
      showToast(res.data.message, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="User Management" subtitle="Review all registered customers, captains, admins, and parking partners." />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <caption className="visually-hidden">Registered platform users</caption>
          <thead className="border-b-2 border-brand-200 text-brand-900">
            <tr>
              <th scope="col" className="py-2.5 pr-4">Name</th>
              <th scope="col" className="py-2.5 pr-4">Email</th>
              <th scope="col" className="py-2.5 pr-4">Role</th>
              <th scope="col" className="py-2.5 pr-4">Status</th>
              <th scope="col" className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 pr-4 font-bold">{u.fullName}</td>
                <td className="py-3 pr-4 text-stone-600">{u.email}</td>
                <td className="py-3 pr-4 font-semibold text-brand-800">{humanizeEnum(u.role)}</td>
                <td className="py-3 pr-4"><StatusPill status={u.isActive ? 'VERIFIED' : 'SUSPENDED'} label={u.isActive ? 'Active' : 'Inactive'} /></td>
                <td className="py-3 text-right">
                  <Button size="sm" variant={u.isActive ? 'outline' : 'success'} onClick={() => toggle(u.id)}>
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export function AdminCaptainsPage() {
  const { showToast } = useToast();
  const [captains, setCaptains] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/admin/captains').then((res) => setCaptains(res.data.data || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const reviewCaptain = async (id, status) => {
    try {
      await api.patch(`/admin/captains/${id}/review`, {
        status,
        backgroundCheckPassed: status === 'VERIFIED',
        reason: status === 'SUSPENDED' ? 'Suspended by admin supervisor.' : undefined,
      });
      showToast(`Captain marked ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const reviewTraining = async (trainingId, status) => {
    try {
      await api.patch(`/admin/trainings/${trainingId}/review`, { status });
      showToast(`Training marked ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Captain Verification &amp; Training" subtitle="Approve identity, background checks, and training certificates. Unverified captains cannot be assigned." />
      <div className="space-y-4">
        {captains.map((c) => (
          <Card key={c.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-brand-950">{c.user?.fullName}</h2>
                  <StatusPill status={c.verificationStatus} />
                </div>
                <p className="text-sm text-stone-600">{c.user?.email} · {c.user?.phone} · Masked ID: {c.idDocumentMasked || 'Not submitted'}</p>
                <p className="text-xs text-stone-600 mt-0.5">
                  BGV: <strong>{c.backgroundCheckPassed ? 'Passed' : 'Pending'}</strong> ({c.backgroundCheckRef || '—'}) · Skills: {c.assistanceSkills?.join(', ') || 'None'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.verificationStatus !== 'VERIFIED' && (
                  <Button size="sm" variant="success" onClick={() => reviewCaptain(c.id, 'VERIFIED')}>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Verify Captain
                  </Button>
                )}
                {c.verificationStatus !== 'SUSPENDED' && (
                  <Button size="sm" variant="danger" onClick={() => reviewCaptain(c.id, 'SUSPENDED')}>
                    <XCircle className="h-4 w-4" aria-hidden="true" /> Suspend
                  </Button>
                )}
              </div>
            </div>

            <div className="border-t border-brand-100 pt-3 space-y-2">
              <p className="text-xs font-bold uppercase text-stone-500">Training Records ({c.trainings?.length || 0})</p>
              {c.trainings?.length ? (
                <div className="grid sm:grid-cols-2 gap-2">
                  {c.trainings.map((t) => (
                    <div key={t.id} className="rounded-xl bg-brand-50/70 border border-brand-100 p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-brand-950">{t.moduleTitle}</p>
                        <p className="text-stone-600">Ref: {t.certificateRef || '—'}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusPill status={t.status} />
                        {t.status !== 'APPROVED' && (
                          <Button size="sm" variant="outline" onClick={() => reviewTraining(t.id, 'APPROVED')}>Approve</Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-500">No training records uploaded yet.</p>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminParkingPage() {
  const { showToast } = useToast();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/admin/parking').then((res) => setLocations(res.data.data || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const review = async (id, status) => {
    try {
      await api.patch(`/admin/parking/${id}/review`, { status });
      showToast(`Parking location marked ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Parking Location Approval" subtitle="Audit accessibility, shade, ramps, and legal status before approving locations." />
      <div className="space-y-4">
        {locations.map((loc) => (
          <Card key={loc.id} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-brand-950">{loc.name}</h2>
                <StatusPill status={loc.approvalStatus} />
              </div>
              <p className="text-sm text-stone-600">{loc.address} · Partner: {loc.partner?.fullName}</p>
              <p className="text-xs text-stone-600">
                Slots: {loc.availableSlots}/{loc.totalSlots} · Meeting Points: {loc.meetingPoints?.length || 0} · Wheelchair Friendly: {loc.wheelchairFriendly ? 'Yes' : 'No'}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              {loc.approvalStatus !== 'APPROVED' && (
                <Button size="sm" variant="success" onClick={() => review(loc.id, 'APPROVED')}>Approve</Button>
              )}
              {loc.approvalStatus !== 'REJECTED' && (
                <Button size="sm" variant="danger" onClick={() => review(loc.id, 'REJECTED')}>Reject</Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/admin/bookings').then((res) => setBookings(res.data.data || [])).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="All Bookings" subtitle="Monitor booking status, assigned captains, and fares." />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <caption className="visually-hidden">All platform bookings</caption>
          <thead className="border-b-2 border-brand-200 text-brand-900">
            <tr>
              <th scope="col" className="py-2.5 pr-4">Code</th>
              <th scope="col" className="py-2.5 pr-4">Customer</th>
              <th scope="col" className="py-2.5 pr-4">Route</th>
              <th scope="col" className="py-2.5 pr-4">Captain</th>
              <th scope="col" className="py-2.5 pr-4">Status</th>
              <th scope="col" className="py-2.5 text-right">Fare</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="py-3 pr-4 font-mono font-bold text-brand-800">{b.bookingCode}</td>
                <td className="py-3 pr-4">{b.customer?.fullName}</td>
                <td className="py-3 pr-4">{b.parkingLocation?.area} → {b.destinationName}</td>
                <td className="py-3 pr-4">{b.captain?.user?.fullName || 'Unassigned'}</td>
                <td className="py-3 pr-4"><StatusPill status={b.status} /></td>
                <td className="py-3 text-right font-bold">{formatINR(b.estimatedPricePaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export function AdminActiveTripsPage() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/admin/active-trips').then((res) => setTrips(res.data.data || [])).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Active Trip Monitoring" subtitle="Live overview of ongoing mobility escorts and handovers." />
      {trips.length === 0 ? (
        <Alert variant="info">No active escorts in progress right now.</Alert>
      ) : (
        <div className="grid gap-4">
          {trips.map((b) => (
            <Card key={b.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono font-bold text-brand-800">{b.bookingCode}</p>
                <StatusPill status={b.status} />
              </div>
              <p className="font-bold text-warm-900">{b.parkingLocation?.name} → {b.destinationName}</p>
              <p className="text-sm text-stone-600">Captain: {b.captain?.user?.fullName || '—'} · Passenger: {b.passenger?.fullName}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/payments').then((res) => setPayments(res.data.data || [])).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Payment Transactions" subtitle="Razorpay test-mode payment ledger with server-side signature verification." />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <caption className="visually-hidden">Payment transactions</caption>
          <thead className="border-b-2 border-brand-200 text-brand-900">
            <tr>
              <th scope="col" className="py-2.5 pr-4">Booking</th>
              <th scope="col" className="py-2.5 pr-4">Order ID</th>
              <th scope="col" className="py-2.5 pr-4">Mode</th>
              <th scope="col" className="py-2.5 pr-4">Status</th>
              <th scope="col" className="py-2.5 pr-4">Date</th>
              <th scope="col" className="py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="py-3 pr-4 font-mono font-bold text-brand-800">{p.booking?.bookingCode}</td>
                <td className="py-3 pr-4 font-mono text-xs">{p.providerOrderId}</td>
                <td className="py-3 pr-4 uppercase text-xs font-bold">{p.mode}</td>
                <td className="py-3 pr-4"><StatusPill status={p.status} /></td>
                <td className="py-3 pr-4 text-stone-600">{formatDateTime(p.createdAt)}</td>
                <td className="py-3 text-right font-bold">{formatINR(p.amountPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export function AdminSafetyPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/safety/reports').then((res) => setReports(res.data.data || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const resolve = async (id, status) => {
    try {
      await api.patch(`/safety/reports/${id}`, {
        status,
        resolutionNotes: `Reviewed and marked ${status} by Admin Supervisor.`,
      });
      showToast(`Report marked ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Safety Reports &amp; Escalations" subtitle="Handle failed handovers, SOS alerts, and accessibility hazards immediately." />
      {reports.length === 0 ? (
        <Alert variant="success">No safety reports logged. Everything looks safe!</Alert>
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <Card key={r.id} className="space-y-2 border-l-4 border-l-red-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-red-800">{r.reportCode}</span>
                  <StatusPill status={r.severity} />
                  <StatusPill status={r.status} />
                </div>
                <span className="text-xs text-stone-500">{formatDateTime(r.createdAt)}</span>
              </div>
              <p className="font-bold text-warm-900">{humanizeEnum(r.category)}</p>
              <p className="text-sm text-stone-700">{r.description}</p>
              <p className="text-xs text-stone-500">Reported by: {r.reportedBy?.fullName} ({r.reportedBy?.role})</p>
              {!['RESOLVED', 'CLOSED'].includes(r.status) && (
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="secondary" onClick={() => resolve(r.id, 'INVESTIGATING')}>Mark Investigating</Button>
                  <Button size="sm" variant="success" onClick={() => resolve(r.id, 'RESOLVED')}>Mark Resolved</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/analytics/overview').then((res) => setData(res.data.data)).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSpinner />;

  const byAssistance = (data?.byAssistance || []).map((r) => ({ ...r, label: humanizeEnum(r.type) }));
  const byStatus = (data?.byStatus || []).map((r) => ({ ...r, label: humanizeEnum(r.status) }));

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics &amp; Impact" subtitle="Assistance demand, trip outcomes, and congestion relief metrics." />
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <figure>
            <figcaption className="text-lg font-bold text-brand-950 mb-4">Bookings by Assistance Type</figcaption>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byAssistance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </figure>
        </Card>

        <Card>
          <figure>
            <figcaption className="text-lg font-bold text-brand-950 mb-4">Bookings by Status</figcaption>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byStatus} dataKey="count" nameKey="label" cx="50%" cy="50%" outerRadius={85} label>
                    {byStatus.map((entry, idx) => (
                      <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </figure>
        </Card>
      </div>

      {/* Accessible data table alternative for charts */}
      <Card className="overflow-x-auto">
        <h2 className="text-lg font-bold text-brand-950 mb-3">Assistance Demand Summary (Accessible Table)</h2>
        <table className="w-full text-sm text-left">
          <caption className="visually-hidden">Booking counts grouped by assistance type</caption>
          <thead className="border-b-2 border-brand-200 text-brand-900">
            <tr>
              <th scope="col" className="py-2 pr-4">Assistance Type</th>
              <th scope="col" className="py-2 text-right">Booking Count</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-100">
            {byAssistance.map((r) => (
              <tr key={r.type}>
                <td className="py-2 pr-4 font-medium">{r.label}</td>
                <td className="py-2 text-right font-bold">{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export function AdminSettingsPage() {
  const { showToast } = useToast();
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/admin/pricing').then((res) => setRules(res.data.data || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const updateRule = async (rule) => {
    try {
      await api.put(`/admin/pricing/${rule.assistanceType}`, {
        basePricePaise: Number(rule.basePricePaise),
        returnAddonPaise: Number(rule.returnAddonPaise),
        perKmPaise: Number(rule.perKmPaise),
        platformFeePercent: Number(rule.platformFeePercent),
        isActive: rule.isActive,
      });
      showToast(`Updated pricing for ${humanizeEnum(rule.assistanceType)}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Pricing Settings" subtitle="Server-enforced pricing rules (in paise: 100 paise = ₹1). Clients can never override fares." />
      <div className="grid gap-4">
        {rules.map((rule, idx) => (
          <Card key={rule.assistanceType} className="grid sm:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-5 font-bold text-brand-950">{humanizeEnum(rule.assistanceType)}</div>
            <InputField
              id={`base-${idx}`}
              type="number"
              label="Base (paise)"
              value={rule.basePricePaise}
              onChange={(e) => setRules((rs) => rs.map((r, i) => (i === idx ? { ...r, basePricePaise: e.target.value } : r)))}
            />
            <InputField
              id={`ret-${idx}`}
              type="number"
              label="Return (paise)"
              value={rule.returnAddonPaise}
              onChange={(e) => setRules((rs) => rs.map((r, i) => (i === idx ? { ...r, returnAddonPaise: e.target.value } : r)))}
            />
            <InputField
              id={`km-${idx}`}
              type="number"
              label="Per km (paise)"
              value={rule.perKmPaise}
              onChange={(e) => setRules((rs) => rs.map((r, i) => (i === idx ? { ...r, perKmPaise: e.target.value } : r)))}
            />
            <InputField
              id={`fee-${idx}`}
              type="number"
              label="Fee %"
              value={rule.platformFeePercent}
              onChange={(e) => setRules((rs) => rs.map((r, i) => (i === idx ? { ...r, platformFeePercent: e.target.value } : r)))}
            />
            <Button size="sm" onClick={() => updateRule(rule)}>Save</Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
