# File: tasks.md
# SheTrust — Master Execution Backlog
**Version:** 3.0 | **Authority:** Sixth-tier. Execution queue for coding agents.
**Cross-references:** implementation_plan.md (phase context), prd.md (requirements), backend_schema.md (data contracts)

> **AGENT INSTRUCTION:** Tasks are ordered for sequential execution within each Epic. Tasks marked `[PARALLEL]` can be run concurrently. Every task has an explicit Definition of Done. Do not mark a task complete unless ALL DoD items are met.

---

## Epic 1: Backend Schema Foundation

**Goal:** All model files updated; new models created. No business logic — schema only.
**Phase:** 1
**Estimated complexity:** Low

---

### Feature 1.1: User Model Updates

#### Story 1.1.1: Add Pseudonymous Identity Fields to User Schema
**File:** `backend/models/User.js`

**Task 1.1.1.1: Add `pseudonym` field**
- Description: Add pseudonym field with all constraints
- Input: Current User.js
- Output: User.js with pseudonym field
- Subtasks:
  - [ ] Add field definition: `pseudonym: { type: String, unique: true, sparse: true, trim: true, maxlength: 20, match: /^[A-Za-z0-9]+$/ }`
  - [ ] Add index: `UserSchema.index({ pseudonym: 1 }, { unique: true, sparse: true })`
- Dependencies: None
- DoD: `new User({ pseudonym: 'SafeFox21' }).validateSync()` passes; `new User({ pseudonym: 'Safe Fox 21' }).validateSync()` throws (space in name violates regex)

**Task 1.1.1.2: Add `reputationScore` field**
- Subtasks:
  - [ ] Add: `reputationScore: { type: Number, default: 0, min: 0, max: 100 }`
- DoD: `new User({}).reputationScore === 0`

**Task 1.1.1.3: Add `contributionCount` field**
- Subtasks:
  - [ ] Add: `contributionCount: { type: Number, default: 0, min: 0 }`
- DoD: `new User({}).contributionCount === 0`

**Task 1.1.1.4: Add `reputationLevel` field**
- Subtasks:
  - [ ] Add field with enum: `['new_contributor','emerging_contributor','trusted_contributor','established_contributor','anchor_contributor']`
  - [ ] Default: `'new_contributor'`
- DoD: `new User({}).reputationLevel === 'new_contributor'`; `new User({ reputationLevel: 'invalid' }).validateSync()` throws

#### Story 1.1.2: Update User Model Methods

**Task 1.1.2.1: Update `toSafeObject()` to strip PII**
- Description: Add email and name deletion to existing toSafeObject method
- Input: Current toSafeObject that strips password/anonTokenHash/pushSubscription
- Output: toSafeObject that also strips email and name
- Subtasks:
  - [ ] Add `delete obj.email` inside toSafeObject
  - [ ] Add `delete obj.name` inside toSafeObject
- Dependencies: None
- DoD: `user.toSafeObject()` object has no `email` key, no `name` key; still has `_id`, `pseudonym`, `role`

**Task 1.1.2.2: Add `toPublicProfile()` method**
- Description: New method returning only public-safe fields
- Subtasks:
  - [ ] Add method returning `{ pseudonym, reputationLevel, contributionCount }`
  - [ ] Method does NOT include: email, name, password, reputationScore (raw number), createdAt
- DoD: `user.toPublicProfile()` contains exactly `pseudonym`, `reputationLevel`, `contributionCount` and nothing else

---

### Feature 1.2: Rating Model Updates

#### Story 1.2.1: Add PoE Fields to Rating Schema
**File:** `backend/models/Rating.js`

**Task 1.2.1.1: Add `visitDate` field**
- Subtasks:
  - [ ] Add: `visitDate: { type: Date, default: null }`
- DoD: `new Rating({}).visitDate === null`; `new Rating({ visitDate: new Date() }).visitDate` is a Date

**Task 1.2.1.2: Add `visitTimeSlot` field**
- Subtasks:
  - [ ] Add: `visitTimeSlot: { type: String, enum: ['morning','afternoon','evening','night',null], default: null }`
- DoD: `new Rating({ visitTimeSlot: 'invalid' }).validateSync()` throws

**Task 1.2.1.3: Add `recallAnswers` sub-document**
- Subtasks:
  - [ ] Add nested object: `crowdLevel`, `lightingCondition`, `businessesOpen`, `activityObserved` (all String enum + null), `additionalDetail` (String, maxlength 200)
  - [ ] All sub-fields default to null or ''
- DoD: `new Rating({ recallAnswers: { crowdLevel: 'invalid' } }).validateSync()` throws; valid enum passes

**Task 1.2.1.4: Add `ecs` field**
- Subtasks:
  - [ ] Add: `ecs: { type: Number, default: 0.3, min: 0.0, max: 1.0 }`
- DoD: `new Rating({}).ecs === 0.3`; `new Rating({ ecs: 1.5 }).validateSync()` throws

**Task 1.2.1.5: Add `ecsBreakdown` sub-document**
- Subtasks:
  - [ ] Add: `ecsBreakdown: { dateScore: Number|null, timeScore: Number|null, recallScore: Number|null, narrativeScore: Number|null }`
- DoD: All breakdown fields default to null

---

### Feature 1.3: UserTrust Model Updates

#### Story 1.3.1: Add ECS Tracking Fields
**File:** `backend/models/UserTrust.js`

**Task 1.3.1.1: Add `avgECS` field**
- Subtasks:
  - [ ] Add: `avgECS: { type: Number, default: 0.3, min: 0.0, max: 1.0 }`
- DoD: `new UserTrust({}).avgECS === 0.3`

**Task 1.3.1.2: Add `ecsWeightedContributions` field**
- Subtasks:
  - [ ] Add: `ecsWeightedContributions: { type: Number, default: 0 }`
- DoD: `new UserTrust({}).ecsWeightedContributions === 0`

