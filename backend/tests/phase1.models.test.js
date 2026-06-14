// SOURCE:
// PRD FR-ID-01, FR-POE-02, FR-SZCI-01
// TRD 6.1
// Implementation Plan Phase 1 Validation Checklist
// Task 1.1.1 through 1.5.1

const mongoose = require('mongoose');

const User = require('../models/User');
const Rating = require('../models/Rating');
const UserTrust = require('../models/UserTrust');
const Location = require('../models/Location');
const STIHistory = require('../models/STIHistory');
const LocationSZCI = require('../models/LocationSZCI');
const ContributionPoE = require('../models/ContributionPoE');

describe('Phase 1 backend schema foundation', () => {
  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('all Phase 1 models are importable', () => {
    expect(User.modelName).toBe('User');
    expect(Rating.modelName).toBe('Rating');
    expect(UserTrust.modelName).toBe('UserTrust');
    expect(Location.modelName).toBe('Location');
    expect(STIHistory.modelName).toBe('STIHistory');
    expect(LocationSZCI.modelName).toBe('LocationSZCI');
    expect(ContributionPoE.modelName).toBe('ContributionPoE');
  });

  test('User accepts valid pseudonym and rejects invalid pseudonym', () => {
    const validUser = new User({
      name: 'Priya',
      email: 'priya@example.com',
      password: 'secret123',
      pseudonym: 'SafeFox21'
    });
    expect(validUser.validateSync()).toBeUndefined();

    const invalidUser = new User({
      name: 'Priya',
      email: 'priya2@example.com',
      password: 'secret123',
      pseudonym: 'Safe Fox 21'
    });
    expect(invalidUser.validateSync()).toBeDefined();
  });

  test('User reputation defaults and enum constraints are valid', () => {
    const user = new User({
      name: 'Meera',
      email: 'meera@example.com',
      password: 'secret123'
    });
    expect(user.reputationScore).toBe(0);
    expect(user.contributionCount).toBe(0);
    expect(user.reputationLevel).toBe('new_contributor');

    user.reputationLevel = 'level_three';
    expect(user.validateSync()).toBeDefined();
  });

  test('User safe serializers do not expose private fields', () => {
    const user = new User({
      name: 'Sanya',
      email: 'sanya@example.com',
      password: 'secret123',
      pseudonym: 'AmberTrail88',
      anonTokenHash: 'hashed-token',
      ratedLocationIds: [new mongoose.Types.ObjectId()]
    });

    const safe = user.toSafeObject();
    expect(safe).not.toHaveProperty('email');
    expect(safe).not.toHaveProperty('name');
    expect(safe).not.toHaveProperty('password');
    expect(safe).not.toHaveProperty('anonTokenHash');
    expect(safe).not.toHaveProperty('pushSubscription');
    expect(safe).not.toHaveProperty('ratedLocationIds');
    expect(safe.pseudonym).toBe('AmberTrail88');

    const publicProfile = user.toPublicProfile();
    expect(Object.keys(publicProfile).sort()).toEqual([
      'contributionCount',
      'pseudonym',
      'reputationLevel'
    ]);
  });

  test('Rating validates ECS range and PoE fields', () => {
    const base = {
      locationId: new mongoose.Types.ObjectId(),
      userToken: 'hashed-token',
      timeSlot: 'evening',
      lighting: 7,
      crowdBehavior: 6,
      policeVisibility: 5,
      incidentWeight: 2
    };

    const validRating = new Rating({
      ...base,
      visitTimeSlot: 'evening',
      recallAnswers: {
        crowdLevel: 'medium',
        lightingCondition: 'well_lit',
        businessesOpen: 'yes',
        activityObserved: 'normal',
        additionalDetail: 'Police patrol near the entrance'
      },
      ecs: 0.8
    });
    expect(validRating.validateSync()).toBeUndefined();

    const invalidEcs = new Rating({ ...base, ecs: 1.5 });
    expect(invalidEcs.validateSync()).toBeDefined();

    const invalidRecall = new Rating({
      ...base,
      recallAnswers: { crowdLevel: 'crowded-ish' }
    });
    expect(invalidRecall.validateSync()).toBeDefined();
  });

  test('Rating pre-save computes rawSTI without database access', async () => {
    const rating = new Rating({
      locationId: new mongoose.Types.ObjectId(),
      userToken: 'hashed-token',
      timeSlot: 'evening',
      lighting: 7,
      crowdBehavior: 6,
      policeVisibility: 5,
      incidentWeight: 2
    });

    await rating.validate();
    await new Promise((resolve, reject) => {
      rating.$__schema.s.hooks.execPre('save', rating, error => {
        if (error) reject(error);
        else resolve();
      });
    });

    expect(rating.rawSTI).toBe(6.5);
  });

  test('UserTrust recomputeTRS applies baseline, ECS bonus, and flagging', () => {
    const lowData = new UserTrust({ tokenHash: 'one', totalRatings: 2, consensusMatches: 2 });
    lowData.recomputeTRS();
    expect(lowData.trs).toBe(0.5);

    const highTrust = new UserTrust({
      tokenHash: 'two',
      totalRatings: 10,
      consensusMatches: 8,
      avgECS: 1
    });
    highTrust.recomputeTRS();
    expect(highTrust.trs).toBe(0.9);
    expect(highTrust.isFlagged).toBe(false);

    const flagged = new UserTrust({
      tokenHash: 'three',
      totalRatings: 5,
      consensusMatches: 1,
      avgECS: 0.3
    });
    flagged.recomputeTRS();
    expect(flagged.trs).toBe(0.2);
    expect(flagged.isFlagged).toBe(true);
  });

  test('Location schema includes four default time slots and SZCI refresh timestamp', () => {
    const location = new Location({
      name: 'Koramangala 5th Block Market',
      area: 'Koramangala',
      location: { type: 'Point', coordinates: [77.6167, 12.9352] }
    });

    expect(location.validateSync()).toBeUndefined();
    expect(location.timeSlots.map(slot => slot.slot)).toEqual([
      'morning',
      'afternoon',
      'evening',
      'night'
    ]);
    expect(location.szciLastRefreshed).toBeNull();
  });

  test('LocationSZCI validates required location and defaults', () => {
    const szci = new LocationSZCI({ locationId: new mongoose.Types.ObjectId() });
    expect(szci.validateSync()).toBeUndefined();
    expect(szci.szcScore).toBeNull();
    expect(szci.dataCompleteness).toBe(0);
    expect(szci.dataSource).toBe('unavailable');

    const invalid = new LocationSZCI({
      locationId: new mongoose.Types.ObjectId(),
      szcScore: 11
    });
    expect(invalid.validateSync()).toBeDefined();
  });

  test('ContributionPoE requires ratingId and userToken', () => {
    const missingFields = new ContributionPoE({});
    expect(missingFields.validateSync()).toBeDefined();

    const valid = new ContributionPoE({
      ratingId: new mongoose.Types.ObjectId(),
      userToken: 'hashed-token',
      ecs: 0.7
    });
    expect(valid.validateSync()).toBeUndefined();
  });
});
