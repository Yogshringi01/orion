# File: migration_strategy.md
# SheTrust — Migration Strategy
**Version:** 3.0 | **Authority:** Supporting reference. Governs all database and deployment migration operations for the v2.1.0 → v3.0 upgrade.
**Cross-references:** implementation_plan.md §Phase 8, backend_schema.md §Part 8, tasks.md Epic 11, trd.md §6

> **AGENT INSTRUCTION:** This document defines the authoritative execution order, safety rules, and rollback procedures for every migration in v3.0. Never run migrations out of order. Never run a migration without first verifying its preconditions. Every migration is idempotent — running it twice must produce the same result as running it once.

---

## 1. Migration Overview

### 1.1 Why Migrations Are Required

SheTrust v3.0 introduces three new systems (SZCI, PoE, Pseudonymous Identity) that require backward-compatible schema extensions to existing MongoDB collections and two entirely new collections. All existing data must be backfilled to satisfy the new schema contracts before v3.0 code is deployed to production.

### 1.2 Scope of Changes

| Collection | Change Type | Risk Level |
|-----------|-------------|-----------|
| `users` | Add 4 new fields + backfill pseudonyms | Medium |
| `ratings` | Add 5 new field groups + backfill ECS | Low |
| `usertrusts` | Add 3 new fields + backfill avgECS | Low |
| `locationszci` | Create new collection from scratch | Low |
| `contributionpoes` | Create new collection (no backfill — audit only) | None |

### 1.3 Total Migration Scripts

| ID | Script | Collection | Operation |
|----|--------|-----------|-----------|
| M-03 | m03-ecs-backfill.js | ratings | Backfill `ecs = 0.3`, `ecsBreakdown` |
| M-04 | m04-usertrust-backfill.js | usertrusts | Backfill `avgECS = 0.3`, `ecsWeightedContributions = 0` |
| M-01 | m01-pseudonyms.js | users | Generate + assign unique pseudonyms |
| M-02 | m02-reputation.js | users | Backfill `reputationScore = 0`, `reputationLevel`, `contributionCount` |
| M-05 | m05-szci-stubs.js | locationszci | Create stub documents + trigger async SZCI fetches |

### 1.4 Mandatory Execution Order

```
M-03 → M-04 → M-01 → M-02 → M-05
```

**Rationale for this order:**
- M-03 must run before M-04 because UserTrust `avgECS` backfill must match the Rating `ecs` baseline (0.3)
- M-01 must run before M-02 because reputation computation references the same User documents that receive pseudonyms
- M-05 must run last because it triggers async SZCI fetches, which require the backend services (Phase 5) to already be deployed

---

## 2. Pre-Migration Checklist

Before running ANY migration script:

- [ ] **Backend v3.0 code is deployed** — all new model schemas (LocationSZCI, ContributionPoE, updated User/Rating/UserTrust) must be live on the target server
- [ ] **MongoDB Atlas connection string confirmed** — use the production URI in `MONGO_URI` env var
- [ ] **Database backup taken** — mandatory snapshot before M-01 and M-05 (irreversible operations)
- [ ] **Test database dry-run complete** — each script must have run successfully against a copy of production data
- [ ] **Backend rate-limited or in maintenance mode** — no new ratings should arrive during M-01/M-02 to prevent race conditions on User documents
- [ ] **Overpass API reachable** — test with `curl https://overpass-api.de/api/interpreter` before M-05
- [ ] **Node.js version confirmed** — migrations use async/await; must run on Node 18+

---

## 3. Migration Script Specifications

### M-03: ECS Backfill for Ratings

**File:** `backend/utils/migrations/m03-ecs-backfill.js`  
**Target collection:** `ratings`  
**Operation:** Add `ecs` and `ecsBreakdown` fields to all existing Rating documents that lack them  
**Risk:** Low — additive field, default value, no business logic change

**Preconditions:**
- Rating model in v3.0 schema must be deployed (ecs field defined with default 0.3)
- No active rating submissions during this migration (brief window, not critical)

