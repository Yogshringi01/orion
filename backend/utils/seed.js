// SOURCE:
// repo_map.md backend/utils/seed.js SEED-UPDATE
// backend_schema.md models and sensitive-field rules
// app_flow.md flows 2, 3, 4, 8, and 9
// algorithms.md ECS, STI, SZCI, and reputation definitions

require('dotenv').config();

const crypto = require('crypto');
const mongoose = require('mongoose');

const ContributionPoE = require('../models/ContributionPoE');
const Location = require('../models/Location');
const LocationSZCI = require('../models/LocationSZCI');
const Rating = require('../models/Rating');
const User = require('../models/User');
const UserTrust = require('../models/UserTrust');
const { computeECS } = require('../services/poeEngine');
const { processRatingTrust, updateLocationSTI } = require('./stiEngine');

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'];

const DEV_USERS = [
  {
    name: 'Development User One',
    email: 'dev.anchor@example.com',
    password: 'password123',
    pseudonym: 'AnchorTrail21',
    tokenSeed: 'dev-seed-anchor-token'
  },
  {
    name: 'Development User Two',
    email: 'dev.trusted@example.com',
    password: 'password123',
    pseudonym: 'TrustedFern42',
    tokenSeed: 'dev-seed-trusted-token'
  },
  {
    name: 'Development User Three',
    email: 'dev.new@example.com',
    password: 'password123',
    pseudonym: 'BrightRiver88',
    tokenSeed: 'dev-seed-new-token'
  }
];

const DEV_LOCATIONS = [
  {
    key: 'koramangala-market',
    name: 'Koramangala 5th Block Market',
    area: 'Koramangala',
    city: 'Bengaluru',
    type: 'market',
    coordinates: [77.6167, 12.9352],
    tags: ['well_lit', 'commercial'],
    szci: {
      components: {
        policeProximity: { score: 7, nearestMeters: 300, count: 1 },
        hospitalProximity: { score: 8, nearestMeters: 400, count: 2 },
        transportProximity: { score: 9, nearestMeters: 50, count: 3 },
        pharmacyAvailability: { score: 8.5, nearestMeters: 150, count: 4 },
        allHoursStores: { score: 6, nearestMeters: 200, count: 1 }
      }
    }
  },
  {
    key: 'indiranagar-metro',
    name: 'Indiranagar Metro Station',
    area: 'Indiranagar',
    city: 'Bengaluru',
    type: 'metro_station',
    coordinates: [77.6408, 12.9784],
    tags: ['transport', 'well_lit'],
    szci: {
      components: {
        policeProximity: { score: 6, nearestMeters: 400, count: 1 },
        hospitalProximity: { score: 7, nearestMeters: 600, count: 1 },
        transportProximity: { score: 10, nearestMeters: 0, count: 4 },
        pharmacyAvailability: { score: 7.5, nearestMeters: 250, count: 3 },
        allHoursStores: { score: 5, nearestMeters: 250, count: 1 }
      }
    }
  },
  {
    key: 'cubbon-park-gate',
    name: 'Cubbon Park Gate',
    area: 'Cubbon Park',
    city: 'Bengaluru',
    type: 'park',
    coordinates: [77.595, 12.9763],
    tags: ['park'],
    szci: {
      components: {
        policeProximity: { score: 8, nearestMeters: 200, count: 1 },
        hospitalProximity: { score: 6.5, nearestMeters: 700, count: 1 },
        transportProximity: { score: 7, nearestMeters: 150, count: 2 },
        pharmacyAvailability: { score: 5, nearestMeters: 500, count: 1 },
        allHoursStores: { score: null, nearestMeters: null, count: 0 }
      }
    }
  },
  {
    key: 'mg-road-bus-stop',
    name: 'MG Road Bus Stop',
    area: 'MG Road',
    city: 'Bengaluru',
    type: 'bus_stop',
    coordinates: [77.6068, 12.9755],
    tags: ['transport', 'commercial'],
    szci: {
      components: {
        policeProximity: { score: 7.5, nearestMeters: 250, count: 1 },
        hospitalProximity: { score: 7, nearestMeters: 600, count: 2 },
        transportProximity: { score: 9, nearestMeters: 50, count: 3 },
        pharmacyAvailability: { score: 8, nearestMeters: 200, count: 3 },
        allHoursStores: { score: 7, nearestMeters: 150, count: 2 }
      }
    }
  }
];

function assertDevelopmentOnly() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seed cannot run with NODE_ENV=production');
  }

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required for development seed');
  }
}

