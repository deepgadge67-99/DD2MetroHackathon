import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowRight, Briefcase } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, Button, StatusPill, LoadingSpinner, EmptyState } from '../../components/common/UI.jsx';
import { formatDateTime, humanizeEnum } from '../../utils/format.js';

export function CaptainAssignmentsPage() {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    api.get('/captains/me/assignments').then((res) => setAssignments(res.data.data || [])).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const accept = async (bookingId) => {
    setBusyId(bookingId);
    try {
      const res = await api.post(`/captains/assignments/${bookingId}/accept`);
      showToast('Assignment accepted! Proceed to Active Trip.', 'success');
      load();
      return res;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (bookingId) => {
    setBusyId(bookingId);
    try {
      await api.post(`/captains/assignments/${bookingId}/reject`, { reason: 'Schedule conflict' });
      showToast('Assignment declined. Reassignment triggered automatically.', 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Assignments" subtitle="Review authorized booking details, accept or decline requests, and open active trips." />

      {loading ? (
        <LoadingSpinner />
      ) : assignments.length === 0 ? (
        <EmptyState icon={Briefcase} title="No assignments yet" description="Stay verified and online to receive mobility escort requests." />
      ) : (
        <div className="space-y-4">
          {assignments.map((b) => {
            const isPendingDecision = ['ASSIGNED', 'RETURN_ASSIGNED'].includes(b.status);
            const activeTrip = b.trips?.[0];
            return (
              <Card key={b.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-brand-800">{b.bookingCode}</span>
                    <StatusPill status={b.status} />
                  </div>
                  <span className="text-xs font-semibold text-stone-600">{formatDateTime(b.scheduledStartAt)}</span>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-warm-900">
                    {b.parkingLocation?.name} → {b.destinationName}
                  </h2>
                  <p className="text-sm text-stone-600">
                    Meeting Point: <strong>{b.meetingPoint?.name}</strong> ({b.meetingPoint?.landmark}) · {humanizeEnum(b.assistanceType)}
                  </p>
                  <p className="text-sm text-stone-700 mt-1">
                    Passenger: <strong>{b.passenger?.fullName}</strong> ({b.passenger?.ageGroup})
                    {b.passenger?.usesWheelchair ? ' · Wheelchair' : ''}
                    {b.passenger?.usesWalkingAid ? ' · Walking Aid' : ''}
                  </p>
                  {b.passenger?.mobilityNotes && (
                    <p className="text-xs bg-brand-50 rounded-lg p-2 mt-1 text-stone-700">Notes: {b.passenger.mobilityNotes}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {isPendingDecision && (
                    <>
                      <Button variant="success" size="sm" loading={busyId === b.id} onClick={() => accept(b.id)}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Accept Assignment
                      </Button>
                      <Button variant="outline" size="sm" loading={busyId === b.id} onClick={() => reject(b.id)}>
                        <XCircle className="h-4 w-4" aria-hidden="true" /> Decline
                      </Button>
                    </>
                  )}
                  {activeTrip && (
                    <Link
                      to={`/captain/trips/${activeTrip.id}`}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-700 text-white text-sm font-semibold hover:bg-brand-800 min-h-[40px]"
                    >
                      Open Trip Controls <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
