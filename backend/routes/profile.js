// SOURCE:
// PRD FR-ID-03, FR-ID-04, FR-REP-06, PR-06
// Backend Schema 4.5
// API Contracts section 5
// Implementation Plan Phase 6.1

const express = require('express');
const User = require('../models/User');

const router = express.Router();

const REPUTATION_LEVEL_LABELS = {
  new_contributor: 'New Contributor',
  emerging_contributor: 'Emerging Contributor',
  trusted_contributor: 'Trusted Contributor',
  established_contributor: 'Established Contributor',
  anchor_contributor: 'Anchor Contributor'
};

function reputationLevelToLabel(level) {
  return REPUTATION_LEVEL_LABELS[level] || REPUTATION_LEVEL_LABELS.new_contributor;
}

function serializePublicProfile(user) {
  const publicProfile = user.toPublicProfile();

  return {
    pseudonym: publicProfile.pseudonym,
    reputationLevel: publicProfile.reputationLevel,
    reputationLevelLabel: reputationLevelToLabel(publicProfile.reputationLevel),
    contributionCount: publicProfile.contributionCount,
    memberSince: user.createdAt.toISOString().slice(0, 7)
  };
}

router.get('/:pseudonym', async (req, res) => {
  try {
    const user = await User.findOne({ pseudonym: req.params.pseudonym });

    if (!user) {
      return res.status(404).json({
        success: false,
        data: null,
        error: 'Contributor not found'
      });
    }

    return res.json({
      success: true,
      data: serializePublicProfile(user),
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: null,
      error: 'Internal server error'
    });
  }
});

module.exports = router;
