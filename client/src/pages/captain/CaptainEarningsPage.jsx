import { useEffect, useState } from 'react';
import { Wallet, ShieldCheck, Star, Briefcase } from 'lucide-react';
import { api } from '../../services/api.js';
import { PageHeader, Card, StatCard, LoadingSpinner } from '../../components/common/UI.jsx';
import { formatINR, formatDateTime, humanizeEnum } from '../../utils/format.js';

export function CaptainEarningsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/captains/me/earnings').then((res) => setData(res.data.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Captain Earnings" subtitle="Transparent per-trip payouts after verified safe handovers (85% captain share)." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Earnings" value={formatINR(data?.totalEarningsPaise || 0)} icon={Wallet} tone="green" />
        <StatCard label="Completed Trips" value={data?.totalCompletedTrips || 0} icon={ShieldCheck} tone="teal" />
        <StatCard label="Average Rating" value={`★ ${data?.ratingAverage || 5.0}`} icon={Star} tone="orange" />
        <StatCard label="Active Assignments" value={data?.activeAssignments || 0} icon={Briefcase} tone="teal" />
      </div>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-brand-950">Recent Verified Trip Payouts</h2>
        {!data?.recentPayouts?.length ? (
          <p className="text-sm text-stone-600">Complete your first verified handover to see payouts here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <caption className="visually-hidden">Recent captain payouts</caption>
              <thead className="border-b-2 border-brand-200 text-brand-900">
                <tr>
                  <th scope="col" className="py-2.5 pr-4">Trip</th>
                  <th scope="col" className="py-2.5 pr-4">Leg</th>
                  <th scope="col" className="py-2.5 pr-4">Destination</th>
                  <th scope="col" className="py-2.5 pr-4">Completed</th>
                  <th scope="col" className="py-2.5 text-right">Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-100">
                {data.recentPayouts.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-4 font-mono font-bold text-brand-800">{t.tripCode}</td>
                    <td className="py-3 pr-4">{humanizeEnum(t.legType)}</td>
                    <td className="py-3 pr-4">{t.booking?.destinationName}</td>
                    <td className="py-3 pr-4 text-stone-600">{formatDateTime(t.completedAt)}</td>
                    <td className="py-3 text-right font-extrabold text-emerald-800">{formatINR(t.captainPayoutPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