**Script logic:**
```javascript
const mongoose = require('mongoose');
const Rating = require('../../models/Rating');

async function runM03() {
  await mongoose.connect(process.env.MONGO_URI);
  
  console.log('[M-03] Starting ECS backfill...');
  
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
  
  // Verify
  const remaining = await Rating.countDocuments({ ecs: { $exists: false } });
  if (remaining > 0) {
    throw new Error(`[M-03] FAILED: ${remaining} Rating documents still missing ecs field`);
  }
  
  console.log('[M-03] Verification passed. All Rating documents have ecs field.');
  await mongoose.disconnect();
}

runM03().catch(err => {
  console.error('[M-03] ERROR:', err.message);
  process.exit(1);
});
```

**Idempotency:** The `{ ecs: { $exists: false } }` filter ensures re-running only updates remaining unset documents. Safe to run multiple times.

**Rollback:**
```javascript
// If needed (rare):
await Rating.updateMany({}, { $unset: { ecs: 1, ecsBreakdown: 1 } });
```
Rollback removes fields from all ratings — only use if M-03 produced incorrect values AND v3.0 backend is being reverted.

**Estimated duration:** < 30 seconds for up to 10,000 Rating documents (bulk updateMany).

**Validation query:**
```javascript
// Must return 0 after successful M-03
await Rating.countDocuments({ ecs: { $exists: false } })
```

---

### M-04: UserTrust ECS Fields Backfill

**File:** `backend/utils/migrations/m04-usertrust-backfill.js`  
**Target collection:** `usertrusts`  
**Operation:** Add `avgECS`, `ecsWeightedContributions`, and ensure `userId` field exists  
**Risk:** Low — additive fields, default values

**Preconditions:**
- M-03 complete (UserTrust avgECS baseline should match Rating ecs baseline)
- UserTrust model in v3.0 schema must be deployed

**Script logic:**
```javascript
const mongoose = require('mongoose');
const UserTrust = require('../../models/UserTrust');

async function runM04() {
  await mongoose.connect(process.env.MONGO_URI);
  
  console.log('[M-04] Starting UserTrust ECS backfill...');
  
  const result = await UserTrust.updateMany(
    { avgECS: { $exists: false } },
    {
      $set: {
        avgECS: 0.3,
        ecsWeightedContributions: 0,
        userId: null  // null for all existing records; linked on login post-v3.0
      }
    }
  );
  
  console.log(`[M-04] Updated ${result.modifiedCount} UserTrust documents`);
  
  // Verify
  const remaining = await UserTrust.countDocuments({ avgECS: { $exists: false } });
  if (remaining > 0) {
    throw new Error(`[M-04] FAILED: ${remaining} UserTrust documents still missing avgECS`);
  }
  
  console.log('[M-04] Verification passed. All UserTrust documents have avgECS field.');
  await mongoose.disconnect();
}

runM04().catch(err => {
  console.error('[M-04] ERROR:', err.message);
  process.exit(1);
});
```

**Idempotency:** Filter `{ avgECS: { $exists: false } }` ensures safety on re-run.

**Rollback:**
```javascript
await UserTrust.updateMany({}, { $unset: { avgECS: 1, ecsWeightedContributions: 1 } });
```

**Note on `userId`:** Existing UserTrust records are keyed by `tokenHash` only. The `userId` field will be populated at runtime when a registered user submits their first rating after v3.0 deployment. Migration sets it to `null` as a safe default.

**Estimated duration:** < 15 seconds for up to 5,000 UserTrust documents.

**Validation query:**
```javascript
await UserTrust.countDocuments({ avgECS: { $exists: false } }) // Must return 0
```

---

### M-01: Pseudonym Generation for Existing Users

**File:** `backend/utils/migrations/m01-pseudonyms.js`  
**Target collection:** `users`  
**Operation:** Generate and assign a unique pseudonym to every existing User document that lacks one  
**Risk:** Medium — requires DB write per user, uses pseudonymGenerator with collision checking

**Preconditions:**
- M-03 and M-04 complete
- `pseudonymGenerator.js` service deployed and importable
- `pseudonymWordLists.js` deployed
- User model `pseudonym` field and unique sparse index created
- **Recommended: maintenance mode or low-traffic window** — pseudonym generation makes one `User.exists()` call per candidate, creating read load

