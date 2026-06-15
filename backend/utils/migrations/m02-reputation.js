const mongoose = require('mongoose');
const User = require('../../models/User');

async function runM02() {
  if (!process.env.MONGO_URI) {
    throw new Error('[M-02] MONGO_URI is not set');
  }

  console.log('[M-02] Starting reputation backfill...');

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const result = await User.updateMany(
      {},
      {
        $set: {
          reputationScore: 0,
          reputationLevel: 'new_contributor',
          contributionCount: 0
        }
      }
    );

    console.log(`[M-02] Updated ${result.modifiedCount} User documents`);

    const remaining = await User.countDocuments({
      $or: [
        { reputationScore: { $exists: false } },
        { reputationLevel: { $exists: false } },
        { contributionCount: { $exists: false } }
      ]
    });

    if (remaining > 0) {
      throw new Error(
        `[M-02] Verification failed: ${remaining} users still missing reputation fields`
      );
    }

    console.log('[M-02] Verification passed. All users have reputation fields.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

runM02().catch((error) => {
  console.error('[M-02] ERROR:', error.message);
  process.exit(1);
});
