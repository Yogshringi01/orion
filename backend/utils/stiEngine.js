// SOURCE:
// PRD TR-01, TR-02, TR-03, TR-06
// Algorithms sections 2, 3, and 8
// Implementation Plan Phase 4
// Task 4.1.1, 4.2.2

const Rating = require('../models/Rating');
const Location = require('../models/Location');
const UserTrust = require('../models/UserTrust');
const STIHistory = require('../models/STIHistory');
const reputationEngine = require('../services/reputationEngine');
const { emitHeatmapUpdate } = require('../socket');

const MIN_RATINGS_FOR_STI = 3;
const BASELINE_TRS = 0.5;
const DEFAULT_ECS = 0.3;
const STI_WEIGHTS = {
  lighting: 0.3,
  crowd: 0.3,
  police: 0.2,
  incident: 0.2
};

function roundToTenth(value) {
  return Math.round(value * 10) / 10;
}

function categorizeSTI(sti) {
  if (sti == null) return 'unrated';
  if (sti >= 8) return 'safe';
  if (sti >= 5) return 'moderate';
  return 'risky';
}

function getSlot(location, timeSlot) {
  if (!location || !Array.isArray(location.timeSlots)) {
    return null;
  }
  return location.timeSlots.find(slot => slot.slot === timeSlot);
}

function getConsensusSTI(location, timeSlot) {
  const slot = getSlot(location, timeSlot);
  return slot && Number.isFinite(slot.sti) ? slot.sti : null;
}

async function getTrustWeight(tokenHash) {
  const userTrust = await UserTrust.findOne({ tokenHash });
  if (!userTrust || userTrust.isFlagged) {
    return userTrust && userTrust.isFlagged ? 0 : BASELINE_TRS;
  }
  return Number.isFinite(userTrust.trs) ? userTrust.trs : BASELINE_TRS;
}

function resetSlot(slot, ratingCount) {
  slot.sti = null;
  slot.category = 'unrated';
  slot.ratingCount = ratingCount;
  slot.avgLighting = null;
  slot.avgCrowd = null;
  slot.avgPolice = null;
  slot.avgIncident = null;
  slot.lastUpdated = new Date();
}

function updateOverallSTI(location) {
  const publishedScores = location.timeSlots
    .map(slot => slot.sti)
    .filter(sti => Number.isFinite(sti));

  location.overallSTI = publishedScores.length
    ? roundToTenth(publishedScores.reduce((sum, sti) => sum + sti, 0) / publishedScores.length)
    : null;

  location.totalRatings = location.timeSlots.reduce(
    (sum, slot) => sum + (slot.ratingCount || 0),
    0
  );
}

async function updateLocationSTI(locationId, timeSlot) {
  const location = await Location.findById(locationId);
  if (!location) {
    return null;
  }

  const slot = getSlot(location, timeSlot);
  if (!slot) {
    throw new Error(`Unknown timeSlot: ${timeSlot}`);
  }

  const ratings = await Rating.find({
    locationId,
    timeSlot,
    isIncluded: true
  });

  if (ratings.length < MIN_RATINGS_FOR_STI) {
    resetSlot(slot, ratings.length);
    updateOverallSTI(location);
    await location.save();
    return location;
  }

  const weighted = {
    total: 0,
    lighting: 0,
    crowd: 0,
    police: 0,
    incident: 0
  };

  for (const rating of ratings) {
    const trs = await getTrustWeight(rating.userToken);
    if (trs <= 0) continue;

    weighted.total += trs;
    weighted.lighting += rating.lighting * trs;
    weighted.crowd += rating.crowdBehavior * trs;
    weighted.police += rating.policeVisibility * trs;
    weighted.incident += rating.incidentWeight * trs;
  }

  if (weighted.total === 0) {
    resetSlot(slot, ratings.length);
    updateOverallSTI(location);
    await location.save();
    return location;
  }

  const avgLighting = weighted.lighting / weighted.total;
  const avgCrowd = weighted.crowd / weighted.total;
  const avgPolice = weighted.police / weighted.total;
  const avgIncident = weighted.incident / weighted.total;

  const sti =
    STI_WEIGHTS.lighting * avgLighting +
    STI_WEIGHTS.crowd * avgCrowd +
    STI_WEIGHTS.police * avgPolice +
    STI_WEIGHTS.incident * (10 - avgIncident);

  slot.sti = roundToTenth(Math.max(0, Math.min(10, sti)));
  slot.category = categorizeSTI(slot.sti);
  slot.ratingCount = ratings.length;
  slot.avgLighting = roundToTenth(avgLighting);
  slot.avgCrowd = roundToTenth(avgCrowd);
  slot.avgPolice = roundToTenth(avgPolice);
  slot.avgIncident = roundToTenth(avgIncident);
  slot.lastUpdated = new Date();

  updateOverallSTI(location);
  await location.save();

  try {
    await STIHistory.create({
      locationId,
      timeSlot,
      sti: slot.sti,
      category: slot.category,
      ratingCount: slot.ratingCount
    });
  } catch (error) {
    console.error('STIHistory creation failed', {
      locationId: locationId && locationId.toString(),
      timeSlot,
      error: error.message
    });
  }

  try {
    emitHeatmapUpdate({
      locationId: location._id,
      timeSlot,
      sti: slot.sti,
      category: slot.category,
      ratingCount: slot.ratingCount,
      location: location.location
    });
  } catch (error) {
    console.error('Socket heatmap update failed', {
      locationId: locationId && locationId.toString(),
      timeSlot,
      error: error.message
    });
  }

  return location;
}