**Task 1.3.1.3: Add `userId` field**
- Subtasks:
  - [ ] Add: `userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true, sparse: true }`
- DoD: Field accepts valid ObjectId; null by default; sparse index created

**Task 1.3.1.4: Update `recomputeTRS()` method**
- Description: Add ECS bonus to TRS formula
- Input: Current recomputeTRS that uses only consensusRatio
- Output: recomputeTRS that adds ECS bonus
- Subtasks:
  - [ ] Add early return if `totalRatings < 3`: `this.trs = 0.5; return;`
  - [ ] Compute `consensusRatio = this.consensusMatches / this.totalRatings`
  - [ ] Compute `ecsBonus = this.avgECS > 0.6 ? (this.avgECS - 0.6) * 0.25 : 0`
  - [ ] Set `this.trs = Math.max(0.1, Math.min(0.98, consensusRatio + ecsBonus))`
  - [ ] Set `this.isFlagged = this.trs < 0.3 && this.totalRatings >= 5`
- DoD: `userTrust.recomputeTRS()` with avgECS=1.0, totalRatings=10, consensusMatches=8 → trs ≥ 0.9; with avgECS=0.3, all consensusMatches → trs = 0.98 (not > 0.98)

---

### Feature 1.4: New Model — LocationSZCI

**Task 1.4.1: Create `backend/models/LocationSZCI.js`**
- Description: Full new model for SZCI data
- Input: Schema spec from backend_schema.md §3.1
- Output: Mongoose model file
- Subtasks:
  - [ ] Define schema with `locationId` (unique, indexed), `components` (5 sub-objects), `szcScore`, `dataCompleteness`, `dataSource`, `lastRefreshed`, `refreshError`, `refreshAttempts`
  - [ ] Add `{ timestamps: true }` option
  - [ ] Add indexes: `{ locationId: 1 }` unique, `{ lastRefreshed: 1 }`
  - [ ] Export as `module.exports = mongoose.model('LocationSZCI', LocationSZCISchema)`
- Dependencies: None
- DoD: `require('./models/LocationSZCI')` succeeds; `new LocationSZCI({ locationId: someId }).szcScore === null`

---

### Feature 1.5: New Model — ContributionPoE

**Task 1.5.1: Create `backend/models/ContributionPoE.js`**
- Description: Full new model for PoE audit records
- Input: Schema spec from backend_schema.md §3.2
- Output: Mongoose model file
- Subtasks:
  - [ ] Define schema with `ratingId` (unique, indexed), `userToken`, `visitDate`, `visitTimeSlot`, all ECS component scores, final `ecs`, `recallAnswers`
  - [ ] Add `{ timestamps: false }` (use `createdAt: { type: Date, default: Date.now }`)
  - [ ] Add index: `{ ratingId: 1 }` unique
  - [ ] Export model
- Dependencies: None
- DoD: `require('./models/ContributionPoE')` succeeds; `ratingId` is required (validateSync throws without it)

---

## Epic 2: Pseudonym Generation System

**Goal:** Auto-generate unique pseudonymous usernames for all new registrations.
**Phase:** 2

---

### Feature 2.1: Word Lists

**Task 2.1.1: Create `backend/utils/pseudonymWordLists.js`**
- Description: Two arrays of safe, positive, neutral words for pseudonym construction
- Subtasks:
  - [ ] Create `ADJECTIVES` array with ≥ 50 entries (e.g. Safe, Amber, Bright, Clear, Dawn, Ember, Fern, Gold, Haze, Iris, Jade, Keen, Lark, Mist, Noble, Opal, Pearl, Quiet, Rose, Silver, Teal, Vivid, Warm, Zenith, Coral, Dusty, Echo, Feather, Grove, Harbor, Indigo, Juniper, Kelp, Lunar, Mossy, Nimbus, Ocean, Pine, Quartz, Reed, Sandy, Terra, Umber, Vale, Willow, Xenia, Yarrow, Zeal, Birch, Cedar...)
  - [ ] Create `NOUNS` array with ≥ 50 entries (e.g. Fox, Trail, Path, Creek, Hawk, Dove, Fern, Brook, Maple, Cedar, Wren, Lark, Swift, Glade, Ridge, Bloom, River, Stone, Cloud, Star, Lake, Cove, Cliff, Reed, Meadow, Glen, Bay, Peak, Vale, Dell, Knoll, Moor, Beck, Fen, Lea, Tor, Weald, Holm, Crest, Drift, Eddy, Flint, Grove, Heath, Isle, Kite, Lynx, Newt, Osprey, Puma...)
  - [ ] Export both: `module.exports = { ADJECTIVES, NOUNS }`
- DoD: `ADJECTIVES.length >= 50`; `NOUNS.length >= 50`; all entries are alphanumeric strings with no spaces

---

### Feature 2.2: Generator Service

**Task 2.2.1: Create `backend/services/pseudonymGenerator.js`**
- Description: Async function that generates a unique pseudonym
- Input: None (reads from DB)
- Output: Unique string pseudonym
- Subtasks:
  - [ ] Import ADJECTIVES, NOUNS from pseudonymWordLists
  - [ ] Import User model
  - [ ] Implement `generatePseudonym(maxAttempts = 5)`:
    - Pick random adj, noun, 2-digit number (10–99)
    - Build candidate: `${adj}${noun}${num}` (check ≤ 20 chars; if > 20, truncate noun)
    - `await User.exists({ pseudonym: candidate })`
    - If exists and attempts < maxAttempts: recurse/retry with new randoms
    - If maxAttempts exhausted: append extra random digit (10-99), truncate to 20 chars
    - Log warning if attempts > 3
    - Return final string
  - [ ] Export: `module.exports = { generatePseudonym }`
- Dependencies: Task 2.1.1, User model (Phase 1)
- DoD: Calling `generatePseudonym()` 1000 times (with mocked non-colliding DB) produces 1000 strings all matching `/^[A-Za-z0-9]{4,20}$/`; collision handling tested with mock returning exists=true for first 5 attempts

