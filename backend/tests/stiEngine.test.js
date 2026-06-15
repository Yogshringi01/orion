// SOURCE:
// Algorithms sections 2, 3, and 8
// Testing Strategy Phase 4 validation
// Implementation Plan Phase 4

const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const Location = require('../models/Location');
const UserTrust = require('../models/UserTrust');
const STIHistory = require('../models/STIHistory');
const reputationEngine = require('../services/reputationEngine');
const {
  updateLocationSTI,
  updateUserTRS
} = require('../utils/stiEngine');

function buildLocation(id) {
  const location = new Location({
    _id: id,
    name: 'Koramangala Metro Station',
    area: 'Koramangala',
    location: { type: 'Point', coordinates: [77.6167, 12.9352] }
  });
  location.save = jest.fn().mockResolvedValue(location);
  return location;
}

function buildRating(locationId, userToken, values) {
  return new Rating({
    locationId,
    userToken,
    timeSlot: 'evening',
    lighting: values.lighting,
    crowdBehavior: values.crowdBehavior,
    policeVisibility: values.policeVisibility,
    incidentWeight: values.incidentWeight,
    ecs: values.ecs || 0.3
  });
}

describe('stiEngine Phase 4 integration', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('updateLocationSTI computes trust-weighted slot STI from included ratings', async () => {
    const locationId = new mongoose.Types.ObjectId();
    const location = buildLocation(locationId);
    const ratings = [
      buildRating(locationId, 'high-trust', {
        lighting: 10,
        crowdBehavior: 10,
        policeVisibility: 10,
        incidentWeight: 0
      }),
      buildRating(locationId, 'neutral-trust', {
        lighting: 5,
        crowdBehavior: 5,
        policeVisibility: 5,
        incidentWeight: 5
      }),
      buildRating(locationId, 'low-trust', {
        lighting: 1,
        crowdBehavior: 1,
        policeVisibility: 1,
        incidentWeight: 9
      })
    ];

    jest.spyOn(Location, 'findById').mockResolvedValue(location);
    jest.spyOn(Rating, 'find').mockResolvedValue(ratings);
    jest.spyOn(UserTrust, 'findOne').mockImplementation(({ tokenHash }) => {
      const trsByToken = {
        'high-trust': 0.9,
        'neutral-trust': 0.5,
        'low-trust': 0.1
      };
      return Promise.resolve(new UserTrust({ tokenHash, trs: trsByToken[tokenHash] }));
    });
    jest.spyOn(STIHistory, 'create').mockResolvedValue({});

    const updated = await updateLocationSTI(locationId, 'evening');
    const evening = updated.timeSlots.find(slot => slot.slot === 'evening');

    expect(evening.ratingCount).toBe(3);
    expect(evening.avgLighting).toBe(7.7);
    expect(evening.avgCrowd).toBe(7.7);
    expect(evening.avgPolice).toBe(7.7);
    expect(evening.avgIncident).toBe(2.3);
    expect(evening.sti).toBe(7.7);
    expect(evening.category).toBe('moderate');
    expect(updated.overallSTI).toBe(7.7);
    expect(location.save).toHaveBeenCalled();
    expect(STIHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        locationId,
        timeSlot: 'evening',
        sti: 7.7,
        category: 'moderate',
        ratingCount: 3
      })
    );
  });

  test('updateLocationSTI keeps STI unpublished below three included ratings', async () => {
    const locationId = new mongoose.Types.ObjectId();
    const location = buildLocation(locationId);
    const ratings = [
      buildRating(locationId, 'one', {
        lighting: 10,
        crowdBehavior: 10,
        policeVisibility: 10,
        incidentWeight: 0
      }),
      buildRating(locationId, 'two', {
        lighting: 9,
        crowdBehavior: 9,
        policeVisibility: 9,
        incidentWeight: 1
      })
    ];

    jest.spyOn(Location, 'findById').mockResolvedValue(location);
    jest.spyOn(Rating, 'find').mockResolvedValue(ratings);
    jest.spyOn(STIHistory, 'create').mockResolvedValue({});

    const updated = await updateLocationSTI(locationId, 'evening');
    const evening = updated.timeSlots.find(slot => slot.slot === 'evening');

    expect(evening.ratingCount).toBe(2);
    expect(evening.sti).toBeNull();
    expect(evening.category).toBe('unrated');
    expect(updated.overallSTI).toBeNull();
    expect(STIHistory.create).not.toHaveBeenCalled();
  });

  test('updateUserTRS updates rolling ECS and recomputes TRS', async () => {
    const trust = new UserTrust({
      tokenHash: 'registered-token',
      totalRatings: 2,
      consensusMatches: 2,
      flaggedRatings: 0,
      avgECS: 0.3,
      ecsWeightedContributions: 0.6
    });
    trust.save = jest.fn().mockResolvedValue(trust);

    jest.spyOn(UserTrust, 'findOne').mockResolvedValue(trust);
    jest.spyOn(reputationEngine, 'updateUserReputation').mockResolvedValue(null);

    const updated = await updateUserTRS('registered-token', 7.1, 7.0, 0.9);

    expect(updated.totalRatings).toBe(3);
    expect(updated.consensusMatches).toBe(3);
    expect(updated.flaggedRatings).toBe(0);
    expect(updated.avgECS).toBeCloseTo(0.5);
    expect(updated.ecsWeightedContributions).toBeCloseTo(1.5);
    expect(updated.trs).toBe(0.98);
    expect(trust.save).toHaveBeenCalled();
    expect(reputationEngine.updateUserReputation).not.toHaveBeenCalled();
  });

  test('updateUserTRS links registered user and updates reputation non-fatally', async () => {
    const userId = new mongoose.Types.ObjectId();
    const trust = new UserTrust({
      tokenHash: 'user-token',
      totalRatings: 4,
      consensusMatches: 3,
      flaggedRatings: 1,
      avgECS: 0.7,
      ecsWeightedContributions: 2.8
    });
    trust.save = jest.fn().mockResolvedValue(trust);

    jest.spyOn(UserTrust, 'findOne').mockResolvedValue(trust);
    jest.spyOn(reputationEngine, 'updateUserReputation').mockResolvedValue({ _id: userId });

    const updated = await updateUserTRS('user-token', 8, 8.5, 0.9, userId);

    expect(updated.userId.toString()).toBe(userId.toString());
    expect(updated.totalRatings).toBe(5);
    expect(reputationEngine.updateUserReputation).toHaveBeenCalledWith(userId, updated);
  });
});
