import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, ArrowRight } from 'lucide-react';
import { api } from '../../services/api.js';
import { PageHeader, Card, StatusPill, LoadingSpinner, EmptyState } from '../../components/common/UI.jsx';
import { formatDateTime, formatINR, humanizeEnum } from '../../utils/format.js';

export function TripHistoryPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/bookings/my').then((res) => setBookings(res.data.data || [])).finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Trip History" subtitle="Review past and active mobility escorts, invoices, and feedback." />
      {loading ? (
        <LoadingSpinner />
      ) : bookings.length === 0 ? (
        <EmptyState icon={History} title="No trips yet" description="Your completed and upcoming escort bookings will appear here." />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Card key={b.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm text-brand-800">{b.bookingCode}</span>
                  <StatusPill status={b.status} />
                </div>
                <p className="font-bold text-warm-900">{b.parkingLocation?.name} → {b.destinationName}</p>
                <p className="text-xs text-stone-600">{humanizeEnum(b.assistanceType)} · {formatDateTime(b.createdAt)}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-extrabold text-brand-950">{formatINR(b.estimatedPricePaise)}</span>
                <Link to={`/customer/trips/${b.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-brand-800 hover:underline">
                  Details <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