---

### Feature 2.3: Auth Route Updates

**Task 2.3.1: Update POST /api/auth/signup to generate pseudonym**
- File: `backend/routes/auth.js`
- Description: Wire pseudonym generation into signup handler
- Subtasks:
  - [ ] Import `generatePseudonym` from services/pseudonymGenerator
  - [ ] Before `user.save()`: `user.pseudonym = await generatePseudonym()`
  - [ ] If anonToken in request: `user.anonTokenHash = hashToken(anonToken)` (hashToken already exists in auth middleware)
  - [ ] After save: build response using `user.toSafeObject()` — verify no email/name in response
  - [ ] Response must include: `_id`, `pseudonym`, `role`, `reputationLevel`, `reputationScore`, `contributionCount`, `createdAt`
- Dependencies: Tasks 2.2.1, 1.1.2.1
- DoD: POST /api/auth/signup returns `pseudonym` field; response body parsed as JSON contains no `email` key, no `name` key

**Task 2.3.2: Update POST /api/auth/login response**
- File: `backend/routes/auth.js`
- Subtasks:
  - [ ] Use `user.toSafeObject()` for login response
  - [ ] Ensure `pseudonym`, `reputationScore`, `reputationLevel` included
- DoD: Login response includes pseudonym, excludes email and name

**Task 2.3.3: Update GET /api/auth/me response**
- File: `backend/routes/auth.js`
- Subtasks:
  - [ ] Use `user.toSafeObject()` or explicit field selection
  - [ ] Include: `pseudonym`, `reputationScore`, `reputationLevel`, `contributionCount`, `notifPrefs`
  - [ ] Exclude: `email`, `name`, `password`, `anonTokenHash`
- DoD: Authenticated GET /api/auth/me returns pseudonym; no email or name in response

---

## Epic 3: Proof of Experience Engine

**Goal:** Compute ECS for every rating submission. Validate PoE inputs. Store ContributionPoE records.
**Phase:** 3

---

### Feature 3.1: ECS Computation Engine

**Task 3.1.1: Create `backend/services/poeEngine.js`**
- Description: Core ECS computation logic
- Subtasks:

  - [ ] **Implement `computeDateScore(visitDate)`**:
    ```
    if (!visitDate) return 0
    daysAgo = (Date.now() - visitDate) / 86400000
    return daysAgo <= 7   ? 1.0
         : daysAgo <= 30  ? 0.8
         : daysAgo <= 90  ? 0.6
         : daysAgo <= 180 ? 0.4
         : daysAgo <= 365 ? 0.2
         : 0
    ```

  - [ ] **Implement `computeTimeScore(visitTimeSlot, ratingTimeSlot)`**:
    ```
    if (!visitTimeSlot) return 0
    if (visitTimeSlot === ratingTimeSlot) return 1.0
    const ADJACENT = { morning: ['afternoon'], afternoon: ['morning','evening'], evening: ['afternoon','night'], night: ['evening'] }
    if (ADJACENT[ratingTimeSlot].includes(visitTimeSlot)) return 0.5
    return 0.25
    ```

  - [ ] **Implement `computeRecallScore(recallAnswers)`**:
    ```
    if (!recallAnswers) return 0
    const FIELDS = ['crowdLevel','lightingCondition','businessesOpen','activityObserved']
    const answered = FIELDS.filter(f => recallAnswers[f] != null).length
    const base = answered / 4
    const bonus = (recallAnswers.additionalDetail?.trim().length >= 20) ? 0.15 : 0
    return Math.min(1.0, base + bonus)
    ```

  - [ ] **Implement `computeNarrativeScore(comment)`**:
    ```
    if (!comment) return 0
    const len = comment.trim().length
    return len >= 100 ? 0.3
         : len >= 50  ? 0.2
         : len >= 20  ? 0.1
         : 0
    ```

  - [ ] **Implement `computeECS(data)` → `{ ecs, ecsBreakdown }`**:
    ```
    const dateScore     = computeDateScore(data.visitDate)
    const timeScore     = computeTimeScore(data.visitTimeSlot, data.timeSlot)
    const recallScore   = computeRecallScore(data.recallAnswers)
    const narrativeScore= computeNarrativeScore(data.comment)
    const raw = 0.35*dateScore + 0.25*timeScore + 0.30*recallScore + 0.10*narrativeScore
    const ecs = Math.max(0.0, Math.min(1.0, raw))
    return { ecs, ecsBreakdown: { dateScore, timeScore, recallScore, narrativeScore } }
    ```
    Note: If ALL scores are 0 (no PoE data), return `{ ecs: 0.3, ... }` (baseline)

  - [ ] **Implement `validatePoEDates(visitDate)` → `{ valid, error }`**:
    ```
    if visitDate > Date.now() → { valid: false, error: 'Visit date cannot be in the future' }
    if visitDate < Date.now() - (365 * 86400000) → { valid: false, error: 'Visit date must be within the last year' }
    else → { valid: true }
    ```

  - [ ] Export all functions

- Dependencies: None
- DoD:
  - `computeECS({})` → ecs = 0.3 (baseline)
  - `computeECS({ visitDate: new Date(), visitTimeSlot: 'evening', timeSlot: 'evening', recallAnswers: { crowdLevel: 'medium', lightingCondition: 'well_lit', businessesOpen: 'yes', activityObserved: 'normal', additionalDetail: 'Saw police near entrance' }, comment: 'Long comment over 100 chars that describes the full experience in detail with observations' })` → ecs ≥ 0.8
  - ecs always in [0.0, 1.0]
  - `validatePoEDates(new Date(Date.now() + 1000))` → invalid

---

### Feature 3.2: Rating Endpoint PoE Integration

