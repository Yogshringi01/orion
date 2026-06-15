// SOURCE:
// PRD FR-SZCI-01 through FR-SZCI-09
// Algorithms sections 6 and 7
// App Flow 6 and 9
// Implementation Plan Phase 5

const Location = require('../models/Location');
const LocationSZCI = require('../models/LocationSZCI');
const { fetchSZCIData } = require('./sziDataFetcher');

const SZCI_REFRESH_HOURS = parseInt(process.env.SZCI_REFRESH_HOURS, 10) || 48;
const SZCI_COMMUNITY_THRESHOLD =
  parseInt(process.env.SZCI_COMMUNITY_THRESHOLD, 10) || 10;
const SZCI_DATA_SOURCE = process.env.SZCI_DATA_SOURCE || 'overpass';
const REFRESH_BATCH_SIZE = 10;
const REFRESH_BATCH_DELAY_MS = 5000;

function roundToTenth(value) {
  return Math.round(value * 10) / 10;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function distanceToScore(nearestMeters, scaleFactor) {
  if (!Number.isFinite(nearestMeters)) {
    return null;
  }
  return roundToTenth(Math.max(0, 10 - nearestMeters / scaleFactor));
}

function component(score, source = {}) {
  return {
    score,
    nearestMeters: Number.isFinite(source.nearestMeters) ? source.nearestMeters : null,
    count: source.count || 0
  };
}

function computeSZCIScore(rawData = {}) {
  const policeScore = distanceToScore(rawData.policeStations?.nearestMeters, 100);
  const hospitalScore = distanceToScore(rawData.hospitals?.nearestMeters, 200);
  const transportScore = distanceToScore(rawData.transport?.nearestMeters, 50);
  const pharmacyScore = distanceToScore(rawData.pharmacies?.nearestMeters, 100);
  const storesScore = distanceToScore(rawData.stores?.nearestMeters, 50);
  const scores = [policeScore, hospitalScore, transportScore, pharmacyScore, storesScore]
    .filter(score => score !== null);

  return {
    szcScore: scores.length
      ? roundToTenth(scores.reduce((sum, score) => sum + score, 0) / scores.length)
      : null,
    dataCompleteness: scores.length,
    components: {
      policeProximity: component(policeScore, rawData.policeStations),
      hospitalProximity: component(hospitalScore, rawData.hospitals),
      transportProximity: component(transportScore, rawData.transport),
      pharmacyAvailability: component(pharmacyScore, rawData.pharmacies),
      allHoursStores: component(storesScore, rawData.stores)
    }
  };
}

function deriveSZCILabel(szcScore) {
  if (szcScore === null || szcScore === undefined) return 'Infrastructure data unavailable';
  if (szcScore >= 8) return 'High infrastructure support';
  if (szcScore >= 5) return 'Moderate infrastructure support';
  if (szcScore >= 3) return 'Limited infrastructure support';
  return 'Minimal infrastructure support';
}

function describeSZCI(szcScore) {
  if (szcScore === null || szcScore === undefined) {
    return 'Infrastructure data is not available for this location yet.';
  }
  return 'This reflects nearby emergency services, transit access, pharmacies, and all-hours facilities.';
}

function categorizeCommunityScore(score) {
  if (score == null) return 'unrated';
  if (score >= 8) return 'safe';
  if (score >= 5) return 'moderate';
  return 'risky';
}

async function refreshSZCI(locationId) {
  try {
    const location = await Location.findById(locationId);
    if (!location) {
      throw new Error('Location not found');
    }

    const [lng, lat] = location.location.coordinates;
    const rawData = await fetchSZCIData(lat, lng);
    const computed = computeSZCIScore(rawData);
    const dataSource = computed.dataCompleteness > 0 ? SZCI_DATA_SOURCE : 'unavailable';
    const refreshedAt = new Date();

    const szci = await LocationSZCI.findOneAndUpdate(
      { locationId: location._id },
      {
        $set: {
          components: computed.components,
          szcScore: computed.szcScore,
          dataCompleteness: computed.dataCompleteness,
          dataSource,
          lastRefreshed: refreshedAt,
          refreshError: null
        },
        $setOnInsert: { refreshAttempts: 0 }
      },
      { upsert: true, new: true }
    );

    location.szciLastRefreshed = refreshedAt;
    await location.save();
    return szci;
  } catch (error) {
    await LocationSZCI.findOneAndUpdate(
      { locationId },
      {
        $set: {
          refreshError: error.message,
          dataSource: 'unavailable'
        },
        $inc: { refreshAttempts: 1 },
        $setOnInsert: { locationId }
      },
      { upsert: true, new: true }
    );
    console.error('SZCI refresh failed', {
      locationId: locationId && locationId.toString(),
      error: error.message
    });
    throw error;
  }
}

function scheduleRefresh(locationId) {
  setImmediate(async () => {
    try {
      await refreshSZCI(locationId);
    } catch (error) {
      console.error('Scheduled SZCI refresh failed', {
        locationId: locationId && locationId.toString(),
        error: error.message
      });
    }
  });
}

async function runScheduledRefresh() {
  const staleBefore = new Date(Date.now() - SZCI_REFRESH_HOURS * 60 * 60 * 1000);
  const staleRecords = await LocationSZCI.find({
    $or: [{ lastRefreshed: null }, { lastRefreshed: { $lt: staleBefore } }]
  }).limit(100);

  for (let i = 0; i < staleRecords.length; i += REFRESH_BATCH_SIZE) {
    const batch = staleRecords.slice(i, i + REFRESH_BATCH_SIZE);
    await Promise.all(batch.map(record => refreshSZCI(record.locationId).catch(() => null)));

    if (i + REFRESH_BATCH_SIZE < staleRecords.length) {
      await sleep(REFRESH_BATCH_DELAY_MS);
    }
  }

  return { processed: staleRecords.length };
}

function buildCompositeMessage(dataSource, communityCount) {
  if (dataSource === 'szci_only') {
    return 'Infrastructure readiness data only - be the first to rate this location';
  }
  if (dataSource === 'community_only') {
    return `Based on ${communityCount} community ratings`;
  }
  if (dataSource === 'blended') {
    return `Based on ${communityCount} community ratings + infrastructure data`;
  }
  return 'No data yet for this location';
}

async function computeCompositeScore(locationId, timeSlot) {
  const location = await Location.findById(locationId);
  if (!location) {
    throw new Error('Location not found');
  }

  const slot = location.timeSlots.find(item => item.slot === timeSlot);
  if (!slot) {
    throw new Error(`Unknown timeSlot: ${timeSlot}`);
  }

  const szci = await LocationSZCI.findOne({ locationId });
  const communitySTI = Number.isFinite(slot.sti) ? slot.sti : null;
  const communityCount = slot.ratingCount || 0;
  const szcScore = szci && Number.isFinite(szci.szcScore) ? szci.szcScore : null;
  const szcWeight = Math.max(0, 1 - communityCount / SZCI_COMMUNITY_THRESHOLD);
  let compositeScore = null;
  let compositeCategory = 'unrated';
  let dataSource = 'none';

  if (communitySTI === null && szcScore !== null) {
    compositeScore = szcScore;
    compositeCategory = null;
    dataSource = 'szci_only';
  } else if (communitySTI !== null && szcScore === null) {
    compositeScore = communitySTI;
    compositeCategory = slot.category;
    dataSource = 'community_only';
  } else if (communitySTI !== null && szcScore !== null) {
    if (szcWeight === 0) {
      compositeScore = communitySTI;
      compositeCategory = slot.category;
      dataSource = 'community_only';
    } else {
      compositeScore = roundToTenth(szcWeight * szcScore + (1 - szcWeight) * communitySTI);
      compositeCategory = categorizeCommunityScore(compositeScore);
      dataSource = 'blended';
    }
  }

  return {
    slot: timeSlot,
    communitySTI,
    communityCount,
    szcScore,
    szcWeight: roundToTenth(szcWeight),
    compositeScore,
    compositeCategory,
    dataSource,
    message: buildCompositeMessage(dataSource, communityCount)
  };
}

module.exports = {
  computeCompositeScore,
  computeSZCIScore,
  deriveSZCILabel,
  describeSZCI,
  distanceToScore,
  refreshSZCI,
  runScheduledRefresh,
  scheduleRefresh
};
