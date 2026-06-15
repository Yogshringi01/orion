// SOURCE:
// Algorithms section 5
// Testing Strategy 2.3
// Implementation Plan Phase 4

const mongoose = require('mongoose');
const {
  computeReputation,
  deriveReputationLevel
} = require('../services/reputationEngine');

describe('reputationEngine', () => {
  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('max inputs produce anchor contributor with score 100', () => {
    expect(
      computeReputation({
        avgECS: 1,
        totalRatings: 20,
        consensusMatches: 20,
        flaggedRatings: 0
      })
    ).toEqual({
      reputationScore: 100,
      reputationLevel: 'anchor_contributor'
    });
  });

  test('low quality inputs remain new contributor', () => {
    const result = computeReputation({
      avgECS: 0,
      totalRatings: 1,
      consensusMatches: 0,
      flaggedRatings: 1
    });

    expect(result.reputationScore).toBe(1);
    expect(result.reputationLevel).toBe('new_contributor');
  });

  test('zero ratings return default reputation', () => {
    expect(computeReputation({ totalRatings: 0 })).toEqual({
      reputationScore: 0,
      reputationLevel: 'new_contributor'
    });
  });

  test('level boundaries match documented tiers', () => {
    expect(deriveReputationLevel(20)).toBe('new_contributor');
    expect(deriveReputationLevel(21)).toBe('emerging_contributor');
    expect(deriveReputationLevel(40)).toBe('emerging_contributor');
    expect(deriveReputationLevel(41)).toBe('trusted_contributor');
    expect(deriveReputationLevel(60)).toBe('trusted_contributor');
    expect(deriveReputationLevel(61)).toBe('established_contributor');
    expect(deriveReputationLevel(80)).toBe('established_contributor');
    expect(deriveReputationLevel(81)).toBe('anchor_contributor');
  });

  test('volume contribution is capped at 20 ratings', () => {
    const twentyRatings = computeReputation({
      avgECS: 0,
      totalRatings: 20,
      consensusMatches: 0,
      flaggedRatings: 20
    });
    const twentyFiveRatings = computeReputation({
      avgECS: 0,
      totalRatings: 25,
      consensusMatches: 0,
      flaggedRatings: 25
    });

    expect(twentyRatings.reputationScore).toBe(20);
    expect(twentyFiveRatings.reputationScore).toBe(20);
  });
});