**Task 3.2.1: Update POST /api/ratings to accept PoE fields**
- File: `backend/routes/ratings.js`
- Subtasks:
  - [ ] Add to request body destructuring: `visitDate`, `visitTimeSlot`, `recallAnswers`
  - [ ] If `visitDate` provided: parse as Date, call `validatePoEDates(parsedDate)`, return 400 on invalid
  - [ ] If `visitTimeSlot` provided: validate against enum, return 400 if invalid

**Task 3.2.2: Wire ECS computation into rating save**
- File: `backend/routes/ratings.js`
- Subtasks:
  - [ ] Import `computeECS` from services/poeEngine
  - [ ] Before `Rating.save()`: call `const { ecs, ecsBreakdown } = computeECS({ visitDate, visitTimeSlot, timeSlot, recallAnswers, comment })`
  - [ ] Set `rating.ecs = ecs`, `rating.ecsBreakdown = ecsBreakdown`
  - [ ] Set `rating.visitDate = visitDate || null`, `rating.visitTimeSlot = visitTimeSlot || null`, `rating.recallAnswers = recallAnswers || {}`

**Task 3.2.3: Create ContributionPoE after rating save**
- File: `backend/routes/ratings.js`
- Subtasks:
  - [ ] After `rating.save()`: create ContributionPoE document (see implementation_plan.md Phase 3)
  - [ ] Wrap in try/catch — failure must NOT affect rating response
  - [ ] Log error if ContributionPoE creation fails

**Task 3.2.4: Include ECS in 201 response**
- Subtasks:
  - [ ] Add `ecs: rating.ecs` to response data object
- DoD: Response JSON contains `"ecs": <number between 0 and 1>`

---

## Epic 4: Trust Engine Integration

**Goal:** ECS feeds into TRS update pathway. Reputation computed for registered users.
**Phase:** 4

---

### Feature 4.1: STI Engine ECS Integration

**Task 4.1.1: Update `updateUserTRS` in `backend/utils/stiEngine.js`**
- Description: Pass and use ECS in trust update
- Subtasks:
  - [ ] Modify function signature: `updateUserTRS(tokenHash, rawSTI, consensusSTI, ecs)`
  - [ ] After updating consensusMatches/flaggedRatings: compute new avgECS: `userTrust.avgECS = ((userTrust.avgECS * (userTrust.totalRatings - 1)) + ecs) / userTrust.totalRatings`
  - [ ] Update `userTrust.ecsWeightedContributions += ecs`
  - [ ] Call updated `userTrust.recomputeTRS()` (picks up ECS bonus automatically)
  - [ ] Save userTrust
  - [ ] Find call site in stiEngine that invokes updateUserTRS — pass `rating.ecs` as 4th argument
- Dependencies: Task 1.3.1.4 (updated recomputeTRS), Epic 3 (ecs on Rating)
- DoD: After a rating with ecs=0.9 is submitted, userTrust.avgECS moves toward 0.9; TRS reflects ECS bonus if avgECS > 0.6

---

### Feature 4.2: Reputation Engine

**Task 4.2.1: Create `backend/services/reputationEngine.js`**
- Subtasks:

  - [ ] **Implement `deriveReputationLevel(score)` → String**:
    ```
    score >= 81 → 'anchor_contributor'
    score >= 61 → 'established_contributor'
    score >= 41 → 'trusted_contributor'
    score >= 21 → 'emerging_contributor'
    else        → 'new_contributor'
    ```

  - [ ] **Implement `computeReputation(userTrust)` → `{ reputationScore, reputationLevel }`**:
    ```
    if totalRatings === 0 return { reputationScore: 0, reputationLevel: 'new_contributor' }
    const ecsContrib   = userTrust.avgECS * 25
    const consensusRt  = (userTrust.consensusMatches / userTrust.totalRatings) * 40
    const volumeContrib= Math.min(userTrust.totalRatings, 20) * 1
    const lowFlagRate  = (1 - userTrust.flaggedRatings / Math.max(userTrust.totalRatings, 1)) * 15
    const score        = Math.round(Math.min(100, ecsContrib + consensusRt + volumeContrib + lowFlagRate))
    return { reputationScore: score, reputationLevel: deriveReputationLevel(score) }
    ```

  - [ ] **Implement `updateUserReputation(userId, userTrust)` → async**:
    - Fetch User by `userId`
    - If not found: log warning, return
    - Call `computeReputation(userTrust)`
    - Update `user.reputationScore`, `user.reputationLevel`
    - Increment `user.contributionCount++`
    - Call `user.save()`
    - Return updated user

  - [ ] Export all functions

- DoD: `computeReputation({ avgECS: 1.0, totalRatings: 20, consensusMatches: 20, flaggedRatings: 0 })` → `{ reputationScore: 100, reputationLevel: 'anchor_contributor' }`

**Task 4.2.2: Wire reputation update into stiEngine**
- File: `backend/utils/stiEngine.js`
- Subtasks:
  - [ ] Import reputationEngine
  - [ ] After `userTrust.save()` in updateUserTRS: check `if (userTrust.userId)`
  - [ ] If userId set: `await reputationEngine.updateUserReputation(userTrust.userId, userTrust)`
  - [ ] Wrap in try/catch — failure must NOT affect TRS update
- DoD: Submitting a rating as registered user → user's reputationScore increases; anon user → no error thrown

---

## Epic 5: SZCI Engine

**Goal:** Compute and cache infrastructure proximity scores. Refresh on schedule.
**Phase:** 5

---

### Feature 5.1: SZCI Data Fetcher

