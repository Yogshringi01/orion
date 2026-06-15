const mongoose = require('mongoose');
const Rating = require('../../models/Rating');

async function runM03() {
  if (!process.env.MONGO_URI) {
    throw new Error('[M-03] MONGO_URI is not set');
  }

  console.log('[M-03] Starting ECS backfill...');

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const result = await Rating.updateMany(
      { ecs: { $exists: false } },
      {
        $set: {
          ecs: 0.3,
          ecsBreakdown: {
            dateScore: null,
            timeScore: null,
            recallScore: null,
            narrativeScore: null
          }
        }
      }
    );

    console.log(`[M-03] Updated ${result.modifiedCount} Rating documents`);

    const remaining = await Rating.countDocuments({
      ecs: { $exists: false }
    });

    if (remaining > 0) {
      throw new Error(
        `[M-03] Verification failed: ${remaining} Rating documents still missing ecs`
      );
    }

    console.log('[M-03] Verification passed. All Rating documents have ecs field.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

runM03().catch((error) => {
  console.error('[M-03] ERROR:', error.message);
  process.exit(1);
});
