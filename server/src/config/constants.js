export const ROLES = {
  CUSTOMER: 'CUSTOMER',
  CAPTAIN: 'CAPTAIN',
  ADMIN: 'ADMIN',
  PARKING_PARTNER: 'PARKING_PARTNER',
};

export const REQUIRED_TRAINING_MODULES = [
  'MOBILITY_ASSIST_101',
  'SENIOR_DIGNITY_CONSENT',
  'EMERGENCY_PROTOCOL',
];

export const ACTIVE_BOOKING_STATUSES = [
  'ASSIGNED',
  'CAPTAIN_ACCEPTED',
  'IN_PROGRESS',
  'RETURN_ASSIGNED',
  'RETURN_IN_PROGRESS',
];

export const TERMINAL_BOOKING_STATUSES = ['COMPLETED', 'CANCELLED'];

export const ACTIVE_TRIP_STATUSES = [
  'SCHEDULED',
  'CAPTAIN_EN_ROUTE',
  'MET_PASSENGER',
  'CONSENT_RECORDED',
  'ESCORTING',
  'ARRIVED',
  'HANDOVER_PENDING',
  'HANDOVER_FAILED',
];

// Allowed state machine transitions for Trips
export const TRIP_TRANSITIONS = {
  SCHEDULED: ['CAPTAIN_EN_ROUTE', 'CANCELLED', 'ESCALATED'],
  CAPTAIN_EN_ROUTE: ['MET_PASSENGER', 'CANCELLED', 'ESCALATED'],
  MET_PASSENGER: ['CONSENT_RECORDED', 'CANCELLED', 'ESCALATED'],
  CONSENT_RECORDED: ['ESCORTING', 'CANCELLED', 'ESCALATED'],
  ESCORTING: ['ARRIVED', 'ESCALATED'],
  ARRIVED: ['HANDOVER_PENDING', 'ESCALATED'],
  HANDOVER_PENDING: ['COMPLETED', 'HANDOVER_FAILED', 'ESCALATED'],
  HANDOVER_FAILED: ['HANDOVER_PENDING', 'ESCALATED'],
  ESCALATED: ['HANDOVER_PENDING', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

// Assignment scoring weights (total = 100 points)
// Note: Eligibility gates (verified, background check passed, required trainings approved,
// available, no active trip, matching assistance competency) are strictly enforced BEFORE scoring.
export const ASSIGNMENT_WEIGHTS = {
  DISTANCE: 25,
  COMPETENCY_MATCH: 25,
  TRAINING_DEPTH: 15,
  RATING: 15,
  WORKLOAD_BALANCE: 10,
  CUSTOMER_PREFERENCE: 10,
};

export const ASSISTANCE_LABELS = {
  WALKING_SUPPORT: 'Walking Support',
  WHEELCHAIR_ESCORT: 'Wheelchair Escort',
  STROLLER_AND_ELDER_ESCORT: 'Elder & Family Escort',
  VISUAL_GUIDANCE: 'Visual Guidance',
  HEARING_SUPPORT: 'Hearing Support',
  COMPANION_ESCORT: 'Gentle Companion Escort',
};

export const SERVICE_DISCLAIMER =
  'Dadi-Dada Drop provides non-medical mobility assistance and human escort services only. Medical care, clinical lifting, and medical transportation must be arranged separately through qualified medical providers.';
