import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Navigation, MapPin, QrCode, ShieldAlert, ArrowLeft } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  PageHeader,
  Card,
  Button,
  StatusPill,
  InputField,
  SelectField,
  TextareaField,
  Alert,
  LoadingSpinner,
  Modal,
} from '../../components/common/UI.jsx';
import { QRCodeImageScanner, HandoverSafetyNote } from '../../components/qr/QRHandover.jsx';
import { humanizeEnum } from '../../utils/format.js';

export function CaptainActiveTripPage() {
  const { tripId } = useParams();
  const { showToast } = useToast();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [handover, setHandover] = useState({
    method: 'QR_AND_OTP',
    qrToken: '',
    manualCardCode: '',
    otp: '',
    recipientName: '',
    recipientRelation: 'Authorized Recipient',
    passengerConsentGiven: false,
  });

  const [incidentOpen, setIncidentOpen] = useState(false);
  const [incidentDesc, setIncidentDesc] = useState('');

  const loadTrip = useCallback(() => {
    api
      .get(`/trips/${tripId}`)
      .then((res) => setTrip(res.data.data))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [tripId, showToast]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  const updateStatus = async (status) => {
    setBusy(true);
    try {
      await api.patch(`/trips/${trip.id}/status`, { status });
      showToast(`Trip updated: ${humanizeEnum(status)}`, 'success');
      loadTrip();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const recordConsent = async () => {
    setBusy(true);
    try {
      await api.post(`/trips/${trip.id}/consent`, {
        scope: trip.legType === 'OUTBOUND' ? 'OUTBOUND_ESCORT' : 'RETURN_ESCORT',
        granted: true,
        passengerMethod: 'VERBAL_CONFIRMED',
        consentText: 'Passenger confirmed voluntary comfort and consent before escort began.',
      });
      showToast('Passenger consent recorded!', 'success');
      loadTrip();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const shareGps = () => {
    if (!navigator.geolocation) return showToast('GPS unavailable in this browser.', 'warning');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await api.patch(`/trips/${trip.id}/location`, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            gpsOptIn: true,
          });
          showToast('Opt-in GPS updated for this active trip.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      },
      () => showToast('GPS permission declined. Latest confirmed status remains shown.', 'info')
    );
  };

  const handleVerifyHandover = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/trips/${trip.id}/handover/verify`, {
        method: handover.method,
        ...(handover.method === 'QR_AND_OTP' ? { qrToken: handover.qrToken } : { manualCardCode: handover.manualCardCode }),
        otp: handover.otp,
        recipientName: handover.recipientName,
        recipientRelation: handover.recipientRelation,
        passengerConsentGiven: handover.passengerConsentGiven,
      });
      showToast('Safe handover verified! Trip completed.', 'success');
      loadTrip();
    } catch (err) {
      showToast(err.message, 'error', 7000);
      loadTrip();
    } finally {
      setBusy(false);
    }
  };

  const submitIncident = async (e) => {
    e.preventDefault();
    try {
      await api.post('/safety/reports', {
        bookingId: trip.bookingId,
        tripId: trip.id,
        category: 'FALL_RISK',
        severity: 'HIGH',
        description: incidentDesc,
      });
      setIncidentOpen(false);
      setIncidentDesc('');
      showToast('Safety incident reported to supervisor!', 'error');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!trip) return <Alert variant="error">Trip not found</Alert>;

  return (
    <div className="max-w-4xl space-y-6">
      <Link to="/captain/assignments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Assignments
      </Link>

      <PageHeader
        title={`Trip ${trip.tripCode} (${trip.legType})`}
        subtitle={`Passenger: ${trip.booking?.passenger?.fullName} · Destination: ${trip.booking?.destinationName}`}
        action={
          <div className="flex gap-2">
            <StatusPill status={trip.status} />
            <Button size="sm" variant="danger" onClick={() => setIncidentOpen(true)}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" /> Report Incident
            </Button>
          </div>
        }
      />

      {trip.status === 'HANDOVER_FAILED' && (
        <Alert variant="error" title="Handover Verification Failed — Do NOT Release Passenger">
          Keep the passenger supervised at all times. Ask the customer for a fresh code or wait for the Operations Supervisor to assist.
        </Alert>
      )}

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950">Step-by-Step Escort Controls</h2>
        <div className="flex flex-wrap gap-2.5">
          {trip.status === 'SCHEDULED' && (
            <Button loading={busy} onClick={() => updateStatus('CAPTAIN_EN_ROUTE')}>En Route to Meeting Point</Button>
          )}
          {['SCHEDULED', 'CAPTAIN_EN_ROUTE'].includes(trip.status) && (
            <Button variant="secondary" loading={busy} onClick={() => updateStatus('MET_PASSENGER')}>Confirm Met Passenger</Button>
          )}
          {['SCHEDULED', 'CAPTAIN_EN_ROUTE', 'MET_PASSENGER'].includes(trip.status) && (
            <Button variant="success" loading={busy} onClick={recordConsent}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Record Passenger Consent
            </Button>
          )}
          {trip.status === 'CONSENT_RECORDED' && (
            <Button loading={busy} onClick={() => updateStatus('ESCORTING')}>
              <Navigation className="h-4 w-4" aria-hidden="true" /> Start Escort
            </Button>
          )}
          {trip.status === 'ESCORTING' && (
            <Button variant="success" loading={busy} onClick={() => updateStatus('ARRIVED')}>Confirm Destination Arrival</Button>
          )}
          {!['COMPLETED', 'CANCELLED'].includes(trip.status) && (
            <Button variant="outline" size="sm" onClick={shareGps}>
              <MapPin className="h-4 w-4" aria-hidden="true" /> Update Opt-In GPS
            </Button>
          )}
        </div>
      </Card>

      {!['COMPLETED', 'CANCELLED'].includes(trip.status) && (
        <Card className="space-y-4">
          <h2 className="text-lg font-bold text-brand-950 flex items-center gap-2">
            <QrCode className="h-5 w-5 text-brand-700" aria-hidden="true" />
            Verified Safe Handover
          </h2>
          <HandoverSafetyNote />

          <form onSubmit={handleVerifyHandover} className="space-y-4">
            <SelectField
              id="hv-method"
              label="Verification Method"
              value={handover.method}
              onChange={(e) => setHandover((h) => ({ ...h, method: e.target.value }))}
            >
              <option value="QR_AND_OTP">QR Code + 6-Digit One-Time Code</option>
              <option value="MANUAL_CODE_AND_OTP">Printed Trip Card Code + 6-Digit OTP</option>
            </SelectField>

            {handover.method === 'QR_AND_OTP' ? (
              <div className="space-y-3">
                <QRCodeImageScanner onDecoded={(token) => setHandover((h) => ({ ...h, qrToken: token }))} />
                <InputField
                  id="hv-qr"
                  label="Scanned or Pasted QR Token"
                  required
                  value={handover.qrToken}
                  onChange={(e) => setHandover((h) => ({ ...h, qrToken: e.target.value }))}
                />
              </div>
            ) : (
              <InputField
                id="hv-card"
                label="Printed Trip Card Code"
                placeholder="e.g., CARD-AB12CD"
                required
                value={handover.manualCardCode}
                onChange={(e) => setHandover((h) => ({ ...h, manualCardCode: e.target.value.toUpperCase() }))}
              />
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <InputField
                id="hv-otp"
                label="6-Digit One-Time Code (OTP)"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                value={handover.otp}
                onChange={(e) => setHandover((h) => ({ ...h, otp: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                placeholder="123456"
              />
              <InputField
                id="hv-rec"
                label="Authorized Recipient Full Name"
                required
                value={handover.recipientName}
                onChange={(e) => setHandover((h) => ({ ...h, recipientName: e.target.value }))}
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-brand-50 border border-brand-200 p-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={handover.passengerConsentGiven}
                onChange={(e) => setHandover((h) => ({ ...h, passengerConsentGiven: e.target.checked }))}
                required
                className="accent-teal-700 h-5 w-5 mt-0.5"
              />
              <span>
                I confirm the passenger gave voluntary consent for handover and was never left unattended.
              </span>
            </label>

            <Button type="submit" size="lg" variant="success" loading={busy}>
              Complete Verified Handover
            </Button>
          </form>
        </Card>
      )}

      {trip.status === 'COMPLETED' && (
        <Alert variant="success" title="Trip Safely Completed!">
          Handover was verified and your payout has been recorded in Earnings.
        </Alert>
      )}

      <Modal open={incidentOpen} onClose={() => setIncidentOpen(false)} title="Report Safety Incident">
        <form onSubmit={submitIncident} className="space-y-4">
          <TextareaField
            id="inc-desc"
            label="Incident Details"
            required
            value={incidentDesc}
            onChange={(e) => setIncidentDesc(e.target.value)}
            placeholder="Describe what happened and confirm passenger is currently supervised."
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIncidentOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Submit &amp; Escalate</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
