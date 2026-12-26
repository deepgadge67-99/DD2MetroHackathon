import { useEffect, useState } from 'react';
import { Power, MapPin } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, Button, StatusPill, Alert, LoadingSpinner } from '../../components/common/UI.jsx';

export function CaptainAvailabilityPage() {
  const { showToast } = useToast();
  const [captain, setCaptain] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api.get('/captains/me/profile').then((res) => setCaptain(res.data.data)).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleAvailability = async (useGps = false) => {
    setBusy(true);
    try {
      const next = !captain.isAvailable;
      let coords = {};
      if (useGps && navigator.geolocation) {
        await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              coords = { currentLatitude: pos.coords.latitude, currentLongitude: pos.coords.longitude };
              resolve();
            },
            () => resolve(),
            { timeout: 5000 }
          );
        });
      }
      await api.patch('/captains/me/availability', { isAvailable: next, ...coords });
      showToast(`You are now ${next ? 'ONLINE and ready for assignments' : 'OFFLINE'}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  const canGoOnline = captain?.verificationStatus === 'VERIFIED' && captain?.backgroundCheckPassed;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Availability Status" subtitle="Control when you can receive new verified escort assignments." />

      {!canGoOnline && (
        <Alert variant="warning" title="Verification Incomplete">
          Only verified and background-checked captains can toggle online.
        </Alert>
      )}

      <Card className="text-center space-y-5 py-10">
        <StatusPill status={captain?.isAvailable ? 'ONLINE' : 'PENDING'} label={captain?.isAvailable ? 'Online & Available' : 'Offline'} />
        <p className="text-stone-600 max-w-md mx-auto">
          When online, our multi-factor scoring model considers your competency, approved trainings, safety rating, distance, and active workload.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            size="lg"
            variant={captain?.isAvailable ? 'danger' : 'success'}
            disabled={!canGoOnline && !captain?.isAvailable}
            loading={busy}
            onClick={() => toggleAvailability(false)}
          >
            <Power className="h-5 w-5" aria-hidden="true" />
            {captain?.isAvailable ? 'Go Offline' : 'Go Online'}
          </Button>
          {canGoOnline && !captain?.isAvailable && (
            <Button size="lg" variant="outline" loading={busy} onClick={() => toggleAvailability(true)}>
              <MapPin className="h-5 w-5" aria-hidden="true" />
              Go Online + Share GPS
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