async function updateUserTRS(tokenHash, rawSTI, consensusSTI, ecs = DEFAULT_ECS, userId = null) {
  let userTrust = await UserTrust.findOne({ tokenHash });
  if (!userTrust) {
    userTrust = new UserTrust({ tokenHash });
  }

  if (userId && !userTrust.userId) {
    userTrust.userId = userId;
  }

  const nextTotalRatings = userTrust.totalRatings + 1;
  const normalizedECS = Number.isFinite(ecs) ? Math.max(0, Math.min(1, ecs)) : DEFAULT_ECS;

  if (Number.isFinite(consensusSTI)) {
    if (Math.abs(rawSTI - consensusSTI) <= 2) {
      userTrust.consensusMatches += 1;
    } else {
      userTrust.flaggedRatings += 1;
    }
  } else {
    userTrust.consensusMatches += 1;
  }

  userTrust.totalRatings = nextTotalRatings;
  userTrust.avgECS =
    ((userTrust.avgECS || DEFAULT_ECS) * (nextTotalRatings - 1) + normalizedECS) /
    nextTotalRatings;
  userTrust.ecsWeightedContributions =
    (userTrust.ecsWeightedContributions || 0) + normalizedECS;
  userTrust.lastActivity = new Date();
  userTrust.recomputeTRS();

  await userTrust.save();

  if (userTrust.userId) {
    try {
      await reputationEngine.updateUserReputation(userTrust.userId, userTrust);
    } catch (error) {
      console.error('Reputation update failed', {
        userId: userTrust.userId.toString(),
        tokenHash,
        error: error.message
      });
    }
  }

  return userTrust;
}

async function processRatingTrust(rating, userId = null) {
  const location = await Location.findById(rating.locationId);
  const consensusSTI = location ? getConsensusSTI(location, rating.timeSlot) : null;

  const userTrust = await updateUserTRS(
    rating.userToken,
    rating.rawSTI,
    consensusSTI,
    rating.ecs,
    userId
  );

  if (userTrust.isFlagged) {
    rating.isIncluded = false;
    await rating.save();
  }

  if (location && Array.isArray(location.timeSlots)) {
    await updateLocationSTI(rating.locationId, rating.timeSlot);
  }
  return userTrust;
}

function scheduleRatingTrustUpdate(rating, userId = null) {
  setImmediate(async () => {
    try {
      await processRatingTrust(rating, userId);
    } catch (error) {
      console.error('Rating trust update failed', {
        ratingId: rating._id && rating._id.toString(),
        locationId: rating.locationId && rating.locationId.toString(),
        error: error.message
      });
    }
  });
}

module.exports = {
  categorizeSTI,
  processRatingTrust,
  scheduleRatingTrustUpdate,
  updateLocationSTI,
  updateUserTRS
};
