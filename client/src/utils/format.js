export const ASSISTANCE_TYPES = [
  {
    value: 'WALKING_SUPPORT',
    label: 'Walking Support',
    description: 'Gentle steady-arm support and unhurried pacing from parking to destination.',
    badge: 'Most Popular',
  },
  {
    value: 'WHEELCHAIR_ESCORT',
    label: 'Wheelchair Escort',
    description: 'Trained captain assistance with foldable wheelchair and ramp-first routing.',
    badge: 'Ramp Priority',
  },
  {
    value: 'STROLLER_AND_ELDER_ESCORT',
    label: 'Elder & Family Escort',
    description: 'Coordinated support for senior guests accompanied by family members.',
    badge: 'Family Friendly',
  },
  {
    value: 'VISUAL_GUIDANCE',
    label: 'Visual Guidance',
    description: 'Clear verbal cues, obstacle awareness, and calm sighted-guide accompaniment.',
    badge: 'Specialized',
  },
  {
    value: 'HEARING_SUPPORT',
    label: 'Hearing Support',
    description: 'Visual communication, large-print trip card, and clear written confirmations.',
    badge: 'Large-Print Card',
  },
  {
    value: 'COMPANION_ESCORT',
    label: 'Gentle Companion Escort',
    description: 'Friendly company, rest-bench pauses, and safe handover for independent seniors.',
    badge: 'Light Support',
  },
];

export const TRAINING_MODULES = [
  {
    code: 'MOBILITY_ASSIST_101',
    title: 'Non-Medical Mobility & Safe Walking Support',
    provider: 'Dadi-Dada Academy',
  },
  {
    code: 'SENIOR_DIGNITY_CONSENT',
    title: 'Dignity, Consent & Elder Autonomy',
    provider: 'SilverCare Institute',
  },
  {
    code: 'EMERGENCY_PROTOCOL',
    title: 'Emergency Escalation & Safe Handover',
    provider: 'Dadi-Dada Academy',
  },
];

export function formatINR(paise = 0) {
  return `₹${(Number(paise) / 100).toFixed(2)}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function humanizeEnum(val = '') {
  return String(val)
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getDashboardPath(role) {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'CAPTAIN':
      return '/captain';
    case 'PARKING_PARTNER':
      return '/partner';
    case 'CUSTOMER':
    default:
      return '/customer';
  }
}