**Script logic:**
```javascript
const mongoose = require('mongoose');
const User = require('../../models/User');
const { generatePseudonym } = require('../../services/pseudonymGenerator');

async function runM01() {
  await mongoose.connect(process.env.MONGO_URI);
  
  console.log('[M-01] Starting pseudonym backfill...');
  
  // Find all users without a pseudonym
  const users = await User.find({ pseudonym: { $in: [null, undefined, ''] } });
  console.log(`[M-01] Found ${users.length} users without pseudonyms`);
  
  let success = 0;
  let failed = 0;
  
  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    try {
      const pseudonym = await generatePseudonym();
      user.pseudonym = pseudonym;
      await user.save();
      success++;
      
      // Progress logging every 10 users
      if ((i + 1) % 10 === 0) {
        console.log(`[M-01] Progress: ${i + 1}/${users.length} users processed`);
      }
    } catch (err) {
      failed++;
      console.error(`[M-01] Failed for user ${user._id}: ${err.message}`);
    }
  }
  
  console.log(`[M-01] Complete: ${success} succeeded, ${failed} failed`);
  
  // Verify
  const remaining = await User.countDocuments({ 
    $or: [{ pseudonym: null }, { pseudonym: { $exists: false } }, { pseudonym: '' }]
  });
  
  if (remaining > 0) {
    throw new Error(`[M-01] FAILED: ${remaining} users still without pseudonyms`);
  }
  
  // Verify uniqueness
  const duplicates = await User.aggregate([
    { $group: { _id: '$pseudonym', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }
  ]);
  
  if (duplicates.length > 0) {
    throw new Error(`[M-01] FAILED: Duplicate pseudonyms found: ${JSON.stringify(duplicates)}`);
  }
  
  console.log('[M-01] Verification passed. All users have unique pseudonyms.');
  await mongoose.disconnect();
}

runM01().catch(err => {
  console.error('[M-01] FATAL:', err.message);
  process.exit(1);
});
```

**Idempotency:** The `{ pseudonym: { $in: [null, undefined, ''] } }` filter means re-running only processes users who still lack pseudonyms. A partially completed run can be safely resumed.

**Rollback:**
```javascript
// Remove pseudonyms from all users:
await User.updateMany({}, { $unset: { pseudonym: 1 } });
// WARNING: This breaks Phase 2 (auth pseudonym) — only do this if ALSO reverting v3.0 backend
```

**Race condition mitigation:** If a new user signs up during M-01, the signup handler calls `generatePseudonym()` which checks `User.exists()`. The unique sparse index on `pseudonym` prevents collisions at the database level even if a race occurs.

**Estimated duration:** ~1–5 minutes for 1,000 users (1 DB read + 1 DB write per user, plus collision retry reads).

**Validation queries:**
```javascript
// Both must return 0
await User.countDocuments({ pseudonym: null })
await User.countDocuments({ pseudonym: { $exists: false } })
```

---

### M-02: Reputation Fields Backfill

**File:** `backend/utils/migrations/m02-reputation.js`  
**Target collection:** `users`  
**Operation:** Set `reputationScore = 0`, `reputationLevel = 'new_contributor'`, backfill `contributionCount`  
**Risk:** Low — reputation will self-correct as new ratings arrive post-deployment

**Preconditions:**
- M-01 complete (pseudonyms must be set first as we process same User documents)
- User model `reputationScore`, `reputationLevel`, `contributionCount` fields deployed

**Script logic:**
```javascript
const mongoose = require('mongoose');
const User = require('../../models/User');
const Rating = require('../../models/Rating');

async function runM02() {
  await mongoose.connect(process.env.MONGO_URI);
  
  console.log('[M-02] Starting reputation backfill...');
  
  // Step 1: Set baseline reputation on all users
  const baselineResult = await User.updateMany(
    { reputationScore: { $exists: false } },
    {
      $set: {
        reputationScore: 0,
        reputationLevel: 'new_contributor',
        contributionCount: 0
      }
    }
  );
  console.log(`[M-02] Baseline reputation set for ${baselineResult.modifiedCount} users`);
  
  // Step 2: Backfill contributionCount from Rating collection
  // Group ratings by userToken hash, then try to match to users via anonTokenHash
  // NOTE: This is a best-effort match. Perfect attribution requires userId linkage
  // which happens at runtime. contributionCount will grow naturally from v3.0 onward.
  const users = await User.find({ anonTokenHash: { $exists: true, $ne: null } });
  console.log(`[M-02] Attempting contributionCount backfill for ${users.length} linked users`);
  
  let matched = 0;
  for (const user of users) {
    const count = await Rating.countDocuments({ userToken: user.anonTokenHash });
    if (count > 0) {
      await User.findByIdAndUpdate(user._id, { $set: { contributionCount: count } });
      matched++;
    }
  }
  console.log(`[M-02] contributionCount backfilled for ${matched} users via anonTokenHash match`);
  
  // Verify
  const remaining = await User.countDocuments({ reputationScore: { $exists: false } });
  if (remaining > 0) {
    throw new Error(`[M-02] FAILED: ${remaining} users missing reputationScore`);
  }
  
  console.log('[M-02] Verification passed.');
  await mongoose.disconnect();
}

runM02().catch(err => {
  console.error('[M-02] FATAL:', err.message);
  process.exit(1);
});
```

