import { z } from 'zod';

const assistanceTypeEnum = z.enum([
  'WALKING_SUPPORT',
  'WHEELCHAIR_ESCORT',
  'STROLLER_AND_ELDER_ESCORT',
  'VISUAL_GUIDANCE',
  'HEARING_SUPPORT',
  'COMPANION_ESCORT',
]);

const languageEnum = z.enum(['en', 'hi', 'mr']);
const uuidSchema = z.string().uuid('Invalid identifier format');
const phoneSchema = z.string().trim().min(7, 'Enter a valid phone number').max(20);

// Auth
export const registerSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: phoneSchema,
  role: z.enum(['CUSTOMER', 'CAPTAIN', 'PARKING_PARTNER']).optional().default('CUSTOMER'),
  preferredLanguage: languageEnum.optional().default('en'),
  city: z.string().trim().max(80).optional(),
  addressLine: z.string().trim().max(240).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

// User profile & emergency contact
export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: phoneSchema.optional(),
  preferredLanguage: languageEnum.optional(),
  city: z.string().trim().max(80).optional(),
  addressLine: z.string().trim().max(240).optional(),
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(60),
  phone: phoneSchema,
  isPrimary: z.boolean().optional().default(false),
  notes: z.string().trim().max(300).optional(),
});

// Captain
export const captainOnboardingSchema = z.object({
  idDocumentType: z.string().trim().min(2).max(60),
  idDocumentMasked: z.string().trim().min(4).max(40),
  backgroundCheckRef: z.string().trim().max(80).optional(),
  serviceRadiusKm: z.number().min(1).max(25).optional().default(5),
  assistanceSkills: z.array(assistanceTypeEnum).min(1, 'Select at least one assistance competency'),
  languagesSpoken: z.array(languageEnum).min(1).optional().default(['en', 'hi', 'mr']),
  equipmentAvailable: z.array(z.string().trim().max(80)).optional().default([]),
  bio: z.string().trim().max(500).optional(),
});

export const captainTrainingSchema = z.object({
  moduleCode: z.string().trim().min(3).max(60),
  moduleTitle: z.string().trim().min(3).max(140),
  providerName: z.string().trim().min(2).max(120),
  certificateRef: z.string().trim().max(100).optional(),
  completedAt: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  expiresAt: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
});

export const captainAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
  currentLatitude: z.number().min(-90).max(90).optional(),
  currentLongitude: z.number().min(-180).max(180).optional(),
});

// Parking & Meeting Points
export const createParkingSchema = z.object({
  name: z.string().trim().min(3).max(140),
  code: z.string().trim().min(3).max(40).regex(/^[A-Z0-9-]+$/, 'Code must use uppercase letters, numbers, and hyphens'),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  totalSlots: z.number().int().min(1).max(5000),
  availableSlots: z.number().int().min(0).max(5000),
  wheelchairFriendly: z.boolean().optional().default(true),
  coveredParking: z.boolean().optional().default(false),
  operatingHours: z.string().trim().max(60).optional().default('07:00 - 22:00'),
  baseFeePaise: z.number().int().min(0).max(500000).optional().default(4000),
  nearbyDestinations: z.array(z.string().trim().max(120)).optional().default([]),
  contactPhone: phoneSchema.optional(),
}).refine((data) => data.availableSlots <= data.totalSlots, {
  message: 'Available slots cannot exceed total slots',
  path: ['availableSlots'],
});

export const updateParkingSchema = z.object({
  name: z.string().trim().min(3).max(140).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  totalSlots: z.number().int().min(1).max(5000).optional(),
  availableSlots: z.number().int().min(0).max(5000).optional(),
  wheelchairFriendly: z.boolean().optional(),
  coveredParking: z.boolean().optional(),
  operatingHours: z.string().trim().max(60).optional(),
  baseFeePaise: z.number().int().min(0).max(500000).optional(),
  nearbyDestinations: z.array(z.string().trim().max(120)).optional(),
  contactPhone: phoneSchema.optional(),
});

export const meetingPointSchema = z.object({
  name: z.string().trim().min(2).max(120),
  landmark: z.string().trim().min(2).max(180),
  floorOrZone: z.string().trim().max(80).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  hasSeating: z.boolean().optional().default(true),
  hasShade: z.boolean().optional().default(true),
  hasRamp: z.boolean().optional().default(true),
  instructions: z.string().trim().max(400).optional(),
});

