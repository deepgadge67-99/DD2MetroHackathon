import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, MapPin, ShieldCheck, Clock, ArrowRight, History, ShieldAlert } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageHeader, Card, StatCard, StatusPill, LoadingSpinner, EmptyState, Alert } from '../../components/common/UI.jsx';
import { formatDateTime, formatINR, humanizeEnum } from '../../utils/format.js';

export function CustomerDashboard() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/bookings/my')
      .then((res) => setBookings(res.data.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const activeBookings = bookings.filter((b) => !['COMPLETED', 'CANCELLED'].includes(b.status));
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${user?.fullName?.split(' ')[0] || 'Welcome'}`}
        subtitle="Park at an approved location and let a verified captain escort your loved one safely."
        action={
          <Link
            to="/customer/book"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-700 text-white font-bold hover:bg-brand-800 shadow-sm min-h-[48px]"
          >
            <PlusCircle className="h-5 w-5" aria-hidden="true" />
            New Escort Booking
          </Link>
        }
      />

      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard label="Active Bookings" value={activeBookings.length} icon={Clock} tone="orange" />
        <StatCard label="Completed Escorts" value={completedCount} icon={ShieldCheck} tone="green" subtext="Safe roadside-free trips" />
        <StatCard label="Quick Support" value="24×7" icon={ShieldAlert} tone="teal" subtext="Instant SOS & Supervisor Desk" />
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-950">Active &amp; Upcoming Bookings</h2>
          <Link to="/customer/history" className="text-sm font-semibold text-brand-800 hover:underline inline-flex items-center gap-1">
            <History className="h-4 w-4" aria-hidden="true" /> View all history
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : activeBookings.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No active escort bookings"
            description="Ready for a stress-free visit? Choose an approved parking plaza and book a trained captain."
            action={
              <Link
                to="/customer/book"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-700 text-white font-bold hover:bg-brand-800"
              >
                Book Now <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4">
            {activeBookings.map((b) => (
              <Card key={b.id} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-brand-800">{b.bookingCode}</span>
                    <StatusPill status={b.status} />
                  </div>
                  <h3 className="text-lg font-bold text-warm-900">
                    {b.parkingLocation?.name} → {b.destinationName}
                  </h3>
                  <p className="text-sm text-stone-600">
                    Passenger: <strong>{b.passenger?.fullName}</strong> · {humanizeEnum(b.assistanceType)} · {formatDateTime(b.scheduledStartAt)}
                  </p>
                  {b.captain && (
                    <p className="text-xs font-semibold text-emerald-800">
                      Assigned Captain: {b.captain.user?.fullName} (Verified ★ {b.captain.ratingAverage})
                    </p>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
                  <span className="text-lg font-extrabold text-brand-950">{formatINR(b.estimatedPricePaise)}</span>
                  <Link
                    to={`/customer/trips/${b.id}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-700 text-white text-sm font-semibold hover:bg-brand-800 min-h-[44px]"
                  >
                    Manage / Track
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
