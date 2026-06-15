// SOURCE:
// Implementation Plan Phase 7A.2
// Tasks Epic 7 Task 7.1.2
// App Flow 2.2 and API Contracts section 3

export const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'];

const TIME_SLOT_LABELS = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night'
};

const REPUTATION_LEVEL_LABELS = {
  new_contributor: 'New Contributor',
  emerging_contributor: 'Emerging Contributor',
  trusted_contributor: 'Trusted Contributor',
  established_contributor: 'Established Contributor',
  anchor_contributor: 'Anchor Contributor'
};

const ECS_COLORS = {
  low: '#94A3B8',
  moderate: '#60A5FA',
  good: '#38BDF8',
  high: '#8B5CF6'
};

function parseDateInput(date) {
  if (!date) return null;
  if (date instanceof Date) {
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof date === 'string') {
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T00:00:00`)
      : new Date(date);
    return Number.isNaN(normalized.getTime()) ? null : normalized;
  }
  return null;
}

function startOfLocalDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

export function isValidVisitDate(date) {
  const parsed = parseDateInput(date);
  if (!parsed) return false;

  const visitDay = startOfLocalDay(parsed);
  const today = startOfLocalDay(new Date());
  const earliest = new Date(today);
  earliest.setDate(earliest.getDate() - 365);

  return visitDay <= today && visitDay >= earliest;
}

export function formatVisitDate(date) {
  const parsed = parseDateInput(date);
  if (!parsed) return '';

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimeSlotFromDate(date = new Date()) {
  const parsed = parseDateInput(date);
  if (!parsed) return null;

  const hour = parsed.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function ecsToLabel(ecs) {
  const value = clamp01(ecs);
  if (value >= 0.75) return 'High';
  if (value >= 0.55) return 'Good';
  if (value >= 0.35) return 'Moderate';
  return 'Low';
}

export function ecsToPercent(ecs) {
  return Math.round(clamp01(ecs) * 100);
}

export function ecsToColor(ecs) {
  const label = ecsToLabel(ecs).toLowerCase();
  return ECS_COLORS[label];
}

export function reputationLevelToLabel(level) {
  return REPUTATION_LEVEL_LABELS[level] || 'New Contributor';
}

export function getTimeSlotLabel(slot) {
  return TIME_SLOT_LABELS[slot] || '';
}
