// SOURCE:
// PRD FR-POE-01, FR-POE-02, FR-POE-03, FR-POE-04
// TRD 4.1, 9.1
// Implementation Plan Phase 3
// Task 3.1.1

const MS_PER_DAY = 86400000;
const RECALL_FIELDS = ['crowdLevel', 'lightingCondition', 'businessesOpen', 'activityObserved'];
const ADJACENT_SLOTS = {
  morning: ['afternoon'],
  afternoon: ['morning', 'evening'],
  evening: ['afternoon', 'night'],
  night: ['evening']
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundScore(value) {
  return Math.round(value * 100) / 100;
}

function normalizeDate(visitDate) {
  if (!visitDate) {
    return null;
  }

  const parsed = visitDate instanceof Date ? visitDate : new Date(visitDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function computeDateScore(visitDate) {
  const parsedDate = normalizeDate(visitDate);
  if (!parsedDate) {
    return 0;
  }

  const daysAgo = (Date.now() - parsedDate.getTime()) / MS_PER_DAY;
  if (daysAgo <= 7) return 1;
  if (daysAgo <= 30) return 0.8;
  if (daysAgo <= 90) return 0.6;
  if (daysAgo <= 180) return 0.4;
  if (daysAgo <= 365) return 0.2;
  return 0;
}

function computeTimeScore(visitTimeSlot, ratingTimeSlot) {
  if (!visitTimeSlot || !ratingTimeSlot) {
    return 0;
  }

  if (visitTimeSlot === ratingTimeSlot) {
    return 1;
  }

  if ((ADJACENT_SLOTS[ratingTimeSlot] || []).includes(visitTimeSlot)) {
    return 0.5;
  }

  return 0.25;
}

function computeRecallScore(recallAnswers = null) {
  if (!recallAnswers) {
    return 0;
  }

  const answered = RECALL_FIELDS.filter(field => recallAnswers[field] != null).length;
  const base = answered / RECALL_FIELDS.length;
  const additionalDetail = recallAnswers.additionalDetail || '';
  const bonus = additionalDetail.trim().length >= 20 ? 0.15 : 0;
  return clamp(base + bonus, 0, 1);
}

function computeNarrativeScore(comment = '') {
  const length = comment.trim().length;
  if (length >= 100) return 0.3;
  if (length >= 50) return 0.2;
  if (length >= 20) return 0.1;
  return 0;
}

function computeECS(data = {}) {
  const dateScore = computeDateScore(data.visitDate);
  const timeScore = computeTimeScore(data.visitTimeSlot, data.timeSlot);
  const recallScore = computeRecallScore(data.recallAnswers);
  const narrativeScore = computeNarrativeScore(data.comment);

  const raw =
    0.35 * dateScore +
    0.25 * timeScore +
    0.3 * recallScore +
    0.1 * narrativeScore;

  const ecs = raw === 0 ? 0.3 : roundScore(clamp(raw, 0, 1));

  return {
    ecs,
    ecsBreakdown: {
      dateScore,
      timeScore,
      recallScore,
      narrativeScore
    }
  };
}

function validatePoEDates(visitDate) {
  const parsedDate = normalizeDate(visitDate);
  if (!parsedDate) {
    return { valid: false, error: 'Visit date is invalid' };
  }

  const now = Date.now();
  if (parsedDate.getTime() > now) {
    return { valid: false, error: 'Visit date cannot be in the future' };
  }

  if (parsedDate.getTime() < now - 365 * MS_PER_DAY) {
    return { valid: false, error: 'Visit date must be within the last year' };
  }

  return { valid: true };
}

module.exports = {
  computeDateScore,
  computeECS,
  computeNarrativeScore,
  computeRecallScore,
  computeTimeScore,
  validatePoEDates
};
