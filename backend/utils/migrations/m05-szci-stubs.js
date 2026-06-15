const mongoose = require('mongoose');
const Location = require('../../models/Location');
const LocationSZCI = require('../../models/LocationSZCI');
const sziEngine = require('../../services/sziEngine');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runM05() {
  if (!process.env.MONGO_URI) {
    throw new Error('[M-05] MONGO_URI is not set');
  }

  console.log('[M-05] Starting LocationSZCI stub creation...');

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const locations = await Location.find({}, { _id: 1 }).lean();
    console.log(`[M-05] Found ${locations.length} locations`);

    let createdCount = 0;

    for (let i = 0; i < locations.length; i += 10) {
      const batch = locations.slice(i, i + 10);

      for (const location of batch) {
        const existing = await LocationSZCI.findOne({ locationId: location._id });

        if (!existing) {
          await LocationSZCI.create({
            locationId: location._id,
            szcScore: null,
            dataCompleteness: 0
          });
          createdCount += 1;
        }

        sziEngine.scheduleRefresh(location._id);
      }

      console.log(
        `[M-05] Processed ${Math.min(i + batch.length, locations.length)} of ${locations.length} locations`
      );

      if (i + 10 < locations.length) {
        await sleep(1000);
      }
    }

    console.log(`[M-05] Created ${createdCount} LocationSZCI stubs`);

    const locationCount = await Location.countDocuments();
    const szciCount = await LocationSZCI.countDocuments();

    if (locationCount !== szciCount) {
      throw new Error(
        `[M-05] Verification failed: Location count (${locationCount}) does not match LocationSZCI count (${szciCount})`
      );
    }

    console.log('[M-05] Verification passed. Location and LocationSZCI counts match.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

runM05().catch((error) => {
  console.error('[M-05] ERROR:', error.message);
  process.exit(1);
});
