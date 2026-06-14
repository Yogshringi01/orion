// SOURCE:
// PRD FR-REP-01, FR-REP-02, FR-REP-04, FR-REP-05
// TRD 4.2
// Implementation Plan Phase 4
// Task 4.2.1

const User = require('../models/User');

function deriveReputationLevel(score) {
  if (score >= 81) return 'anchor_contributor';
  if (score >= 61) return 'established_contributor';
  if (score >= 41) return 'trusted_contributor';
  if (score >= 21) return 'emerging_contributor';
  return 'new_contributor';
}

function computeReputation(userTrust) {
  const totalRatings = userTrust.totalRatings || 0;
  if (totalRatings === 0) {
    return {
      reputationScore: 0,
      reputationLevel: 'new_contributor'
    };
  }

  const avgECS = userTrust.avgECS || 0;
  const consensusMatches = userTrust.consensusMatches || 0;
  const flaggedRatings = userTrust.flaggedRatings || 0;

  const ecsContribution = avgECS * 25;
  const consensusRate = (consensusMatches / totalRatings) * 40;
  const volumeContribution = Math.min(totalRatings, 20);
  const lowFlagRate = (1 - flaggedRatings / Math.max(totalRatings, 1)) * 15;
  const reputationScore = Math.round(
    Math.min(100, ecsContribution + consensusRate + volumeContribution + lowFlagRate)
  );

  return {
    reputationScore,
    reputationLevel: deriveReputationLevel(reputationScore)
  };
}

async function updateUserReputation(userId, userTrust) {
  const user = await User.findById(userId);
  if (!user) {
    console.warn(`Cannot update reputation; user not found: ${userId}`);
    return null;
  }

  const { reputationScore, reputationLevel } = computeReputation(userTrust);
  user.reputationScore = reputationScore;
  user.reputationLevel = reputationLevel;
  user.contributionCount += 1;
  await user.save();
  return user;
}

module.exports = {
  computeReputation,
  deriveReputationLevel,
  updateUserReputation
};