**Idempotency:** The `{ reputationScore: { $exists: false } }` filter in Step 1 makes it safe to re-run. Step 2 is a `findByIdAndUpdate` with `$set` — re-running overwrites with the same value.

**Rollback:**
```javascript
await User.updateMany({}, { $unset: { reputationScore: 1, reputationLevel: 1, contributionCount: 1 } });
```

**Note on contributionCount accuracy:** Existing users' `contributionCount` will be a best-effort count based on `anonTokenHash` matching. Users who contributed anonymously before linking an account may show a lower count than their actual contributions. This corrects itself as `updateUserReputation()` increments the count on each new submission post-v3.0.

**Estimated duration:** < 2 minutes for 1,000 users.

---

### M-05: LocationSZCI Stub Creation

**File:** `backend/utils/migrations/m05-szci-stubs.js`  
**Target collection:** `locationszci`  
**Operation:** Create a stub LocationSZCI document for every existing Location that lacks one, then schedule async SZCI fetches  
**Risk:** Low for stub creation; SZCI fetch failures are non-fatal and self-retrying

**Preconditions:**
- M-03, M-04, M-01, M-02 all complete
- `LocationSZCI` model deployed
- `sziEngine.js` service deployed and importable
- Backend is running (sziEngine.scheduleRefresh requires an active Express process for setImmediate to work correctly in scheduled context — for migration, use direct `refreshSZCI` calls with rate limiting instead)
- Overpass API reachable (test first)
- `SZCI_DATA_SOURCE` env var set

**Script logic:**
```javascript
const mongoose = require('mongoose');
const Location = require('../../models/Location');
const LocationSZCI = require('../../models/LocationSZCI');
const { refreshSZCI } = require('../../services/sziEngine');

const BATCH_SIZE = 10;
const BATCH_DELAY_MS = 5000; // 5 seconds between batches (Overpass rate limiting)

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runM05() {
  await mongoose.connect(process.env.MONGO_URI);
  
  console.log('[M-05] Starting LocationSZCI stub creation...');
  
  const locations = await Location.find({});
  console.log(`[M-05] Found ${locations.length} locations to process`);
  
  let stubsCreated = 0;
  let stubsExisting = 0;
  let fetchesTriggered = 0;
  let fetchesFailed = 0;
  
  // Process in batches
  for (let i = 0; i < locations.length; i += BATCH_SIZE) {
    const batch = locations.slice(i, i + BATCH_SIZE);
    console.log(`[M-05] Processing batch ${Math.floor(i/BATCH_SIZE) + 1} / ${Math.ceil(locations.length/BATCH_SIZE)}`);
    
    for (const location of batch) {
      // Check if stub already exists
      const existing = await LocationSZCI.findOne({ locationId: location._id });
      
      if (!existing) {
        // Create stub
        await LocationSZCI.create({
          locationId: location._id,
          szcScore: null,
          dataCompleteness: 0,
          dataSource: 'unavailable',
          lastRefreshed: null,
          refreshAttempts: 0
        });
        stubsCreated++;
      } else {
        stubsExisting++;
      }
      
      // Trigger SZCI fetch for this location
      try {
        await refreshSZCI(location._id);
        fetchesTriggered++;
      } catch (err) {
        fetchesFailed++;
        console.warn(`[M-05] SZCI fetch failed for location ${location._id}: ${err.message} — will retry on next scheduled refresh`);
        // Non-fatal: LocationSZCI stub exists; refreshError + refreshAttempts updated by sziEngine
      }
    }
    
    // Rate-limit delay between batches (except after last batch)
    if (i + BATCH_SIZE < locations.length) {
      console.log(`[M-05] Waiting ${BATCH_DELAY_MS/1000}s before next batch...`);
      await sleep(BATCH_DELAY_MS);
    }
  }
  
  console.log(`[M-05] Stubs created: ${stubsCreated}`);
  console.log(`[M-05] Stubs already existing: ${stubsExisting}`);
  console.log(`[M-05] SZCI fetches triggered: ${fetchesTriggered}`);
  console.log(`[M-05] SZCI fetch failures (non-fatal): ${fetchesFailed}`);
  
  // Verify stub count
  const locationCount = await Location.countDocuments();
  const szciCount = await LocationSZCI.countDocuments();
  
  if (szciCount < locationCount) {
    throw new Error(`[M-05] FAILED: ${locationCount} locations but only ${szciCount} LocationSZCI documents`);
  }
  
  console.log(`[M-05] Verification passed: ${szciCount} LocationSZCI stubs for ${locationCount} locations`);
  console.log('[M-05] Note: SZCI score data will populate asynchronously over the next few minutes.');
  await mongoose.disconnect();
}

runM05().catch(err => {
  console.error('[M-05] FATAL:', err.message);
  process.exit(1);
});
```