**Task 5.1.1: Create `backend/services/sziDataFetcher.js`**
- Subtasks:

  - [ ] **Implement Haversine distance function `haversineMeters(lat1, lng1, lat2, lng2)` → Number**

  - [ ] **Implement `parseOverpassResponse(data, lat, lng)` → `{ policeStations, hospitals, transport, pharmacies, stores }`**:
    - Each result: `{ count, nearestMeters }` or `{ count: 0, nearestMeters: null }`
    - Filter nodes by tag to categorize

  - [ ] **Implement `fetchOSMData(lat, lng)` → async**:
    - Build Overpass QL query (see implementation_plan.md Phase 5.1)
    - POST to `https://overpass-api.de/api/interpreter` with 10s timeout
    - On timeout: retry once
    - On second failure: throw error
    - Parse with `parseOverpassResponse`
    - Return structured result

  - [ ] **Implement `fetchSZCIData(lat, lng)` → async**:
    - Check `process.env.SZCI_DATA_SOURCE`
    - If `'overpass'`: call `fetchOSMData`
    - If `'google'`: call `fetchGooglePlacesData` (stub if not implementing Google)
    - Default: `'overpass'`

  - [ ] Export: `{ fetchSZCIData }`

- DoD: `fetchOSMData(12.9716, 77.5946)` (Bengaluru center) returns object with at least `policeStations` key; handles network timeout without crashing

---

### Feature 5.2: SZCI Computation Engine

**Task 5.2.1: Create `backend/services/sziEngine.js`**
- Subtasks:

  - [ ] **Implement `distanceToScore(nearestMeters, maxRadius)` → Number**:
    ```
    if (nearestMeters === null) return null
    return Math.max(0, 10 - (nearestMeters / (maxRadius / 10)))
    ```

  - [ ] **Implement `computeSZCIScore(rawData)` → `{ szcScore, components, dataCompleteness }`**:
    ```
    police    = distanceToScore(rawData.policeStations.nearestMeters, 1000)
    hospital  = distanceToScore(rawData.hospitals.nearestMeters, 2000)
    transport = distanceToScore(rawData.transport.nearestMeters, 500)
    pharmacy  = distanceToScore(rawData.pharmacies.nearestMeters, 1000)
    stores    = distanceToScore(rawData.stores.nearestMeters, 500)
    nonNull   = [police, hospital, transport, pharmacy, stores].filter(s => s !== null)
    szcScore  = nonNull.length ? nonNull.reduce((a,b) => a+b, 0) / nonNull.length : null
    ```

  - [ ] **Implement `refreshSZCI(locationId)` → async**:
    - Fetch Location by locationId (get coordinates)
    - Call `fetchSZCIData(lat, lng)`
    - Compute scores
    - Upsert LocationSZCI: `LocationSZCI.findOneAndUpdate({ locationId }, data, { upsert: true, new: true })`
    - Update `Location.szciLastRefreshed = new Date()`
    - On error: update LocationSZCI.refreshError, increment refreshAttempts
    - Log error

  - [ ] **Implement `scheduleRefresh(locationId)` → void**:
    ```
    setImmediate(async () => { try { await refreshSZCI(locationId) } catch(e) { log } })
    ```

  - [ ] **Implement `runScheduledRefresh()` → async**:
    - Query: `LocationSZCI.find({ $or: [{ lastRefreshed: null }, { lastRefreshed: { $lt: staleThreshold } }] }).limit(100)`
    - Process in batches of 10 with 5s delays
    - Log progress

  - [ ] **Implement `computeCompositeScore(locationId, timeSlot)` → async**:
    - See app_flow.md Flow 9 for full algorithm
    - Fetch location slot data, fetch SZCI
    - Compute weights: `szcWeight = max(0, 1 - communityCount/THRESHOLD)`
    - Return `{ compositeScore, category, communitySTI, communityCount, szcScore, szcWeight, dataSource, message }`

  - [ ] Export all functions

- DoD: `computeSZCIScore({ policeStations: { nearestMeters: 500, count: 1 }, hospitals: { nearestMeters: null, count: 0 }, transport: { nearestMeters: 100, count: 2 }, pharmacies: { nearestMeters: 200, count: 1 }, stores: { nearestMeters: null, count: 0 } })` → szcScore = (5 + 8 + 8) / 3 = 7; dataCompleteness = 3

---

### Feature 5.3: SZCI API Routes

**Task 5.3.1: Create `backend/routes/szci.js`**
- Subtasks:
  - [ ] `GET /api/szci/:locationId`:
    - Fetch LocationSZCI by locationId
    - If not found: 404
    - Compute label from szcScore (8-10→"High", 5-7→"Moderate", 3-4→"Limited", 0-2→"Minimal", null→"Unavailable")
    - Return full SZCI data + label + description
  - [ ] `POST /api/szci/:locationId/refresh` (admin only):
    - Require admin role middleware
    - Call `await refreshSZCI(locationId)`
    - Return updated SZCI data
  - [ ] Export router
- DoD: GET /api/szci/:validId → 200 with szcScore; GET /api/szci/:invalidId → 404

**Task 5.3.2: Add composite endpoint to locations.js**
- File: `backend/routes/locations.js`
- Subtasks:
  - [ ] Add: `GET /api/locations/:id/composite`
  - [ ] Import `computeCompositeScore` from sziEngine
  - [ ] For each slot: call computeCompositeScore
  - [ ] Return array of slot scores with full metadata
- DoD: GET /api/locations/:id/composite → returns array of 4 slots; each slot has `dataSource` field

