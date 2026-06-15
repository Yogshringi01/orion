const mongoose = require('mongoose');
const User = require('../../models/User');
const { generatePseudonym } = require('../../services/pseudonymGenerator');

async function runM01() {
  if (!process.env.MONGO_URI) {
    throw new Error('[M-01] MONGO_URI is not set');
  }

  console.log('[M-01] Starting pseudonym backfill...');

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const users = await User.find({
      $or: [
        { pseudonym: { $exists: false } },
        { pseudonym: null },
        { pseudonym: '' }
      ]
    });

    console.log(`[M-01] Found ${users.length} users without pseudonyms`);

    let updatedCount = 0;

    for (let i = 0; i < users.length; i += 1) {
      const user = users[i];
      user.pseudonym = await generatePseudonym();
      await user.save();
      updatedCount += 1;

      if (updatedCount % 10 === 0) {
        console.log(`[M-01] Updated ${updatedCount} users so far`);
      }
    }

    console.log(`[M-01] Updated ${updatedCount} users`);

    const remaining = await User.countDocuments({
      $or: [
        { pseudonym: { $exists: false } },
        { pseudonym: null },
        { pseudonym: '' }
      ]
    });

    if (remaining > 0) {
      throw new Error(
        `[M-01] Verification failed: ${remaining} users still missing pseudonyms`
      );
    }

    console.log('[M-01] Verification passed. All users have pseudonyms.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

runM01().catch((error) => {
  console.error('[M-01] ERROR:', error.message);
  process.exit(1);
});
