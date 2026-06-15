// SOURCE:
// Algorithms section 5
// Testing Strategy 2.3
// Implementation Plan Phase 4
// Task 4.2.1

jest.mock('../models/User', () => ({
  findById: jest.fn()
}));

const User = require('../models/User');
const {
  computeReputation,
  deriveReputationLevel,
  updateUserReputation
} = require('../services/reputationEngine');

describe('reputationEngine', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('maximum inputs produce anchor contributor with score 100', () => {
    expect(
      computeReputation({
        avgECS: 1.0,
        totalRatings: 20,
        consensusMatches: 20,
        flaggedRatings: 0
      })
    ).toEqual({
      reputationScore: 100,
      reputationLevel: 'anchor_contributor'
    });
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
    expect(deriveReputationLevel(41)).toBe('trusted_contributor');
    expect(deriveReputationLevel(61)).toBe('established_contributor');
    expect(deriveReputationLevel(81)).toBe('anchor_contributor');
  });

  test('computeReputation keeps score within 0 and 100', () => {
    const result = computeReputation({
      avgECS: 1.0,
      totalRatings: 999,
      consensusMatches: 999,
      flaggedRatings: 0
    });

    expect(result.reputationScore).toBeGreaterThanOrEqual(0);
    expect(result.reputationScore).toBeLessThanOrEqual(100);
  });

  test('updateUserReputation updates user fields and saves', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    User.findById.mockResolvedValue({
      reputationScore: 0,
      reputationLevel: 'new_contributor',
      contributionCount: 3,
      save
    });

    const user = await updateUserReputation('user-id-123', {
      avgECS: 1.0,
      totalRatings: 20,
      consensusMatches: 20,
      flaggedRatings: 0
    });

    expect(User.findById).toHaveBeenCalledWith('user-id-123');
    expect(user.reputationScore).toBe(100);
    expect(user.reputationLevel).toBe('anchor_contributor');
    expect(user.contributionCount).toBe(4);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
