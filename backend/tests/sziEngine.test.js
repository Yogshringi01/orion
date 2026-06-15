// SOURCE:
// Algorithms sections 6 and 7
// Testing Strategy 2.4
// Implementation Plan Phase 5

const mongoose = require('mongoose');
const Location = require('../models/Location');
const LocationSZCI = require('../models/LocationSZCI');
const {
  computeCompositeScore,
  computeSZCIScore,
  distanceToScore
} = require('../services/sziEngine');

function buildLocation(slotOverrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    timeSlots: [
      { slot: 'morning', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'afternoon', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'evening', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'night', sti: null, category: 'unrated', ratingCount: 0 }
    ].map(slot => ({ ...slot, ...(slotOverrides[slot.slot] || {}) }))
  };
}

describe('sziEngine', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('computeSZCIScore returns 10 when all components are at zero meters', () => {
    const result = computeSZCIScore({
      policeStations: { nearestMeters: 0, count: 1 },
      hospitals: { nearestMeters: 0, count: 1 },
      transport: { nearestMeters: 0, count: 1 },
      pharmacies: { nearestMeters: 0, count: 1 },
      stores: { nearestMeters: 0, count: 1 }
    });

    expect(result.szcScore).toBe(10);
    expect(result.dataCompleteness).toBe(5);
    expect(result.components.policeProximity.score).toBe(10);
  });

  test('distance scoring follows documented component scales', () => {
    expect(distanceToScore(500, 100)).toBe(5);
    expect(distanceToScore(1000, 200)).toBe(5);
    expect(distanceToScore(500, 50)).toBe(0);
    expect(distanceToScore(null, 100)).toBeNull();
  });

  test('computeSZCIScore excludes null components from average', () => {
    const result = computeSZCIScore({
      policeStations: { nearestMeters: 500, count: 1 },
      hospitals: { nearestMeters: 1000, count: 1 },
      transport: { nearestMeters: 100, count: 2 },
      pharmacies: { nearestMeters: null, count: 0 },
      stores: { nearestMeters: null, count: 0 }
    });

    expect(result.szcScore).toBe(6);
    expect(result.dataCompleteness).toBe(3);
  });

  test('computeSZCIScore returns null when no infrastructure data is available', () => {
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

  test('computeCompositeScore returns SZCI-only data with no community category', async () => {
    const location = buildLocation();
    jest.spyOn(Location, 'findById').mockResolvedValue(location);
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue({ szcScore: 7 });

    const result = await computeCompositeScore(location._id, 'evening');

    expect(result).toEqual(
      expect.objectContaining({
        compositeScore: 7,
        compositeCategory: null,
        dataSource: 'szci_only',
        szcWeight: 1
      })
    );
  });

  test('computeCompositeScore gives community full weight at threshold', async () => {
    const location = buildLocation({
      evening: { sti: 8, category: 'safe', ratingCount: 10 }
    });
    jest.spyOn(Location, 'findById').mockResolvedValue(location);
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue({ szcScore: 5 });

    const result = await computeCompositeScore(location._id, 'evening');

    expect(result).toEqual(
      expect.objectContaining({
        compositeScore: 8,
        compositeCategory: 'safe',
        dataSource: 'community_only',
        szcWeight: 0
      })
    );
  });

  test('computeCompositeScore blends community and infrastructure before threshold', async () => {
    const location = buildLocation({
      evening: { sti: 8, category: 'safe', ratingCount: 5 }
    });
    jest.spyOn(Location, 'findById').mockResolvedValue(location);
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue({ szcScore: 6 });

    const result = await computeCompositeScore(location._id, 'evening');

    expect(result.szcWeight).toBe(0.5);
    expect(result.compositeScore).toBe(7);
    expect(result.dataSource).toBe('blended');
  });

  test('computeCompositeScore returns none when both sources are missing', async () => {
    const location = buildLocation();
    jest.spyOn(Location, 'findById').mockResolvedValue(location);
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue(null);

    const result = await computeCompositeScore(location._id, 'evening');

    expect(result).toEqual(
      expect.objectContaining({
        compositeScore: null,
        compositeCategory: 'unrated',
        dataSource: 'none'
      })
    );
  });
});
