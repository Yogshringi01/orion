// SOURCE:
// PRD FR-POE-02, FR-POE-03, FR-POE-04
// TRD 4.1
// Testing Strategy 2.1
// Task 3.1.1

const {
  computeDateScore,
  computeECS,
  computeNarrativeScore,
  computeRecallScore,
  computeTimeScore,
  validatePoEDates
} = require('../services/poeEngine');

describe('poeEngine', () => {
  const NOW = new Date('2026-06-14T12:00:00.000Z').getTime();

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('computeECS returns baseline for empty input', () => {
    expect(computeECS({})).toEqual({
      ecs: 0.3,
      ecsBreakdown: {
        dateScore: 0,
        timeScore: 0,
        recallScore: 0,
        narrativeScore: 0
      }
    });
  });

  test('computeECS returns high score for full recent matching PoE', () => {
    const result = computeECS({
      visitDate: new Date(NOW),
      visitTimeSlot: 'evening',
      timeSlot: 'evening',
      recallAnswers: {
        crowdLevel: 'medium',
        lightingCondition: 'well_lit',
        businessesOpen: 'yes',
        activityObserved: 'normal',
        additionalDetail: 'Police patrol visible near entrance'
      },
      comment: 'Very comfortable area with clear lighting, steady foot traffic, and visible patrol near the station entrance during my evening visit.'
    });

    expect(result.ecs).toBeGreaterThanOrEqual(0.85);
    expect(result.ecs).toBeLessThanOrEqual(1);
  });

  test('date score follows documented decay curve', () => {
    expect(computeDateScore(new Date(NOW - 3 * 86400000))).toBe(1);
    expect(computeDateScore(new Date(NOW - 15 * 86400000))).toBe(0.8);
    expect(computeDateScore(new Date(NOW - 60 * 86400000))).toBe(0.6);
    expect(computeDateScore(new Date(NOW - 120 * 86400000))).toBe(0.4);
    expect(computeDateScore(new Date(NOW - 300 * 86400000))).toBe(0.2);
  });

  test('date score decay matches 0, 8, and 91 day checkpoints', () => {
    expect(computeDateScore(new Date(NOW))).toBe(1);
    expect(computeDateScore(new Date(NOW - 8 * 86400000))).toBe(0.8);
    expect(computeDateScore(new Date(NOW - 91 * 86400000))).toBe(0.4);
  });

  test('time score handles exact, adjacent, non-adjacent, and missing slots', () => {
    expect(computeTimeScore('evening', 'evening')).toBe(1);
    expect(computeTimeScore('afternoon', 'evening')).toBe(0.5);
    expect(computeTimeScore('morning', 'night')).toBe(0.25);
    expect(computeTimeScore(null, 'evening')).toBe(0);
  });

  test('recall score counts answers and caps detail bonus', () => {
    expect(computeRecallScore({
      crowdLevel: 'medium',
      lightingCondition: 'well_lit',
      businessesOpen: 'yes',
      activityObserved: 'normal'
    })).toBe(1);

    expect(computeRecallScore({ crowdLevel: 'medium' })).toBe(0.25);

    expect(computeRecallScore({
      crowdLevel: 'medium',
      lightingCondition: 'well_lit',
      businessesOpen: 'yes',
      activityObserved: 'normal',
      additionalDetail: 'Police patrol near entrance'
    })).toBe(1);

    expect(computeRecallScore({})).toBe(0);
  });

  test('narrative score is intentionally capped at 0.3', () => {
    expect(computeNarrativeScore('Short')).toBe(0);
    expect(computeNarrativeScore('This comment is definitely twenty characters')).toBe(0.1);
    expect(computeNarrativeScore('x'.repeat(50))).toBe(0.2);
    expect(computeNarrativeScore('x'.repeat(100))).toBe(0.3);
  });

  test('validatePoEDates rejects future and stale dates', () => {
    expect(validatePoEDates(new Date(NOW + 86400000))).toEqual({
      valid: false,
      error: 'Visit date cannot be in the future'
    });

    expect(validatePoEDates(new Date(NOW - 400 * 86400000))).toEqual({
      valid: false,
      error: 'Visit date must be within the last year'
    });

    expect(validatePoEDates(new Date(NOW - 100 * 86400000))).toEqual({ valid: true });
  });

  test('ECS remains in range for varied inputs', () => {
    for (let i = 0; i < 100; i += 1) {
      const result = computeECS({
        visitDate: new Date(NOW - i * 86400000),
        visitTimeSlot: i % 2 === 0 ? 'morning' : 'night',
        timeSlot: 'evening',
        recallAnswers: i % 3 === 0 ? { crowdLevel: 'low' } : {},
        comment: 'x'.repeat(i)
      });

      expect(result.ecs).toBeGreaterThanOrEqual(0);
      expect(result.ecs).toBeLessThanOrEqual(1);
    }
  });
});