**Idempotency:** The `findOne` check before `create` prevents duplicate stubs. SZCI fetch is re-triggered on every run — this is intentional, as fetches may have failed on a prior run.

**Rollback:**
```javascript
// Drop the entire SZCI collection (safe — no dependent data in other collections):
await LocationSZCI.deleteMany({});
// Remove szciLastRefreshed timestamps from Location documents:
await Location.updateMany({}, { $unset: { szciLastRefreshed: 1 } });
```

**Estimated duration:** Variable. Stub creation is fast (< 1 min). SZCI fetches take ~5–10 seconds each × 10 per batch × 5s inter-batch delay. For 35 Bengaluru locations: approximately 4–6 minutes total.

**Validation queries:**
```javascript
// Must return true
const locationCount = await Location.countDocuments();
const szciCount = await LocationSZCI.countDocuments();
console.log(szciCount === locationCount); // true
```

---

## 4. Execution Runbook

### 4.1 Standard Deployment Migration

This is the sequence for a clean v3.0 deployment to production.

```bash
# Step 1: Backup MongoDB Atlas (mandatory)
# In MongoDB Atlas console: Cluster → ... → Take Snapshot
# Or via mongodump:
mongodump --uri="$MONGO_URI" --out="backup_v2_$(date +%Y%m%d_%H%M%S)"

# Step 2: Deploy v3.0 backend (models must be live before migrations)
# [Deploy to Railway / Render / Fly.io — specific to your CI/CD]
# Verify: GET /api/health returns { version: "3.0.0" }

# Step 3: Set required env vars on server
SZCI_DATA_SOURCE=overpass
SZCI_REFRESH_HOURS=48
SZCI_COMMUNITY_THRESHOLD=10

# Step 4: Run migrations in order
cd backend

node utils/migrations/m03-ecs-backfill.js
# Wait for: "[M-03] Verification passed."

node utils/migrations/m04-usertrust-backfill.js
# Wait for: "[M-04] Verification passed."

node utils/migrations/m01-pseudonyms.js
# Wait for: "[M-01] Verification passed."
# This is the slowest step — monitor output

node utils/migrations/m02-reputation.js
# Wait for: "[M-02] Verification passed."

node utils/migrations/m05-szci-stubs.js
# Wait for: "[M-05] Verification passed."
# SZCI fetches continue async after script exits

# Step 5: Verify SZCI data populating
# Wait 2–3 minutes, then check:
# GET /api/szci/:someLocationId  → should return szcScore (not null) for at least some locations

# Step 6: Deploy frontend v3.0
# [Deploy to Vercel]

# Step 7: Smoke test
# POST /api/auth/signup → verify pseudonym in response
# POST /api/ratings (no PoE) → verify 201 + ecs: 0.3
# GET /api/profile/:pseudonym → verify 200
# GET /api/locations/:id → verify szci object in response
```

### 4.2 Partial Failure Recovery

