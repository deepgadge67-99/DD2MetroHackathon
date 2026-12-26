import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Briefcase, Wallet, Star, ClipboardCheck, ArrowRight } from 'lucide-react';
import { api } from '../../services/api.js';
import { PageHeader, Card, StatCard, StatusPill, Alert, LoadingSpinner } from '../../components/common/UI.jsx';
import { formatINR } from '../../utils/format.js';

export function CaptainDashboard() {
  const [profile, setProfile] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/captains/me/profile'), api.get('/captains/me/assignments')])
      .then(([pRes, aRes]) => {
        setProfile(pRes.data.data);
        setAssignments(aRes.data.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  const isVerified = profile?.verificationStatus === 'VERIFIED' && profile?.backgroundCheckPassed;
  const approvedTrainings = (profile?.trainings || []).filter((t) => t.status === 'APPROVED').length;
  const pendingAssignments = assignments.filter((a) => ['ASSIGNED', 'RETURN_ASSIGNED'].includes(a.status));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Captain Hub — ${profile?.user?.fullName || ''}`}
        subtitle="Verified human escort operations, training status, and safe handover controls."
        action={<StatusPill status={profile?.verificationStatus || 'PENDING'} />}
      />

      {!isVerified && (
        <Alert variant="warning" title="Verification Required Before Going Online">
          Complete your identity verification and all 3 mandatory training modules. An Admin Supervisor must approve them before you can receive assignments.{' '}
          <Link to="/captain/onboarding" className="font-bold underline">Complete Onboarding →</Link>
        </Alert>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Verification" value={isVerified ? 'Verified' : 'Pending'} icon={ShieldCheck} tone={isVerified ? 'green' : 'orange'} />
        <StatCard label="Approved Trainings" value={`${approvedTrainings} / 3`} icon={ClipboardCheck} tone={approvedTrainings >= 3 ? 'green' : 'orange'} />
        <StatCard label="Rating" value={`★ ${profile?.ratingAverage || 5.0}`} icon={Star} tone="teal" />
        <StatCard label="Total Earnings" value={formatINR(profile?.totalEarningsPaise || 0)} icon={Wallet} tone="green" subtext={`${profile?.totalCompletedTrips || 0} completed trips`} />
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-brand-700" aria-hidden="true" />
            Pending Assignment Requests ({pendingAssignments.length})
          </h2>
          <Link to="/captain/assignments" className="text-sm font-bold text-brand-800 hover:underline inline-flex items-center gap-1">
            Open Assignments <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {pendingAssignments.length === 0 ? (
          <p className="text-sm text-stone-600">No pending assignment requests right now. Toggle availability online to receive requests.</p>
        ) : (
          <div className="space-y-2">
            {pendingAssignments.map((b) => (
              <div key={b.id} className="rounded-xl bg-brand-50 border border-brand-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-brand-950">{b.bookingCode} · {b.parkingLocation?.name}</p>
                  <p className="text-sm text-stone-600">To {b.destinationName} · {b.assistanceType.replace(/_/g, ' ')}</p>
                </div>
                <Link to="/captain/assignments" className="px-4 py-2 rounded-xl bg-brand-700 text-white text-sm font-semibold">
                  Review Request
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