**Task 5.3.3: Add SZCI to GET /api/locations/:id response**
- File: `backend/routes/locations.js`
- Subtasks:
  - [ ] After fetching location: `const szci = await LocationSZCI.findOne({ locationId: req.params.id })`
  - [ ] Append `szci` to response data (null if not found — don't 404)
- DoD: GET /api/locations/:validId → response.data.szci is an object (or null if no SZCI yet)

**Task 5.3.4: Trigger SZCI on new location creation**
- File: `backend/routes/locations.js`
- Subtasks:
  - [ ] After `await location.save()`: `sziEngine.scheduleRefresh(location._id)`
  - [ ] Import sziEngine
- DoD: POST /api/locations → 201 returned immediately; LocationSZCI document created within 30 seconds (async)

**Task 5.3.5: Mount SZCI routes in server.js**
- File: `backend/server.js`
- Subtasks:
  - [ ] Add: `app.use('/api/szci', require('./routes/szci'))`
  - [ ] Add startup call: `sziEngine.runScheduledRefresh()` (after DB connect)
- DoD: GET /api/szci/someId responds; startup logs show SZCI refresh process initiated

---

## Epic 6: Profile API

**Goal:** Public contributor profile endpoint. No PII.
**Phase:** 6

---

**Task 6.1.1: Create `backend/routes/profile.js`**
- Subtasks:
  - [ ] `GET /api/profile/:username`:
    - No auth required
    - `const user = await User.findOne({ pseudonym: req.params.username })`
    - If not found: 404 with `{ success: false, error: "Contributor not found" }`
    - Build response using `reputationLevelToLabel` mapping:
      ```
      new_contributor         → 'New Contributor'
      emerging_contributor    → 'Emerging Contributor'
      trusted_contributor     → 'Trusted Contributor'
      established_contributor → 'Established Contributor'
      anchor_contributor      → 'Anchor Contributor'
      ```
    - `memberSince = user.createdAt.toISOString().slice(0, 7)` (e.g. "2024-01")
    - Return: `{ pseudonym, reputationLevel, reputationLevelLabel, contributionCount, memberSince }`
    - MUST NOT return email, name, reputationScore (raw), createdAt (full), _id

**Task 6.1.2: Mount profile route in server.js**
- Add: `app.use('/api/profile', require('./routes/profile'))`

- DoD: GET /api/profile/SafeFox21 → 200; response has exactly the 5 fields specified; GET /api/profile/unknown → 404

---

## Epic 7: Frontend — Utilities and API Client

**Goal:** Update API client and add frontend utility functions.
**Phase:** 7
**Note:** All subtasks in this epic are `[PARALLEL]`

---

**Task 7.1.1: Update `frontend/src/utils/api.js`**
- Subtasks:
  - [ ] Add `getSZCI = (locationId) => api.get('/szci/' + locationId)`
  - [ ] Add `getCompositeScore = (locationId) => api.get('/locations/' + locationId + '/composite')`
  - [ ] Add `getProfile = (username) => api.get('/profile/' + username)`
  - [ ] Ensure existing rating POST function passes `visitDate`, `visitTimeSlot`, `recallAnswers`
- DoD: All 3 new functions exported; existing functions unchanged

**Task 7.1.2: Create `frontend/src/utils/poeHelpers.js`**
- Subtasks:
  - [ ] `isValidVisitDate(date)` → Boolean (not future, not > 365 days ago)
  - [ ] `formatVisitDate(date)` → 'YYYY-MM-DD' string
  - [ ] `ecsToLabel(ecs)` → `ecs >= 0.75 ? 'High' : ecs >= 0.55 ? 'Good' : ecs >= 0.35 ? 'Moderate' : 'Low'`
  - [ ] `ecsToPercent(ecs)` → integer 0–100
  - [ ] `reputationLevelToLabel(level)` → human-readable string (same mapping as backend profile route)
  - [ ] `getTimeSlotLabel(slot)` → 'Morning' | 'Afternoon' | 'Evening' | 'Night'
- DoD: All functions exported; `ecsToLabel(0.8)` returns 'High'; `isValidVisitDate(new Date())` returns true

---

## Epic 8: Frontend — New Components

**Goal:** All new reusable components built and tested visually.
**Phase:** 7

---

**Task 8.1.1: Create `frontend/src/components/ConfidenceMeter.jsx`**
- Subtasks:
  - [ ] Props: `ecs` (Number 0–1), `label` (optional String)
  - [ ] Renders: horizontal bar filled to `ecs * 100%`
  - [ ] Uses `ecsToLabel(ecs)` for text label
  - [ ] Uses `ecsToPercent(ecs)` for visual fill
  - [ ] Color: blue gradient (NOT green/red — must be neutral)
  - [ ] Shows: "Your experience confidence: [Label]"
  - [ ] MUST NOT render raw ecs decimal number
  - [ ] aria-valuenow, aria-valuemin, aria-valuemax, role="progressbar"
- DoD: Renders without error; bar visually at 80% when ecs=0.8; no numeric ecs displayed

**Task 8.1.2: Create `frontend/src/components/RecallQuestion.jsx`**
- Subtasks:
  - [ ] Props: `id` (string), `legend` (string), `options` ([{value, label}]), `value`, `onChange`
  - [ ] Renders: `<fieldset>` with `<legend>` and radio buttons for each option
  - [ ] Each radio: `name={id}`, unique `id` per option
  - [ ] Optional indicator on legend if question is optional
- DoD: Renders fieldset with legend; selecting an option calls onChange with value

**Task 8.1.3: Create `frontend/src/components/PoEForm.jsx`**
- Subtasks:
  - [ ] Props: `onComplete(poeData)`, `locationId`, `selectedTimeSlot`, `onBack`
  - [ ] Internal state: `step` (1-3), `visitDate`, `visitTimeSlot`, `recallAnswers`
  - [ ] Step 1 — Date & Time:
    - Date input (type="date", max=today, min=1yr ago) — required
    - Time slot radio (Morning/Afternoon/Evening/Night) — required
    - "Next" disabled until both filled
  - [ ] Step 2 — Recall Questions:
    - Use RecallQuestion for: crowd level, lighting, businesses open, activity
    - additionalDetail textarea (max 200 chars, optional)
    - "Back" and "Continue" buttons
  - [ ] Step 3 — Review (optional):
    - Show summary of entered data
    - "Back" and "Submit Recall" buttons
  - [ ] onComplete called with `{ visitDate, visitTimeSlot, recallAnswers }` on Submit
  - [ ] Progress indicator: "Step X of 3"
  - [ ] `isValidVisitDate` validation inline on date input change
- DoD: Completes 3 steps; calls onComplete with correct data structure; back navigation works

**Task 8.1.4: Create `frontend/src/components/SZCIBadge.jsx`**
- Subtasks:
  - [ ] Props: `szcScore`, `dataCompleteness`, `lastRefreshed`, `components`
  - [ ] If `szcScore === null`: render "Infrastructure data unavailable"
  - [ ] Header label: "Infrastructure Support" (NEVER "Safety" anywhere in this component)
  - [ ] Score display: neutral blue badge (not green/red/amber)
  - [ ] `dataCompleteness` shown as "X/5 data sources"
  - [ ] Collapsible section: shows each component (police, hospital, transport, pharmacy, stores) with score and distance
  - [ ] Footer: "This reflects emergency service accessibility, not safety"
  - [ ] "Data last updated: [date]" (or "Never" if null)
- DoD: Renders without "safe" or "unsafe" text anywhere; neutral colors only; null score shows unavailable message

**Task 8.1.5: Create `frontend/src/components/PublicProfile.jsx`**
- Subtasks:
  - [ ] Props: `pseudonym`, `reputationLevel`, `reputationLevelLabel`, `contributionCount`, `memberSince`
  - [ ] Displays large pseudonym
  - [ ] Reputation badge: reputationLevelLabel text (not raw score)
  - [ ] "X contributions to SheTrust"
  - [ ] "Member since [Month Year]" (parse YYYY-MM to full month name)
  - [ ] No scores, no numbers besides contributionCount
- DoD: Renders all 5 fields; reputationScore number never appears

---

## Epic 9: Frontend — Modified Components

**Goal:** Integrate PoE into contribution flow. Update map and location display.
**Phase:** 7

---

**Task 9.1.1: Update contribution/rating form with PoE step**
- File: `frontend/src/components/RatingForm.jsx` (or ContributionForm.jsx — confirm in repo)
- Subtasks:
  - [ ] Add PoE step before rating factor sliders (steps: Location → PoE → Rating → Submit)
  - [ ] After PoE step: store `poeData` in form state
  - [ ] On submit: merge `poeData` with rating factors → POST to /api/ratings
  - [ ] On 201 success: show ConfidenceMeter with `response.data.ecs`
  - [ ] Show success message: "Thank you for contributing to SheTrust"
  - [ ] Show CTAs: "Rate another location" | "View this location's full profile"
- Dependencies: Tasks 8.1.3, 8.1.1
- DoD: Full contribution flow works E2E; ConfidenceMeter visible on success; old flow (no PoE) still submits successfully (backward compat)

**Task 9.1.2: Update Map page for SZCI-only state**
- File: `frontend/src/pages/Map.jsx`
- Subtasks:
  - [ ] SZCI-only locations (no community ratings): use blue/neutral marker color
  - [ ] Map popup for SZCI-only: show "Infrastructure: X.X/10" NOT "Safety: X.X/10"
  - [ ] Map popup: show community rating count
  - [ ] No change to existing colored markers for locations with ≥ 3 community ratings
- Dependencies: None (uses existing heatmap data; adjust rendering logic only)

**Task 9.1.3: Update Location detail page with composite scores**
- File: `frontend/src/pages/Location.jsx`
- Subtasks:
  - [ ] Call GET /api/locations/:id/composite on mount
  - [ ] For each time slot tab: display composite score with appropriate label
  - [ ] If communityCount ≥ 10: show only community STI (no SZCI)
  - [ ] If communityCount 3–9: show composite + split view (community + infrastructure)
  - [ ] If communityCount < 3: show only SZCIBadge with "Infrastructure readiness" label
  - [ ] Add SZCIBadge in collapsible "Infrastructure Support Details" section
  - [ ] Confidence message from `dataSource` field of composite response
- Dependencies: Task 8.1.4

---

## Epic 10: New Frontend Pages

---

**Task 10.1.1: Create `frontend/src/pages/Profile.jsx`**
- Subtasks:
  - [ ] Route param: `username` from useParams()
  - [ ] On mount: call `getProfile(username)` from api.js
  - [ ] Loading state: spinner/skeleton
  - [ ] 404 state: "Contributor not found" message
  - [ ] Success: render PublicProfile component with data
- Dependencies: Task 8.1.5, Task 7.1.1

**Task 10.1.2: Register /profile/:username route in App.jsx**
- Subtasks:
  - [ ] Import `Profile` page
  - [ ] Add `<Route path="/profile/:username" element={<Profile />} />`
  - [ ] Route is public (no auth required)
- DoD: /profile/SafeFox21 loads and shows profile; /profile/unknown shows 404 state

---

## Epic 11: Database Migrations

**Goal:** Backfill all existing documents.
**Phase:** 8
**CRITICAL: Execute in order M-03 → M-04 → M-01 → M-02 → M-05**

---

**Task 11.1.1: Create `backend/utils/migrations/m03-ecs-backfill.js`**
- Subtasks:
  - [ ] Connect to MongoDB
  - [ ] `Rating.updateMany({ ecs: { $exists: false } }, { $set: { ecs: 0.3, ecsBreakdown: { dateScore: null, timeScore: null, recallScore: null, narrativeScore: null } } })`
  - [ ] Log count of updated documents
  - [ ] Disconnect
- DoD: After run, `Rating.countDocuments({ ecs: { $exists: false } })` returns 0

**Task 11.1.2: Create `backend/utils/migrations/m04-usertrust-backfill.js`**
- Subtasks:
  - [ ] Connect to MongoDB
  - [ ] `UserTrust.updateMany({ avgECS: { $exists: false } }, { $set: { avgECS: 0.3, ecsWeightedContributions: 0 } })`
  - [ ] Log count
  - [ ] Disconnect
- DoD: All UserTrust docs have `avgECS` field

**Task 11.1.3: Create `backend/utils/migrations/m01-pseudonyms.js`**
- Subtasks:
  - [ ] Connect to MongoDB
  - [ ] `const users = await User.find({ pseudonym: { $exists: false } })`
  - [ ] For each user: `user.pseudonym = await generatePseudonym()`; `await user.save()`
  - [ ] Log progress every 10 users
  - [ ] Disconnect
- Dependencies: Task 2.2.1 (pseudonymGenerator)
- DoD: All User docs have unique pseudonym; `User.countDocuments({ pseudonym: null })` returns 0

**Task 11.1.4: Create `backend/utils/migrations/m02-reputation.js`**
- Subtasks:
  - [ ] Connect to MongoDB
  - [ ] For each User: set reputationScore=0, reputationLevel='new_contributor', contributionCount=0
  - [ ] (Optional advanced): count ratings per userToken from Rating collection and set contributionCount
  - [ ] Disconnect

**Task 11.1.5: Create `backend/utils/migrations/m05-szci-stubs.js`**
- Subtasks:
  - [ ] Connect to MongoDB
  - [ ] `const locations = await Location.find({})`
  - [ ] For each location:
    - Check if LocationSZCI exists: `await LocationSZCI.findOne({ locationId: location._id })`
    - If not: `await LocationSZCI.create({ locationId: location._id, szcScore: null, dataCompleteness: 0 })`
    - Call `sziEngine.scheduleRefresh(location._id)` (fires async)
  - [ ] Add 1s delay between batches of 10
  - [ ] Log progress
  - [ ] Disconnect
- Dependencies: Task 5.2.1 (sziEngine)
- DoD: LocationSZCI.count() === Location.count(); SZCI fetches begin asynchronously

---

## Epic 12: Testing

**Goal:** Full test suite covering all new functionality.
**Phase:** 9

---

**Task 12.1.1: Unit tests for poeEngine.js**
- Test file: `backend/tests/poeEngine.test.js`
- Subtasks:
  - [ ] Test computeECS baseline (empty input → 0.3)
  - [ ] Test computeECS full input → ≥ 0.8
  - [ ] Test dateScore decay curve (0 days → 1.0, 8 days → 0.8, 91 days → 0.6)
  - [ ] Test timeScore exact match, adjacent, opposite
  - [ ] Test recallScore: 0/4 → 0, 4/4 → 1.0, 4/4 + additionalDetail → 1.0 (capped)
  - [ ] Test ECS always in [0.0, 1.0]
  - [ ] Test validatePoEDates: future → invalid; 400 days ago → invalid; 100 days ago → valid

**Task 12.1.2: Unit tests for pseudonymGenerator.js**
- Test file: `backend/tests/pseudonymGenerator.test.js`
- Subtasks:
  - [ ] Generate 100 pseudonyms → all match `/^[A-Za-z0-9]{4,20}$/`
  - [ ] Collision handling: mock User.exists to return true 4 times → still generates valid pseudonym
  - [ ] Overflow handling: mock all 5 retries → appends extra digit

**Task 12.1.3: Unit tests for reputationEngine.js**
- Test file: `backend/tests/reputationEngine.test.js`
- Subtasks:
  - [ ] Max inputs → score 100, level 'anchor_contributor'
  - [ ] Min inputs → score near 0, level 'new_contributor'
  - [ ] Level boundaries: score 21 → 'emerging'; 41 → 'trusted'; 61 → 'established'; 81 → 'anchor'

**Task 12.1.4: Unit tests for sziEngine.js**
- Subtasks:
  - [ ] computeSZCIScore with all components → correct average
  - [ ] computeSZCIScore with nulls → excludes from average
  - [ ] computeSZCIScore with all nulls → szcScore null
  - [ ] distanceToScore: police at 0m → 10; police at 1000m → 0

**Task 12.1.5: Integration tests for auth endpoints**
- Subtasks:
  - [ ] POST /api/auth/signup → 201, has pseudonym, no email/name
  - [ ] POST /api/auth/login → 200, has pseudonym, no email/name
  - [ ] GET /api/auth/me → has pseudonym, no email/name
  - [ ] Duplicate email → 409

**Task 12.1.6: Integration tests for ratings endpoint**
- Subtasks:
  - [ ] POST /api/ratings (minimal) → 201, ecs=0.3
  - [ ] POST /api/ratings (with PoE) → 201, ecs between 0 and 1
  - [ ] POST /api/ratings (future visitDate) → 400
  - [ ] POST /api/ratings (same location+slot within 6h) → 429

**Task 12.1.7: Integration tests for SZCI endpoints**
- Subtasks:
  - [ ] GET /api/szci/:locationId (exists) → 200 with szcScore
  - [ ] GET /api/szci/:locationId (not found) → 404
  - [ ] GET /api/locations/:id/composite → 200 with 4 slot objects

**Task 12.1.8: Integration tests for profile endpoint**
- Subtasks:
  - [ ] GET /api/profile/:username (exists) → 200, no email/name
  - [ ] GET /api/profile/:username (not found) → 404

**Task 12.1.9: Acceptance criteria verification**
- Subtasks:
  - [ ] SZCI badge in frontend: search component HTML for "safe" / "unsafe" → must not exist
  - [ ] SZCI weight at communityCount=10: weight = max(0, 1 - 10/10) = 0 → confirmed
  - [ ] All Rating docs have ecs field after migration
  - [ ] All User docs have pseudonym after migration
  - [ ] No gamification elements in any component

---

## Non-Epic: Documentation Updates

**Task 13.1.1: Update .env.example**
- Subtasks:
  - [ ] Add: `SZCI_DATA_SOURCE=overpass`
  - [ ] Add: `SZCI_REFRESH_HOURS=48`
  - [ ] Add: `SZCI_COMMUNITY_THRESHOLD=10`
  - [ ] Add: `GOOGLE_PLACES_API_KEY=` (with comment: only needed if SZCI_DATA_SOURCE=google)
- DoD: `.env.example` documents all env vars used in v3.0

**Task 13.1.2: Update README.md**
- Subtasks:
  - [ ] Add v3.0 features (PoE, SZCI, pseudonym, reputation)
  - [ ] Update setup instructions with new env vars
  - [ ] Update API endpoint list
- DoD: README accurately reflects v3.0 architecture
