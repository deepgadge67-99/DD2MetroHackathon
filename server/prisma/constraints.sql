-- Dadi-Dada Drop — Additional PostgreSQL Integrity Constraints
-- Run after `npx prisma migrate dev` or `npx prisma db push` to enforce database-level invariants.

-- 1. Prevent invalid parking slot capacities
ALTER TABLE "ParkingLocation"
  ADD CONSTRAINT chk_parking_total_slots_positive CHECK ("totalSlots" > 0),
  ADD CONSTRAINT chk_parking_available_slots_bounds CHECK ("availableSlots" >= 0 AND "availableSlots" <= "totalSlots"),
  ADD CONSTRAINT chk_parking_base_fee_non_negative CHECK ("baseFeePaise" >= 0);

-- 2. Prevent negative pricing & invalid fee percentages
ALTER TABLE "PricingRule"
  ADD CONSTRAINT chk_pricing_base_non_negative CHECK ("basePricePaise" >= 0),
  ADD CONSTRAINT chk_pricing_return_non_negative CHECK ("returnAddonPaise" >= 0),
  ADD CONSTRAINT chk_pricing_fee_percent_bounds CHECK ("platformFeePercent" >= 0 AND "platformFeePercent" <= 50);

-- 3. Prevent invalid feedback ratings
ALTER TABLE "Feedback"
  ADD CONSTRAINT chk_feedback_rating_bounds CHECK ("rating" >= 1 AND "rating" <= 5),
  ADD CONSTRAINT chk_feedback_safety_bounds CHECK ("safetyRating" IS NULL OR ("safetyRating" >= 1 AND "safetyRating" <= 5)),
  ADD CONSTRAINT chk_feedback_patience_bounds CHECK ("patienceRating" IS NULL OR ("patienceRating" >= 1 AND "patienceRating" <= 5));

-- 4. Prevent duplicate active captain assignments at the database level
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_captain_booking
  ON "Booking" ("captainId")
  WHERE "captainId" IS NOT NULL
    AND "status" IN ('ASSIGNED', 'CAPTAIN_ACCEPTED', 'IN_PROGRESS', 'RETURN_ASSIGNED', 'RETURN_IN_PROGRESS');

-- 5. Prevent negative handover attempts & payment amounts
ALTER TABLE "HandoverVerification"
  ADD CONSTRAINT chk_handover_attempts_non_negative CHECK ("attemptCount" >= 0);

ALTER TABLE "Payment"
  ADD CONSTRAINT chk_payment_amount_positive CHECK ("amountPaise" > 0);
