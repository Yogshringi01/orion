// SOURCE:
// Algorithms sections 6 and 7
// Testing Strategy 2.4
// Implementation Plan Phase 5
// Task 5.2.1

jest.mock('../models/Location', () => ({
  findById: jest.fn(),
  find: jest.fn()
}));

jest.mock('../models/LocationSZCI', () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  find: jest.fn()
}));

jest.mock('../services/sziDataFetcher', () => ({
  fetchSZCIData: jest.fn()
}));

const {
  computeSZCIScore,
  distanceToScore
} = require('../services/sziEngine');

describe('sziEngine', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('computeSZCIScore averages all non-null components', () => {
    const result = computeSZCIScore({
      policeStations: { nearestMeters: 0, count: 1 },
      hospitals: { nearestMeters: 200, count: 1 },
      transport: { nearestMeters: 50, count: 1 },
      pharmacies: { nearestMeters: 100, count: 1 },
      stores: { nearestMeters: 50, count: 1 }
    });

    expect(result.szcScore).toBe(9.2);
    expect(result.dataCompleteness).toBe(5);
  });

  test('computeSZCIScore excludes null values from average', () => {
    const result = computeSZCIScore({
      policeStations: { nearestMeters: 500, count: 1 },
      hospitals: { nearestMeters: null, count: 0 },
      transport: { nearestMeters: 100, count: 2 },
      pharmacies: { nearestMeters: null, count: 0 },
      stores: { nearestMeters: null, count: 0 }
    });

    expect(result.szcScore).toBe(6.5);
    expect(result.dataCompleteness).toBe(2);
  });

  test('computeSZCIScore returns null when all components are null', () => {
    const result = computeSZCIScore({
      policeStations: { nearestMeters: null, count: 0 },
      hospitals: { nearestMeters: null, count: 0 },
      transport: { nearestMeters: null, count: 0 },
      pharmacies: { nearestMeters: null, count: 0 },
      stores: { nearestMeters: null, count: 0 }
    });

    expect(result.szcScore).toBeNull();
    expect(result.dataCompleteness).toBe(0);
  });

  test('distanceToScore maps 0m to 10 and max radius to 0 within range', () => {
    expect(distanceToScore(0, 100)).toBe(10);
    expect(distanceToScore(1000, 100)).toBe(0);
    expect(distanceToScore(500, 100)).toBeGreaterThanOrEqual(0);
    expect(distanceToScore(500, 100)).toBeLessThanOrEqual(10);
  });

  test('computeSZCIScore counts non-null infrastructure sources correctly', () => {
    const result = computeSZCIScore({
      policeStations: { nearestMeters: 250, count: 2 },
      hospitals: { nearestMeters: null, count: 0 },
      transport: { nearestMeters: 75, count: 1 },
      pharmacies: { nearestMeters: 180, count: 1 },
      stores: { nearestMeters: null, count: 0 }
    });

    expect(result.dataCompleteness).toBe(3);
  });
});