**M-03 fails midway:**
```bash
# Safe to re-run: filter skips already-updated documents
node utils/migrations/m03-ecs-backfill.js
```

**M-01 fails midway (pseudonym generation error):**
```bash
# Safe to re-run: filter only processes users still missing pseudonym
node utils/migrations/m01-pseudonyms.js
# If repeated failures: check pseudonymWordLists.js is deployed correctly
# Check User model unique index on pseudonym exists
```

**M-05 SZCI fetch failures (non-fatal):**
```bash
# These are expected for locations where Overpass returns no data
# On next scheduled refresh (48h), sziEngine.runScheduledRefresh() will retry
# To force immediate retry for all:
node -e "
const { runScheduledRefresh } = require('./services/sziEngine');
runScheduledRefresh().then(() => console.log('done')).catch(console.error);
"
```

---

## 5. Rollback Procedures

### 5.1 Full Rollback (Revert to v2.1.0)

Only use if v3.0 deployment has caused critical data corruption.

```bash
# Step 1: Restore MongoDB from pre-migration snapshot
# In MongoDB Atlas: Cluster → Backup → Restore

# Step 2: Redeploy v2.1.0 backend
# [Revert to prior deployment in Railway/Render/Fly.io]

# Step 3: Redeploy v2.1.0 frontend
# [Revert to prior deployment in Vercel]

# No schema migration script needed — Atlas restore handles data
```

**When to use full rollback:**
- M-01 generated non-unique pseudonyms that passed to production (schema index should prevent this)
- ECS formula bug affecting all existing TRS scores
- LocationSZCI data causing incorrect composite scores to display

### 5.2 Partial Rollbacks (Field-Level)

These are surgical rollbacks that do NOT require a database restore.

**Rollback ECS backfill (M-03) only:**
```javascript
// Run in mongo shell or Node script:
await Rating.updateMany({}, { $unset: { ecs: 1, ecsBreakdown: 1 } });
// Then revert ratings.js to v2.1.0 behavior
```

**Rollback UserTrust ECS fields (M-04) only:**
```javascript
await UserTrust.updateMany({}, { $unset: { avgECS: 1, ecsWeightedContributions: 1 } });
```

**Rollback pseudonyms (M-01) only:**
```javascript
await User.updateMany({}, { $unset: { pseudonym: 1 } });
// WARNING: Breaks pseudonym-dependent features. Only do if reverting auth.js too.
```

**Rollback SZCI collection (M-05) only:**
```javascript
await LocationSZCI.deleteMany({});
await Location.updateMany({}, { $unset: { szciLastRefreshed: 1 } });
// SZCI routes will return 404 — ensure frontend handles szci: null gracefully
```

### 5.3 Rollback Decision Matrix

| Symptom | Severity | Action |
|---------|----------|--------|
| POST /api/auth/signup returns no pseudonym | High | Rollback auth.js; re-run M-01 |
| POST /api/ratings returns ecs=null | High | Check poeEngine.js deployment; verify Rating model |
| GET /api/locations/:id crashes | Critical | Rollback locations.js; drop LocationSZCI if needed |
| SZCI shows wrong scores | Medium | Drop LocationSZCI; re-run M-05 |
| TRS values changed unexpectedly | High | Check UserTrust.recomputeTRS(); may need full rollback |
| Duplicate pseudonyms in DB | Critical | Drop pseudonym index temporarily; audit; restore unique index |

---

## 6. Data Integrity Checks

Run these queries after completing all migrations to confirm data integrity.

