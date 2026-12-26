import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Star,
  ArrowLeft,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api.js';
import { useSocket } from '../../context/SocketContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  PageHeader,
  Card,
  StatusPill,
  Button,
  Alert,
  LoadingSpinner,
  Modal,
  TextareaField,
} from '../../components/common/UI.jsx';
import { ParkingMap } from '../../components/map/ParkingMap.jsx';
import { PrintableTripCard } from '../../components/qr/QRHandover.jsx';
import { formatDateTime, formatINR, humanizeEnum } from '../../utils/format.js';

export function TripTrackingPage() {
  const { id } = useParams();
  const { socket } = useSocket();
  const { showToast } = useToast();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [captainGps, setCaptainGps] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [sosOpen, setSosOpen] = useState(false);
  const [sosText, setSosText] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const loadBooking = useCallback(async () => {
    try {
      const res = await api.get(`/bookings/${id}`);
      const b = res.data.data;
      setBooking(b);
      const activeTrip = b.trips?.find((t) => !['COMPLETED', 'CANCELLED'].includes(t.status)) || b.trips?.[0];
      if (activeTrip?.lastKnownLatitude && activeTrip?.lastKnownLongitude && activeTrip?.gpsOptIn) {
        setCaptainGps({
          latitude: activeTrip.lastKnownLatitude,
          longitude: activeTrip.lastKnownLongitude,
          updatedAt: activeTrip.lastLocationAt,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  useEffect(() => {
    if (!socket || !id) return undefined;
    socket.emit('booking:join', id);
    const onUpdate = () => loadBooking();
    const onLoc = (loc) => setCaptainGps(loc);
    socket.on('booking:updated', onUpdate);
    socket.on('trip:updated', onUpdate);
    socket.on('trip:location', onLoc);
    return () => {
      socket.emit('booking:leave', id);
      socket.off('booking:updated', onUpdate);
      socket.off('trip:updated', onUpdate);
      socket.off('trip:location', onLoc);
    };
  }, [socket, id, loadBooking]);

  const activeTrip = booking?.trips?.find((t) => !['COMPLETED', 'CANCELLED'].includes(t.status)) || booking?.trips?.[booking.trips.length - 1];

  const handleGenerateQr = async () => {
    if (!activeTrip) return;
    setActionBusy(true);
    try {
      const res = await api.post(`/trips/${activeTrip.id}/handover/challenge`);
      setChallenge(res.data.data);
      showToast('Fresh single-use QR & 6-digit OTP generated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRetryAssign = async () => {
    setActionBusy(true);
    try {
      const res = await api.post(`/bookings/${booking.id}/assign`);
      showToast(res.data.message, res.data.data?.assigned ? 'success' : 'warning');
      loadBooking();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReturnRequest = async () => {
    setActionBusy(true);
    try {
      const res = await api.post(`/bookings/${booking.id}/return-request`);
      showToast(res.data.message, 'success');
      loadBooking();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePayPending = async () => {
    setActionBusy(true);
    try {
      const orderRes = await api.post('/payments/orders', {
        bookingId: booking.id,
        idempotencyKey: `IDEMP-RETRY-${booking.id}-${Date.now()}`,
      });
      await api.post(`/payments/${orderRes.data.data.payment.id}/test-simulate`);
      showToast('Test-mode payment verified!', 'success');
      loadBooking();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/bookings/${booking.id}/cancel`, { reason: cancelReason });
      setCancelOpen(false);
      showToast('Booking cancelled.', 'info');
      loadBooking();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSos = async (e) => {
    e.preventDefault();
    try {
      await api.post('/safety/reports', {
        bookingId: booking.id,
        tripId: activeTrip?.id || null,
        category: 'SOS_EMERGENCY',
        severity: 'CRITICAL',
        description: sosText || 'Urgent SOS alert triggered by customer during booking.',
      });
      setSosOpen(false);
      setSosText('');
      showToast('SOS alert escalated immediately to the Operations Supervisor!', 'error');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.post('/bookings/feedback', {
        bookingId: booking.id,
        tripId: activeTrip?.id,
        rating: Number(rating),
        safetyRating: Number(rating),
        patienceRating: Number(rating),
        comment,
      });
      showToast('Thank you for your feedback!', 'success');
      loadBooking();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  if (error || !booking) return <Alert variant="error">{error || 'Booking not found'}</Alert>;

  const canCancel = !['COMPLETED', 'CANCELLED', 'IN_PROGRESS', 'RETURN_IN_PROGRESS'].includes(booking.status);

  return (
    <div className="space-y-6">
      <Link to="/customer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 hover:underline no-print">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Dashboard
      </Link>

      <PageHeader
        title={`Booking ${booking.bookingCode}`}
        subtitle={`${booking.parkingLocation?.name} → ${booking.destinationName}`}
        action={
          <div className="flex flex-wrap gap-2 no-print">
            <StatusPill status={booking.status} />
            <Button variant="danger" size="sm" onClick={() => setSosOpen(true)}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              SOS Escalation
            </Button>
          </div>
        }
      />

      {booking.status === 'PENDING_PAYMENT' && (
        <Alert variant="warning" title="Payment Pending">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>Complete test-mode payment ({formatINR(booking.estimatedPricePaise)}) to assign a verified captain.</span>
            <Button size="sm" loading={actionBusy} onClick={handlePayPending}>Pay Now (Test Mode)</Button>
          </div>
        </Alert>
      )}

      {booking.status === 'SEARCHING_CAPTAIN' && (
        <Alert variant="warning" title="Searching for an Eligible Verified Captain">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>No captain accepted yet. Only verified &amp; trained captains can be matched.</span>
            <Button size="sm" variant="outline" loading={actionBusy} onClick={handleRetryAssign}>Retry Assignment</Button>
          </div>
        </Alert>
      )}

      {booking.status === 'OUTBOUND_COMPLETED' && booking.includeReturn && (
        <Alert variant="success" title="Outbound Escort Safely Completed!">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>Ready to head back to your car at {booking.parkingLocation?.name}?</span>
            <Button size="sm" loading={actionBusy} onClick={handleReturnRequest}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Request Return Escort
            </Button>
          </div>
        </Alert>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <Card className="space-y-4">
            <h2 className="text-lg font-bold text-brand-950">Route &amp; Trip Status</h2>
            <ParkingMap
              locations={booking.parkingLocation ? [booking.parkingLocation] : []}
              selectedLocationId={booking.parkingLocation?.id}
              destination={{
                name: booking.destinationName,
                address: booking.destinationAddress,
                latitude: booking.destinationLatitude,
                longitude: booking.destinationLongitude,
              }}
              captainLocation={captainGps}
              height="270px"
            />
            {!captainGps && (
              <p className="text-xs text-stone-600">
                Opt-in live GPS is only shown when enabled by the captain during an active escort. Latest confirmed status is always displayed below.
              </p>
            )}

            {activeTrip && (
              <div className="rounded-xl bg-brand-50 border border-brand-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-brand-700">{activeTrip.legType} Trip ({activeTrip.tripCode})</p>
                  <p className="font-bold text-warm-900 mt-0.5">Status: {humanizeEnum(activeTrip.status)}</p>
                </div>
                <StatusPill status={activeTrip.status} />
              </div>
            )}
          </Card>

          {/* Safe Handover QR & Printed Card */}
          {activeTrip && !['COMPLETED', 'CANCELLED'].includes(activeTrip.status) && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
                    <QrCode className="h-5 w-5 text-brand-700" aria-hidden="true" />
                    Safe Handover Code &amp; Printable Card
                  </h2>
                  <p className="text-xs text-stone-600 mt-0.5">
                    Generate a fresh single-use QR + 6-digit OTP when you are ready to verify drop-off.
                  </p>
                </div>
                <Button size="sm" loading={actionBusy} onClick={handleGenerateQr}>
                  Generate Handover Code
                </Button>
              </div>
              {challenge && <PrintableTripCard challenge={challenge} />}
            </Card>
          )}

          {/* Feedback Form */}
          {['COMPLETED', 'OUTBOUND_COMPLETED'].includes(booking.status) && !booking.feedbacks?.length && (
            <Card className="space-y-4 no-print">
              <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
                <Star className="h-5 w-5 text-amber-500" aria-hidden="true" /> Rate Your Escort Experience
              </h2>
              <form onSubmit={handleFeedback} className="space-y-3">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={rating === n}
                      onClick={() => setRating(n)}
                      className={`h-11 w-11 rounded-xl border-2 font-bold ${
                        rating >= n ? 'bg-amber-100 border-amber-500 text-amber-900' : 'bg-white border-stone-300 text-stone-500'
                      }`}
                    >
                      {n}★
                    </button>
                  ))}
                </div>
                <TextareaField
                  id="fb-comment"
                  label="Comments (Optional)"
                  placeholder="Share how your captain cared for your loved one..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <Button type="submit" size="sm">Submit Feedback</Button>
              </form>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Captain Details */}
          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              Assigned Captain
            </h2>
            {booking.captain ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-base text-warm-900">{booking.captain.user?.fullName}</p>
                  <StatusPill status={booking.captain.verificationStatus} />
                </div>
                <p className="text-stone-600">{booking.captain.bio}</p>
                <p><strong>Phone:</strong> {booking.captain.user?.phone}</p>
                <p><strong>Rating:</strong> ★ {booking.captain.ratingAverage} ({booking.captain.totalCompletedTrips} trips)</p>
                {booking.assignmentScore && (
                  <p className="text-xs bg-brand-50 border border-brand-200 rounded-lg p-2 font-medium text-brand-900">
                    Assignment Match Score: <strong>{booking.assignmentScore}/100</strong> (Competency, Training, Safety, Distance)
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-stone-600">Not assigned yet.</p>
            )}
          </Card>

          {/* Passenger & Summary */}
          <Card className="space-y-2 text-sm">
            <h2 className="text-lg font-bold text-brand-950">Booking Summary</h2>
            <p><strong>Passenger:</strong> {booking.passenger?.fullName} ({booking.passenger?.ageGroup})</p>
            <p><strong>Assistance:</strong> {humanizeEnum(booking.assistanceType)}</p>
            <p><strong>Meeting Point:</strong> {booking.meetingPoint?.name}</p>
            <p><strong>Landmark:</strong> {booking.meetingPoint?.landmark}</p>
            <p><strong>Authorized Recipient:</strong> {booking.authorizedRecipientName}</p>
            <p><strong>Scheduled:</strong> {formatDateTime(booking.scheduledStartAt)}</p>
            <p><strong>Total Fare:</strong> <span className="font-extrabold text-brand-950">{formatINR(booking.estimatedPricePaise)}</span></p>
            {booking.consentRecords?.length > 0 && (
              <div className="pt-2 border-t border-brand-100">
                <p className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {booking.consentRecords.length} consent record(s) logged
                </p>
              </div>
            )}
            {canCancel && (
              <div className="pt-3 no-print">
                <Button variant="outline" size="sm" onClick={() => setCancelOpen(true)}>
                  <XCircle className="h-4 w-4" aria-hidden="true" /> Cancel Booking
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel Booking">
        <form onSubmit={handleCancel} className="space-y-4">
          <TextareaField
            id="cancel-reason"
            label="Reason for cancellation"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>Keep Booking</Button>
            <Button type="submit" variant="danger">Confirm Cancellation</Button>
          </div>
        </form>
      </Modal>

      <Modal open={sosOpen} onClose={() => setSosOpen(false)} title="Emergency SOS Escalation">
        <form onSubmit={handleSos} className="space-y-4">
          <Alert variant="error">
            This immediately alerts the Operations Supervisor. For medical emergencies, dial <strong>108 / 112</strong> directly.
          </Alert>
          <TextareaField
            id="sos-desc"
            label="What happened?"
            required
            value={sosText}
            onChange={(e) => setSosText(e.target.value)}
            placeholder="Describe the situation and where the passenger is right now..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSosOpen(false)}>Close</Button>
            <Button type="submit" variant="danger">Trigger SOS Alert</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
