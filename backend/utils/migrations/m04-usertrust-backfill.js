const mongoose = require('mongoose');
const UserTrust = require('../../models/UserTrust');

async function runM04() {
  if (!process.env.MONGO_URI) {
    throw new Error('[M-04] MONGO_URI is not set');
  }

  console.log('[M-04] Starting UserTrust ECS backfill...');

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const result = await UserTrust.updateMany(
      { avgECS: { $exists: false } },
      {
        $set: {
          avgECS: 0.3,
          ecsWeightedContributions: 0
        }
      }
    );

    console.log(`[M-04] Updated ${result.modifiedCount} UserTrust documents`);

    const remaining = await UserTrust.countDocuments({
      avgECS: { $exists: false }
    });

    if (remaining > 0) {
      throw new Error(
        `[M-04] Verification failed: ${remaining} UserTrust documents still missing avgECS`
      );
    }

    console.log('[M-04] Verification passed. All UserTrust documents have avgECS field.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

runM04().catch((error) => {
  console.error('[M-04] ERROR:', error.message);
  process.exit(1);
});