```javascript
// Connect to MongoDB and run:

// 1. No Rating without ecs field
const ratingsWithoutEcs = await Rating.countDocuments({ ecs: { $exists: false } });
console.assert(ratingsWithoutEcs === 0, 'FAIL: Ratings missing ecs field');

// 2. All ecs values in valid range
const invalidEcs = await Rating.countDocuments({ $or: [{ ecs: { $lt: 0 } }, { ecs: { $gt: 1 } }] });
console.assert(invalidEcs === 0, 'FAIL: ecs values out of range');

// 3. No UserTrust without avgECS
const trustWithoutAvgEcs = await UserTrust.countDocuments({ avgECS: { $exists: false } });
console.assert(trustWithoutAvgEcs === 0, 'FAIL: UserTrust missing avgECS');

// 4. No User without pseudonym
const usersWithoutPseudonym = await User.countDocuments({
  $or: [{ pseudonym: null }, { pseudonym: { $exists: false } }, { pseudonym: '' }]
});
console.assert(usersWithoutPseudonym === 0, 'FAIL: Users missing pseudonym');

// 5. All pseudonyms unique
const pseudonymDuplicates = await User.aggregate([
  { $group: { _id: '$pseudonym', count: { $sum: 1 } } },
  { $match: { count: { $gt: 1 } } }
]);
console.assert(pseudonymDuplicates.length === 0, 'FAIL: Duplicate pseudonyms found');

// 6. All pseudonyms match format constraint
const invalidPseudonyms = await User.find({ pseudonym: { $not: /^[A-Za-z0-9]+$/ } });
console.assert(invalidPseudonyms.length === 0, 'FAIL: Pseudonyms with invalid format');

// 7. No User without reputationLevel
const usersWithoutRepLevel = await User.countDocuments({ reputationLevel: { $exists: false } });
console.assert(usersWithoutRepLevel === 0, 'FAIL: Users missing reputationLevel');

// 8. LocationSZCI count matches Location count
const locationCount = await Location.countDocuments();
const szciCount = await LocationSZCI.countDocuments();
console.assert(szciCount >= locationCount, `FAIL: ${locationCount} locations but only ${szciCount} SZCI stubs`);

// 9. No orphaned LocationSZCI records
const orphanSZCI = await LocationSZCI.countDocuments({
  locationId: { $nin: await Location.distinct('_id') }
});
console.assert(orphanSZCI === 0, 'FAIL: Orphaned LocationSZCI records found');

console.log('All integrity checks passed!');
```

---

## 7. Schema Evolution Policy

### 7.1 For Future Migrations

All future migrations in SheTrust must follow these rules:

1. **Additive by default** — new fields must have defaults so existing documents remain valid without immediate backfill
2. **Always idempotent** — every script must be safe to run multiple times
3. **Always logged** — each script logs document counts before and after
4. **Always verified** — each script ends with a verification query and throws on failure
5. **Always reversible** — each script must document its rollback procedure
6. **Never modify STIHistory** — this collection is frozen; any new time-series requirements get a separate collection

### 7.2 Migration Naming Convention

```
m{NN}-{short-description}.js

Examples:
m06-location-tags-index.js
m07-notification-prefs-schema.js
m08-szci-google-source.js
```

### 7.3 Migration Execution Context

Migrations must be run as standalone Node.js scripts (not inside Express request handlers) using the pattern:

```javascript
mongoose.connect(MONGO_URI)
  .then(() => runMigration())
  .then(() => mongoose.disconnect())
  .catch(err => { console.error(err); process.exit(1); });
```

Migrations must NOT be run automatically on server startup unless they are explicitly zero-risk (e.g., adding an index to an existing field). Data backfills must always be triggered manually by an operator.

---

## 8. Environment Configuration for Migrations

Migrations read from the same `.env` file as the backend server. The following env vars must be set:

```bash
# Required for all migrations:
MONGO_URI=mongodb+srv://...   # Production MongoDB Atlas connection string

# Required for M-05:
SZCI_DATA_SOURCE=overpass     # or 'google'
GOOGLE_PLACES_API_KEY=        # Only if SZCI_DATA_SOURCE=google
SZCI_COMMUNITY_THRESHOLD=10

# Optional overrides for testing:
# MONGO_URI=mongodb://localhost:27017/shetrust_test  # Run against test DB first
```

**Running against test database (recommended before production):**
```bash
MONGO_URI=mongodb://localhost:27017/shetrust_test node utils/migrations/m03-ecs-backfill.js
```

---

## 9. Cross-References

- **Implementation sequence:** `implementation_plan.md §Phase 8`
- **Schema definitions:** `backend_schema.md §Part 8` (Migration Checklist)
- **Task breakdown:** `tasks.md Epic 11` (Tasks 11.1.1 through 11.1.5)
- **Testing:** `testing_strategy.md §6` (Migration Tests MIG-01 through MIG-06)
- **Validation gates:** `agent_rules.md §7` (Testing Gate — Phase 8)
- **Rollback authority:** `decisions.md ADR-006` (Backward Compatibility)
