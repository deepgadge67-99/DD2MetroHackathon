import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, ShieldCheck, MapPin } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Card, Button, InputField, SelectField, TextareaField, Alert, LoadingSpinner } from '../../components/common/UI.jsx';
import { ParkingMap } from '../../components/map/ParkingMap.jsx';
import { ASSISTANCE_TYPES, formatINR } from '../../utils/format.js';

const STEPS = [
  { id: 1, label: 'Parking' },
  { id: 2, label: 'Destination' },
  { id: 3, label: 'Assistance' },
  { id: 4, label: 'Passenger' },
  { id: 5, label: 'Review & Pay' },
];

export function NewBookingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const stepHeadingRef = useRef(null);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState([]);
  const [captains, setCaptains] = useState([]);
  const [estimate, setEstimate] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const defaultTime = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);

  const [form, setForm] = useState({
    parkingLocationId: '',
    meetingPointId: '',
    destinationName: '',
    destinationAddress: '',
    destinationLatitude: 18.5221,
    destinationLongitude: 73.8458,
    assistanceType: 'WALKING_SUPPORT',
    includeReturn: true,
    scheduledStartAt: defaultTime,
    preferredCaptainId: '',
    specialInstructions: '',
    printedCardRequested: true,
    authorizedRecipientName: user?.fullName || '',
    authorizedRecipientPhone: user?.phone || '',
    passenger: {
      fullName: '',
      ageGroup: '70-79',
      preferredLanguage: user?.preferredLanguage || 'en',
      mobilityNotes: '',
      usesWheelchair: false,
      usesWalkingAid: true,
      hasSmartphone: false,
      recipientRelation: 'Family Member',
    },
    emergencyContactInline: {
      name: '',
      relationship: 'Son / Daughter',
      phone: '',
    },
  });

  useEffect(() => {
    Promise.all([api.get('/parking'), api.get('/captains/verified')])
      .then(([locRes, capRes]) => {
        const locs = locRes.data.data || [];
        setLocations(locs);
        setCaptains(capRes.data.data || []);
        if (locs.length > 0) {
          setForm((f) => ({
            ...f,
            parkingLocationId: locs[0].id,
            meetingPointId: locs[0].meetingPoints?.[0]?.id || '',
            destinationName: locs[0].nearbyDestinations?.[0] || '',
            destinationAddress: `${locs[0].nearbyDestinations?.[0] || 'Main Commercial Gate'}, ${locs[0].area}`,
            destinationLatitude: Number((locs[0].latitude + 0.004).toFixed(5)),
            destinationLongitude: Number((locs[0].longitude + 0.003).toFixed(5)),
          }));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const selectedLocation = locations.find((l) => l.id === form.parkingLocationId);

  // Move focus to step heading when transitioning wizard steps
  useEffect(() => {
    if (!loading && stepHeadingRef.current) {
      stepHeadingRef.current.focus();
    }
  }, [step, loading]);

  // Fetch server-side price estimate whenever pricing inputs change
  useEffect(() => {
    if (!form.parkingLocationId) return;
    api
      .post('/bookings/estimate', {
        parkingLocationId: form.parkingLocationId,
        destinationLatitude: Number(form.destinationLatitude),
        destinationLongitude: Number(form.destinationLongitude),
        assistanceType: form.assistanceType,
        includeReturn: form.includeReturn,
      })
      .then((res) => setEstimate(res.data.data))
      .catch(() => {});
  }, [form.parkingLocationId, form.destinationLatitude, form.destinationLongitude, form.assistanceType, form.includeReturn]);

  const selectParking = (loc) => {
    setForm((f) => ({
      ...f,
      parkingLocationId: loc.id,
      meetingPointId: loc.meetingPoints?.[0]?.id || '',
      destinationName: loc.nearbyDestinations?.[0] || f.destinationName,
      destinationAddress: loc.nearbyDestinations?.[0] ? `${loc.nearbyDestinations[0]}, ${loc.area}` : f.destinationAddress,
      destinationLatitude: Number((loc.latitude + 0.004).toFixed(5)),
      destinationLongitude: Number((loc.longitude + 0.003).toFixed(5)),
    }));
  };

  const handleNext = () => {
    setError('');
    if (step === 1 && (!form.parkingLocationId || !form.meetingPointId)) {
      return setError('Please select an approved parking location and meeting point.');
    }
    if (step === 2 && (!form.destinationName.trim() || !form.destinationAddress.trim())) {
      return setError('Please enter your destination name and address.');
    }
    if (step === 4) {
      if (!form.passenger.fullName.trim()) return setError('Passenger full name is required.');
      if (!form.authorizedRecipientName.trim() || !form.authorizedRecipientPhone.trim()) {
        return setError('Authorized recipient name and phone are required for safe handover.');
      }
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleCreateAndPay = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        parkingLocationId: form.parkingLocationId,
        meetingPointId: form.meetingPointId,
        destinationName: form.destinationName,
        destinationAddress: form.destinationAddress,
        destinationLatitude: Number(form.destinationLatitude),
        destinationLongitude: Number(form.destinationLongitude),
        assistanceType: form.assistanceType,
        includeReturn: form.includeReturn,
        scheduledStartAt: new Date(form.scheduledStartAt).toISOString(),
        preferredCaptainId: form.preferredCaptainId || null,
        specialInstructions: form.specialInstructions || undefined,
        printedCardRequested: form.printedCardRequested,
        authorizedRecipientName: form.authorizedRecipientName,
        authorizedRecipientPhone: form.authorizedRecipientPhone,
        passenger: form.passenger,
        ...(form.emergencyContactInline.name.trim() && form.emergencyContactInline.phone.trim()
          ? { emergencyContactInline: form.emergencyContactInline }
          : {}),
      };

      const bookingRes = await api.post('/bookings', payload);
      const booking = bookingRes.data.data.booking;

      // Create Razorpay Test Mode order server-side with idempotency key
      const orderRes = await api.post('/payments/orders', {
        bookingId: booking.id,
        idempotencyKey: `IDEMP-${booking.id}-${Date.now()}`,
      });
      const payment = orderRes.data.data.payment;

      // Complete Test Mode Payment via server HMAC simulator (clearly separated from production)
      const simRes = await api.post(`/payments/${payment.id}/test-simulate`);
      const assigned = simRes.data.data.assignment?.assigned;

      showToast(
        assigned
          ? 'Booking confirmed & verified captain assigned!'
          : 'Payment confirmed! Searching for the best available verified captain.',
        'success'
      );
      navigate(`/customer/trips/${booking.id}`);
    } catch (err) {
      setError(err.message || 'Could not complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading approved parking plazas..." />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Book Mobility Escort"
        subtitle="Non-medical human assistance from approved legal parking to your commercial destination."
      />

      {/* Accessible Progress Stepper */}
      <nav aria-label="Booking progress">
        <ol className="grid grid-cols-5 gap-2">
          {STEPS.map((s) => {
            const active = s.id === step;
            const done = s.id < step;
            return (
              <li
                key={s.id}
                aria-current={active ? 'step' : undefined}
                className={`rounded-xl border px-2 py-2.5 text-center text-xs sm:text-sm font-semibold ${
                  active
                    ? 'bg-brand-700 text-white border-brand-700'
                    : done
                      ? 'bg-verified-bg text-verified-text border-verified-border'
                      : 'bg-white text-stone-500 border-stone-200'
                }`}
              >
                <span className="inline-flex items-center justify-center gap-1">
                  {done && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span className="hidden sm:inline">{s.id}.</span> {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {error && <Alert variant="error" title="Please check">{error}</Alert>}

      <Card className="space-y-6">
        {/* Step 1: Parking Selection */}
        {step === 1 && (
          <div className="space-y-5">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-brand-950 outline-none">
              Step 1: Select Approved Parking Plaza &amp; Meeting Point
            </h2>

            <ParkingMap
              locations={locations}
              selectedLocationId={form.parkingLocationId}
              onSelectLocation={selectParking}
              height="280px"
            />

            <div className="grid md:grid-cols-2 gap-3">
              {locations.map((loc) => {
                const selected = loc.id === form.parkingLocationId;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => selectParking(loc)}
                    aria-pressed={selected}
                    className={`text-left rounded-xl border-2 p-4 transition-colors ${
                      selected ? 'border-brand-700 bg-brand-50' : 'border-stone-200 hover:border-brand-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-brand-950">{loc.name}</p>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-verified-bg text-verified-text border border-verified-border whitespace-nowrap">
                        {loc.availableSlots} open
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 mt-1">{loc.address}</p>
                    <p className="text-xs font-medium text-brand-800 mt-1.5">
                      {loc.wheelchairFriendly ? 'Wheelchair Friendly · ' : ''}
                      {loc.coveredParking ? 'Covered · ' : ''}
                      Hours: {loc.operatingHours}
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedLocation?.meetingPoints?.length > 0 && (
              <SelectField
                id="meeting-point"
                label="Choose Accessible Meeting Point"
                required
                value={form.meetingPointId}
                onChange={(e) => setForm((f) => ({ ...f, meetingPointId: e.target.value }))}
              >
                {selectedLocation.meetingPoints.map((mp) => (
                  <option key={mp.id} value={mp.id}>
                    {mp.name} — {mp.landmark} {mp.hasRamp ? '(Ramp + Shade)' : ''}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        )}

        {/* Step 2: Destination */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-brand-950 outline-none">
              Step 2: Select Destination &amp; Time
            </h2>

            {selectedLocation?.nearbyDestinations?.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-stone-700">Popular destinations near {selectedLocation.name}:</p>
                <div className="flex flex-wrap gap-2">
                  {selectedLocation.nearbyDestinations.map((dest) => (
                    <button
                      key={dest}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          destinationName: dest,
                          destinationAddress: `${dest}, ${selectedLocation.area}, ${selectedLocation.city}`,
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-semibold ${
                        form.destinationName === dest
                          ? 'bg-brand-700 text-white border-brand-700'
                          : 'bg-brand-50 text-brand-900 border-brand-200 hover:bg-brand-100'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {dest}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <InputField
                id="dest-name"
                label="Destination Name"
                required
                value={form.destinationName}
                onChange={(e) => setForm((f) => ({ ...f, destinationName: e.target.value }))}
              />
              <InputField
                id="dest-time"
                type="datetime-local"
                label="Pickup Date & Time"
                required
                value={form.scheduledStartAt}
                onChange={(e) => setForm((f) => ({ ...f, scheduledStartAt: e.target.value }))}
              />
            </div>

            <TextareaField
              id="dest-addr"
              label="Exact Destination Entrance / Landmark"
              required
              value={form.destinationAddress}
              onChange={(e) => setForm((f) => ({ ...f, destinationAddress: e.target.value }))}
            />

            <label className="flex items-start gap-3 rounded-xl border-2 border-brand-200 bg-brand-50/70 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includeReturn}
                onChange={(e) => setForm((f) => ({ ...f, includeReturn: e.target.checked }))}
                className="accent-teal-700 h-5 w-5 mt-0.5"
              />
              <span>
                <span className="block font-bold text-brand-950">Include Return Escort Back to Parked Car</span>
                <span className="text-xs text-stone-600">Request your return captain whenever your shopping or visit is finished.</span>
              </span>
            </label>
          </div>
        )}

        {/* Step 3: Assistance */}
        {step === 3 && (
          <div className="space-y-5">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-brand-950 outline-none">
              Step 3: Choose Assistance Type
            </h2>

            <fieldset className="grid sm:grid-cols-2 gap-3">
              <legend className="visually-hidden">Assistance type</legend>
              {ASSISTANCE_TYPES.map((type) => {
                const active = form.assistanceType === type.value;
                return (
                  <label
                    key={type.value}
                    className={`flex flex-col gap-1 rounded-xl border-2 p-4 cursor-pointer transition-colors ${
                      active ? 'border-brand-700 bg-brand-50' : 'border-stone-200 hover:border-brand-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-bold text-brand-950">
                        <input
                          type="radio"
                          name="assistanceType"
                          value={type.value}
                          checked={active}
                          onChange={(e) => setForm((f) => ({ ...f, assistanceType: e.target.value }))}
                          className="accent-teal-700 h-4 w-4"
                        />
                        {type.label}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-100 text-brand-900">
                        {type.badge}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 ml-6">{type.description}</p>
                  </label>
                );
              })}
            </fieldset>

            <SelectField
              id="preferred-captain"
              label="Preferred Verified Captain (Optional)"
              hint="Our scoring model balances preference, training, competency, and availability."
              value={form.preferredCaptainId}
              onChange={(e) => setForm((f) => ({ ...f, preferredCaptainId: e.target.value }))}
            >
              <option value="">Auto-assign highest-scoring eligible captain</option>
              {captains.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.user?.fullName} (★ {c.ratingAverage} · {c.totalCompletedTrips} trips)
                </option>
              ))}
            </SelectField>

            <Alert variant="info">
              Non-medical mobility assistance only. Captains do not perform clinical lifting or medical care.
            </Alert>
          </div>
        )}

        {/* Step 4: Passenger & Emergency Contact */}
        {step === 4 && (
          <div className="space-y-5">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-brand-950 outline-none">
              Step 4: Passenger, Recipient &amp; Emergency Details
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <InputField
                id="pass-name"
                label="Passenger Full Name"
                required
                value={form.passenger.fullName}
                onChange={(e) => setForm((f) => ({ ...f, passenger: { ...f.passenger, fullName: e.target.value } }))}
              />
              <SelectField
                id="pass-age"
                label="Age / Mobility Group"
                value={form.passenger.ageGroup}
                onChange={(e) => setForm((f) => ({ ...f, passenger: { ...f.passenger, ageGroup: e.target.value } }))}
              >
                <option value="60-69">60–69 years</option>
                <option value="70-79">70–79 years</option>
                <option value="80+">80+ years</option>
                <option value="Mobility Support">Limited Mobility Support</option>
                <option value="Family Assisted">Family Assisted</option>
              </SelectField>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.passenger.usesWalkingAid}
                  onChange={(e) => setForm((f) => ({ ...f, passenger: { ...f.passenger, usesWalkingAid: e.target.checked } }))}
                  className="accent-teal-700 h-4 w-4"
                />
                Uses walking stick / walker
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.passenger.usesWheelchair}
                  onChange={(e) => setForm((f) => ({ ...f, passenger: { ...f.passenger, usesWheelchair: e.target.checked } }))}
                  className="accent-teal-700 h-4 w-4"
                />
                Requires wheelchair
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.printedCardRequested}
                  onChange={(e) => setForm((f) => ({ ...f, printedCardRequested: e.target.checked }))}
                  className="accent-teal-700 h-4 w-4"
                />
                Provide Printed Trip Card (no smartphone needed)
              </label>
            </div>

            <TextareaField
              id="pass-notes"
              label="Comfort & Pacing Preferences (Optional)"
              placeholder="e.g., Prefers shaded path, rest break every 200m, speaks Marathi."
              value={form.passenger.mobilityNotes}
              onChange={(e) => setForm((f) => ({ ...f, passenger: { ...f.passenger, mobilityNotes: e.target.value } }))}
            />

            <div className="rounded-xl bg-brand-50/70 border border-brand-200 p-4 space-y-4">
              <h3 className="font-bold text-brand-950">Authorized Handover Recipient (Required for Safe Drop-Off)</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <InputField
                  id="rec-name"
                  label="Authorized Recipient Name"
                  required
                  value={form.authorizedRecipientName}
                  onChange={(e) => setForm((f) => ({ ...f, authorizedRecipientName: e.target.value }))}
                />
                <InputField
                  id="rec-phone"
                  type="tel"
                  label="Authorized Recipient Phone"
                  required
                  value={form.authorizedRecipientPhone}
                  onChange={(e) => setForm((f) => ({ ...f, authorizedRecipientPhone: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <InputField
                id="ec-name"
                label="Emergency Contact Name"
                value={form.emergencyContactInline.name}
                onChange={(e) => setForm((f) => ({ ...f, emergencyContactInline: { ...f.emergencyContactInline, name: e.target.value } }))}
              />
              <InputField
                id="ec-rel"
                label="Relationship"
                value={form.emergencyContactInline.relationship}
                onChange={(e) => setForm((f) => ({ ...f, emergencyContactInline: { ...f.emergencyContactInline, relationship: e.target.value } }))}
              />
              <InputField
                id="ec-phone"
                type="tel"
                label="Emergency Phone"
                value={form.emergencyContactInline.phone}
                onChange={(e) => setForm((f) => ({ ...f, emergencyContactInline: { ...f.emergencyContactInline, phone: e.target.value } }))}
              />
            </div>
          </div>
        )}

        {/* Step 5: Review & Pay */}
        {step === 5 && (
          <div className="space-y-5">
            <h2 ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-brand-950 outline-none">
              Step 5: Review Summary &amp; Test-Mode Payment
            </h2>

            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-brand-50/70 border border-brand-200 p-4 space-y-2">
                <p className="font-bold text-brand-950">Trip Details</p>
                <p><strong>Parking:</strong> {selectedLocation?.name}</p>
                <p><strong>Destination:</strong> {form.destinationName}</p>
                <p><strong>Assistance:</strong> {form.assistanceType.replace(/_/g, ' ')}</p>
                <p><strong>Return Escort:</strong> {form.includeReturn ? 'Included' : 'One-way only'}</p>
                <p><strong>Passenger:</strong> {form.passenger.fullName} ({form.passenger.ageGroup})</p>
                <p><strong>Authorized Recipient:</strong> {form.authorizedRecipientName}</p>
              </div>

              <div className="rounded-xl bg-white border-2 border-brand-700 p-4 space-y-2">
                <p className="font-bold text-brand-950 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-brand-700" aria-hidden="true" />
                  Server-Computed Fare Breakdown
                </p>
                {estimate ? (
                  <>
                    <div className="flex justify-between"><span>Base Assistance</span><span>{formatINR(estimate.basePricePaise)}</span></div>
                    <div className="flex justify-between"><span>Distance ({estimate.distanceKm} km)</span><span>{formatINR(estimate.distancePaise)}</span></div>
                    {form.includeReturn && (
                      <div className="flex justify-between"><span>Return Escort Add-on</span><span>{formatINR(estimate.returnAddonPaise)}</span></div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-brand-200 text-lg font-extrabold text-brand-950">
                      <span>Total Payable</span>
                      <span>{formatINR(estimate.totalPaise)}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-stone-500">Calculating...</p>
                )}
                <p className="text-xs font-semibold text-orange-800 bg-pending-bg border border-pending-border rounded-lg p-2 mt-2">
                  RAZORPAY TEST MODE: Verified server-side with HMAC-SHA256 signatures. No real money is charged.
                </p>
              </div>
            </div>

            <Alert variant="success" title="Safety Guarantee">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Only identity-verified, background-checked captains with 3 approved training modules will be assigned.
              </span>
            </Alert>
          </div>
        )}

        {/* Navigation Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-brand-100">
          {step > 1 ? (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </Button>
          ) : (
            <span />
          )}

          {step < 5 ? (
            <Button onClick={handleNext}>
              Next
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button size="lg" variant="success" loading={submitting} onClick={handleCreateAndPay}>
              <CreditCard className="h-5 w-5" aria-hidden="true" />
              Confirm &amp; Pay {estimate ? formatINR(estimate.totalPaise) : ''} (Test Mode)
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