function tokenHash(seed) {
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function oneYearSafeDate(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date;
}

function computeSZCIAverage(components) {
  const scores = Object.values(components)
    .map(component => component.score)
    .filter(score => Number.isFinite(score));

  if (!scores.length) {
    return null;
  }

  return Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10;
}

function baseTimeSlots() {
  return TIME_SLOTS.map(slot => ({
    slot,
    sti: null,
    category: 'unrated',
    ratingCount: 0,
    avgLighting: null,
    avgCrowd: null,
    avgPolice: null,
    avgIncident: null,
    lastUpdated: null
  }));
}

async function upsertUsers() {
  const usersByPseudonym = new Map();

  for (const seedUser of DEV_USERS) {
    let user = await User.findOne({ email: seedUser.email });
    if (!user) {
      user = new User({
        name: seedUser.name,
        email: seedUser.email,
        password: seedUser.password
      });
    }

    user.name = seedUser.name;
    user.pseudonym = seedUser.pseudonym;
    user.reputationScore = 0;
    user.contributionCount = 0;
    user.reputationLevel = 'new_contributor';
    user.role = 'user';
    await user.save();

    usersByPseudonym.set(seedUser.pseudonym, user);
  }

  return usersByPseudonym;
}

async function upsertLocations() {
  const locationsByKey = new Map();
  const refreshedAt = new Date();

  for (const seedLocation of DEV_LOCATIONS) {
    const location = await Location.findOneAndUpdate(
      { name: seedLocation.name, area: seedLocation.area, city: seedLocation.city },
      {
        $set: {
          name: seedLocation.name,
          area: seedLocation.area,
          city: seedLocation.city,
          type: seedLocation.type,
          location: {
            type: 'Point',
            coordinates: seedLocation.coordinates
          },
          timeSlots: baseTimeSlots(),
          totalRatings: 0,
          overallSTI: null,
          isVerified: true,
          tags: seedLocation.tags,
          szciLastRefreshed: refreshedAt
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const szcScore = computeSZCIAverage(seedLocation.szci.components);
    await LocationSZCI.findOneAndUpdate(
      { locationId: location._id },
      {
        $set: {
          components: seedLocation.szci.components,
          szcScore,
          dataCompleteness: Object.values(seedLocation.szci.components).filter(component =>
            Number.isFinite(component.score)
          ).length,
          dataSource: 'manual',
          lastRefreshed: refreshedAt,
          refreshError: null,
          refreshAttempts: 0
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    locationsByKey.set(seedLocation.key, location);
  }

  return locationsByKey;
}

function buildRatings(locationsByKey, usersByPseudonym) {
  const anchor = usersByPseudonym.get('AnchorTrail21');
  const trusted = usersByPseudonym.get('TrustedFern42');
  const newer = usersByPseudonym.get('BrightRiver88');

  return [
    {
      location: locationsByKey.get('koramangala-market'),
      user: anchor,
      token: tokenHash('dev-seed-anchor-token'),
      timeSlot: 'evening',
      lighting: 8,
      crowdBehavior: 7,
      policeVisibility: 6,
      incidentWeight: 2,
      networkAvailability: 8,
      visitDate: oneYearSafeDate(2),
      visitTimeSlot: 'evening',
      recallAnswers: {
        crowdLevel: 'medium',
        lightingCondition: 'well_lit',
        businessesOpen: 'yes',
        activityObserved: 'normal',
        additionalDetail: 'Shops were open and the main road stayed active.'
      },
      comment: 'The market area was active in the evening with open shops and steady foot traffic.',
      tags: ['well_lit', 'crowded']
    },
    {
      location: locationsByKey.get('koramangala-market'),
      user: trusted,
      token: tokenHash('dev-seed-trusted-token'),
      timeSlot: 'evening',
      lighting: 7,
      crowdBehavior: 7,
      policeVisibility: 5,
      incidentWeight: 2,
      networkAvailability: 7,
      visitDate: oneYearSafeDate(5),
      visitTimeSlot: 'evening',
      recallAnswers: {
        crowdLevel: 'high',
        lightingCondition: 'well_lit',
        businessesOpen: 'yes',
        activityObserved: 'normal',
        additionalDetail: 'Several restaurants were open near the crossing.'
      },
      comment: 'Evening movement was steady around the restaurants and main junction.',
      tags: ['well_lit']
    },
    {
      location: locationsByKey.get('koramangala-market'),
      user: newer,
      token: tokenHash('dev-seed-new-token'),
      timeSlot: 'evening',
      lighting: 8,
      crowdBehavior: 6,
      policeVisibility: 5,
      incidentWeight: 3,
      networkAvailability: 7,
      visitDate: oneYearSafeDate(12),
      visitTimeSlot: 'evening',
      recallAnswers: {
        crowdLevel: 'medium',
        lightingCondition: 'well_lit',
        businessesOpen: 'some',
        activityObserved: 'normal',
        additionalDetail: 'Main stretch had activity but side lanes were quieter.'
      },
      comment: 'The main stretch felt active, while smaller lanes had noticeably less movement.',
      tags: ['commercial']
    },
    {
      location: locationsByKey.get('indiranagar-metro'),
      user: anchor,
      token: tokenHash('dev-seed-anchor-token'),
      timeSlot: 'morning',
      lighting: 9,
      crowdBehavior: 8,
      policeVisibility: 6,
      incidentWeight: 1,
      networkAvailability: 9,
      visitDate: oneYearSafeDate(1),
      visitTimeSlot: 'morning',
      recallAnswers: {
        crowdLevel: 'high',
        lightingCondition: 'well_lit',
        businessesOpen: 'yes',
        activityObserved: 'normal',
        additionalDetail: 'Metro entrance and nearby shops were busy.'
      },
      comment: 'Morning commute had good movement near the station entrance.',
      tags: ['transport', 'well_lit']
    },
    {
      location: locationsByKey.get('indiranagar-metro'),
      user: trusted,
      token: tokenHash('dev-seed-trusted-token'),
      timeSlot: 'morning',
      lighting: 8,
      crowdBehavior: 8,
      policeVisibility: 5,
      incidentWeight: 1,
      networkAvailability: 8,
      visitDate: oneYearSafeDate(9),
      visitTimeSlot: 'morning',
      recallAnswers: {
        crowdLevel: 'high',
        lightingCondition: 'well_lit',
        businessesOpen: 'some',
        activityObserved: 'normal',
        additionalDetail: 'Auto stand and metro entry had regular movement.'
      },
      comment: 'The metro side and auto stand were active during the morning slot.',
      tags: ['transport']
    },
    {
      location: locationsByKey.get('cubbon-park-gate'),
      user: newer,
      token: tokenHash('dev-seed-new-token'),
      timeSlot: 'night',
      lighting: 4,
      crowdBehavior: 3,
      policeVisibility: 3,
      incidentWeight: 6,
      networkAvailability: 6,
      visitDate: oneYearSafeDate(20),
      visitTimeSlot: 'night',
      recallAnswers: {
        crowdLevel: 'low',
        lightingCondition: 'dim',
        businessesOpen: 'no',
        activityObserved: 'deserted',
        additionalDetail: 'The gate area was quiet with limited activity nearby.'
      },
      comment: 'The area near the park gate was quiet at night, with limited movement nearby.',
      tags: ['deserted']
    }
  ];
}

async function clearSeedGeneratedRecords() {
  const seedTokens = DEV_USERS.map(user => tokenHash(user.tokenSeed));
  const seedRatings = await Rating.find({ userToken: { $in: seedTokens } }).select('_id');
  await ContributionPoE.deleteMany({ userToken: { $in: seedTokens } });
  await ContributionPoE.deleteMany({ ratingId: { $in: seedRatings.map(rating => rating._id) } });
  await Rating.deleteMany({ userToken: { $in: seedTokens } });
  await UserTrust.deleteMany({ tokenHash: { $in: seedTokens } });
}

async function createRatings(ratingSeeds) {
  for (const seed of ratingSeeds) {
    const { ecs, ecsBreakdown } = computeECS(seed);
    const rating = await Rating.create({
      locationId: seed.location._id,
      userToken: seed.token,
      timeSlot: seed.timeSlot,
      lighting: seed.lighting,
      crowdBehavior: seed.crowdBehavior,
      policeVisibility: seed.policeVisibility,
      incidentWeight: seed.incidentWeight,
      networkAvailability: seed.networkAvailability,
      comment: seed.comment,
      tags: seed.tags,
      visitDate: seed.visitDate,
      visitTimeSlot: seed.visitTimeSlot,
      recallAnswers: seed.recallAnswers,
      ecs,
      ecsBreakdown,
      trsAtSubmission: 0.5
    });

    await ContributionPoE.create({
      ratingId: rating._id,
      userToken: rating.userToken,
      visitDate: rating.visitDate,
      visitTimeSlot: rating.visitTimeSlot,
      dateScore: rating.ecsBreakdown.dateScore,
      timeScore: rating.ecsBreakdown.timeScore,
      recallScore: rating.ecsBreakdown.recallScore,
      narrativeScore: rating.ecsBreakdown.narrativeScore,
      ecs: rating.ecs,
      recallAnswers: rating.recallAnswers
    });

    await processRatingTrust(rating, seed.user._id);
  }
}

async function recomputeSeedLocations(locationsByKey) {
  for (const location of locationsByKey.values()) {
    for (const slot of TIME_SLOTS) {
      await updateLocationSTI(location._id, slot);
    }
  }
}

async function seedDevelopmentData() {
  assertDevelopmentOnly();
  await mongoose.connect(process.env.MONGO_URI);

  try {
    const usersByPseudonym = await upsertUsers();
    const locationsByKey = await upsertLocations();
    await clearSeedGeneratedRecords();
    await createRatings(buildRatings(locationsByKey, usersByPseudonym));
    await recomputeSeedLocations(locationsByKey);

    const counts = {
      locations: await Location.countDocuments(),
      users: await User.countDocuments(),
      ratings: await Rating.countDocuments(),
      locationSZCI: await LocationSZCI.countDocuments()
    };

    console.log('Development seed complete');
    console.log(JSON.stringify(counts, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedDevelopmentData().catch(error => {
    console.error('Development seed failed:', error.message);
    process.exit(1);
  });
}

module.exports = {
  seedDevelopmentData
};