// Booking
export const createBookingSchema = z.object({
  parkingLocationId: uuidSchema,
  meetingPointId: uuidSchema,
  destinationName: z.string().trim().min(2).max(160),
  destinationAddress: z.string().trim().min(4).max(300),
  destinationLatitude: z.number().min(-90).max(90),
  destinationLongitude: z.number().min(-180).max(180),
  assistanceType: assistanceTypeEnum,
  includeReturn: z.boolean().optional().default(false),
  scheduledStartAt: z.string().min(10),
  scheduledReturnAt: z.string().optional().nullable(),
  preferredCaptainId: uuidSchema.optional().nullable(),
  specialInstructions: z.string().trim().max(500).optional(),
  printedCardRequested: z.boolean().optional().default(false),
  authorizedRecipientName: z.string().trim().min(2).max(120),
  authorizedRecipientPhone: phoneSchema,
  emergencyContactId: uuidSchema.optional().nullable(),
  emergencyContactInline: emergencyContactSchema.optional(),
  passenger: z.object({
    fullName: z.string().trim().min(2).max(120),
    ageGroup: z.enum(['60-69', '70-79', '80+', 'Mobility Support', 'Family Assisted']),
    preferredLanguage: languageEnum.optional().default('en'),
    mobilityNotes: z.string().trim().max(400).optional(),
    usesWheelchair: z.boolean().optional().default(false),
    usesWalkingAid: z.boolean().optional().default(false),
    hasSmartphone: z.boolean().optional().default(false),
    recipientRelation: z.string().trim().max(60).optional().default('Family Member'),
  }),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a brief cancellation reason').max(300),
});

export const rejectAssignmentSchema = z.object({
  reason: z.string().trim().max(300).optional().default('Captain unavailable'),
});

// Trip & Handover
export const consentSchema = z.object({
  scope: z.enum(['OUTBOUND_ESCORT', 'RETURN_ESCORT', 'GPS_SHARING', 'EMERGENCY_CONTACT_SHARE', 'ASSISTANCE_TERMS']),
  granted: z.boolean(),
  consentText: z.string().trim().min(5).max(500).optional(),
  passengerMethod: z.enum(['VERBAL_CONFIRMED', 'WRITTEN_CARD', 'DIGITAL']).optional().default('VERBAL_CONFIRMED'),
  notes: z.string().trim().max(300).optional(),
});

export const gpsLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  gpsOptIn: z.boolean().optional(),
});

export const verifyHandoverSchema = z.object({
  method: z.enum(['QR_AND_OTP', 'MANUAL_CODE_AND_OTP', 'SUPERVISOR_ASSISTED']),
  qrToken: z.string().trim().min(10).optional(),
  manualCardCode: z.string().trim().min(4).max(30).optional(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be exactly 6 digits').optional(),
  recipientName: z.string().trim().min(2, 'Authorized recipient name is required').max(120),
  recipientRelation: z.string().trim().min(2).max(60).optional().default('Authorized Recipient'),
  passengerConsentGiven: z.boolean(),
  supervisorOverrideReason: z.string().trim().max(300).optional(),
});

export const feedbackSchema = z.object({
  bookingId: uuidSchema,
  tripId: uuidSchema.optional(),
  rating: z.number().int().min(1).max(5),
  safetyRating: z.number().int().min(1).max(5).optional(),
  patienceRating: z.number().int().min(1).max(5).optional(),
  comment: z.string().trim().max(600).optional(),
  isComplaint: z.boolean().optional().default(false),
});

// Safety
export const safetyReportSchema = z.object({
  bookingId: uuidSchema.optional().nullable(),
  tripId: uuidSchema.optional().nullable(),
  category: z.enum(['HANDOVER_FAILURE', 'FALL_RISK', 'DELAY', 'CONDUCT', 'SOS_EMERGENCY', 'ACCESSIBILITY_HAZARD', 'OTHER']),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('MEDIUM'),
  description: z.string().trim().min(10, 'Please describe the safety concern clearly').max(1000),
  immediateActionTaken: z.string().trim().max(500).optional(),
  locationDescription: z.string().trim().max(300).optional(),
});

export const updateSafetyReportSchema = z.object({
  status: z.enum(['OPEN', 'INVESTIGATING', 'ESCALATED', 'RESOLVED', 'CLOSED']),
  resolutionNotes: z.string().trim().max(1000).optional(),
  assignedSupervisorId: uuidSchema.optional().nullable(),
});

// Payments
export const createPaymentOrderSchema = z.object({
  bookingId: uuidSchema,
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const verifyPaymentSchema = z.object({
  paymentId: uuidSchema,
  razorpayOrderId: z.string().trim().min(4),
  razorpayPaymentId: z.string().trim().min(4),
  razorpaySignature: z.string().trim().min(4),
});

// Admin
export const reviewCaptainSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED', 'SUSPENDED', 'UNDER_REVIEW']),
  backgroundCheckPassed: z.boolean().optional(),
  reason: z.string().trim().max(400).optional(),
});

export const reviewTrainingSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'EXPIRED']),
  reviewNotes: z.string().trim().max(400).optional(),
});

export const reviewParkingSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
  reason: z.string().trim().max(400).optional(),
});

export const updatePricingSchema = z.object({
  basePricePaise: z.number().int().min(1000).max(500000),
  returnAddonPaise: z.number().int().min(0).max(500000),
  perKmPaise: z.number().int().min(0).max(100000),
  platformFeePercent: z.number().int().min(0).max(50),
  isActive: z.boolean().optional().default(true),
});

export const uuidParamSchema = z.object({
  id: uuidSchema,
});
