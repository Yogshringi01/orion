# File: implementation_plan.md
# SheTrust — Implementation Plan
**Version:** 3.0 | **Authority:** Fifth-tier. Execution guide for coding agents.
**Cross-references:** prd.md (requirements), trd.md (technical constraints), backend_schema.md (data contracts), app_flow.md (behavior contracts)

> **AGENT INSTRUCTION:** Execute phases sequentially. Do NOT begin a phase until all deliverables and validation checks of the prior phase are confirmed complete. Each phase lists its dependencies explicitly.

---

## Active Execution Tracker

### Current Phase
Phase 7: Frontend Utilities and API Client

### Phase Objective
Start frontend integration with isolated utility/API support for the completed backend surfaces.

### Requirements Checklist
- [x] Create `frontend/src/utils/api.js`
- [x] Add `getSZCI(locationId)`
- [x] Add `getCompositeScore(locationId)`
- [x] Add `getProfile(username)`
- [x] Preserve rating submission pass-through for `visitDate`, `visitTimeSlot`, and `recallAnswers`
- [ ] Create `frontend/src/utils/poeHelpers.js`

### Files To Modify
- `docs/IMPLEMENTATION_STATUS.md`
- `md/implementation_plan.md`

### Files To Create
- `frontend/src/utils/api.js`
- `frontend/src/utils/poeHelpers.js`

### Dependencies
- Phases 2-6 backend APIs are complete.
- No frontend package/build/test scaffolding exists yet.

### Tests Required
- Lightweight syntax validation for utility files until frontend test scaffolding exists.

### Completion Criteria
- [x] API client utility exports documented wrappers
- [x] Rating helper supports PoE payload pass-through
- [x] Lightweight validation passes
- [x] Documentation updated
- [x] `docs/IMPLEMENTATION_STATUS.md` updated

### Implementation Status
IN PROGRESS

### Blockers
No frontend package/build/test scaffold exists yet; utility-only slices can proceed with lightweight validation.

### Notes
ADR-005 and `api_contracts.md` require the admin refresh endpoint to schedule refresh and respond immediately. This overrides lower Phase 5 wording that suggested awaiting `refreshSZCI()` in the route handler.

### Next Phase
Phase 7 continuation: `frontend/src/utils/poeHelpers.js`.

---

## Phase 0: Repository Audit

### Goal
Establish a verified baseline of the existing codebase. Prevent overwriting working code. Identify all files that require modification vs. files that must not be touched.

### Files to Audit (read-only inventory)
```
backend/
  server.js              — Express app, middleware setup, route mounts
  socket.js              — Socket.io setup, heatmap-update emitter
  middleware/auth.js     — JWT verify, anon token issuance, X-Auth-Token header
  models/User.js         — User schema
  models/Location.js     — Location + TimeSlotSTI sub-document
  models/Rating.js       — Rating schema, rawSTI pre-save hook
  models/UserTrust.js    — TRS model and recomputeTRS()
  models/STIHistory.js   — Historical snapshots (NO CHANGES)
  routes/auth.js         — /api/auth/signup, /api/auth/login, /api/auth/me, /api/auth/logout
  routes/locations.js    — /api/locations, /api/locations/:id, /api/locations/heatmap
  routes/ratings.js      — POST /api/ratings (rate-limited)
  routes/chat.js         — AI chat (NO CHANGES)
  routes/survey.js       — Survey (NO CHANGES)
  routes/admin.js        — Admin (NO CHANGES)
  routes/notifications.js— Push notifications (NO CHANGES)
  routes/incidents.js    — Incidents (NO CHANGES)
  utils/stiEngine.js     — STI computation, updateLocationSTI, updateUserTRS
  utils/stiWeights.js    — Dynamic weight configuration (NO CHANGES)
  utils/regression.js    — Regression weights (NO CHANGES)
  utils/nlpAnalyser.js   — Gemini NLP (NO CHANGES)
  utils/seed.js          — Seed data

frontend/
  src/main.jsx
  src/App.jsx
  src/context/AuthContext.jsx
  src/utils/api.js          — Axios instance + interceptors
  src/utils/helpers.js      — STI color, slot, formatting (NO CHANGES)
  src/pages/Home.jsx
  src/pages/Map.jsx
  src/components/STIBadge.jsx    (NO CHANGES)
  src/components/STISection.jsx  (NO CHANGES)
  src/components/RatingForm.jsx  (MODIFY)
```

### Deliverables
- [ ] Annotated list of every file: `NO CHANGE | MODIFY | NEW`
- [ ] Confirm existing test coverage (if any)
- [ ] Confirm existing environment variables in use
- [ ] Document current API version (v2.1.0)

### Validation Checklist
- [ ] Backend starts (`npm run dev` or equivalent) without errors
- [ ] Frontend starts (`npm run dev`) without errors
- [ ] Existing `/api/ratings` POST works end-to-end
- [ ] Existing `/api/locations/heatmap` returns data
- [ ] Socket.io emits `heatmap-update` on rating submission

### Rollback
Not applicable — Phase 0 is read-only.

---

## Phase 1: Backend Schema Updates

### Goal
Add all new fields to existing models and create the two new model files. No business logic yet — only schema definitions.

### Dependencies
- Phase 0 complete

### Files Impacted

#### 1.1 Modify `backend/models/User.js`
Add fields:
```
pseudonym         String, unique, sparse, maxlength 20, alphanumeric
reputationScore   Number, default 0, min 0, max 100
contributionCount Number, default 0, min 0
reputationLevel   String, enum ['new_contributor','emerging_contributor',
                  'trusted_contributor','established_contributor','anchor_contributor'],
                  default 'new_contributor'
```
Update methods:
- `toSafeObject()` — add `delete obj.email` and `delete obj.name`
- Add `toPublicProfile()` method
Add index: `{ pseudonym: 1 }` unique sparse

#### 1.2 Modify `backend/models/Rating.js`
Add fields:
```
visitDate         Date, default null
visitTimeSlot     String, enum + null, default null
recallAnswers     { crowdLevel, lightingCondition, businessesOpen, activityObserved, additionalDetail }
ecs               Number, default 0.3, min 0.0, max 1.0
ecsBreakdown      { dateScore, timeScore, recallScore, narrativeScore } — all Number/null
```

#### 1.3 Modify `backend/models/UserTrust.js`
Add fields:
```
avgECS                    Number, default 0.3
ecsWeightedContributions  Number, default 0
userId                    ObjectId ref User, default null, sparse index
```
Update `recomputeTRS()` — add ECS bonus calculation (see algorithms.md for formula)

#### 1.4 Create `backend/models/LocationSZCI.js`
Full schema as defined in backend_schema.md §3.1

#### 1.5 Create `backend/models/ContributionPoE.js`
Full schema as defined in backend_schema.md §3.2

### Deliverables
- [ ] `User.js` updated with 4 new fields + updated methods
- [ ] `Rating.js` updated with 5 new field groups
- [ ] `UserTrust.js` updated with 3 new fields + updated recomputeTRS()
- [ ] `LocationSZCI.js` created and exported
- [ ] `ContributionPoE.js` created and exported

### Validation Checklist
- [ ] `require('./models/LocationSZCI')` does not throw
- [ ] `require('./models/ContributionPoE')` does not throw
- [ ] Mongoose connects without index conflicts
- [ ] `new User({ pseudonym: 'SafeFox21' }).validateSync()` passes
- [ ] `new Rating({ ecs: 1.5 }).validateSync()` throws (out of range)
- [ ] `new Rating({ ecs: 0.8 }).validateSync()` passes
- [ ] `toSafeObject()` on a User does NOT include `email` or `name`

### Rollback
- Remove new fields from User, Rating, UserTrust
- Delete LocationSZCI.js and ContributionPoE.js
- Existing data is unaffected (sparse fields, defaults)

---

## Phase 2: Pseudonym Generation + Auth Updates

### Goal
Implement pseudonym generation service and integrate it into the signup flow. Pseudonyms are the only public identifier for registered users.

### Dependencies
- Phase 1 complete (User schema updated)

### Files Impacted

#### 2.1 Create `backend/utils/pseudonymWordLists.js`
```javascript
// Export two arrays:
const ADJECTIVES = ['Safe', 'Amber', 'Bright', 'Clear', 'Dawn', 'Ember', 
  'Fern', 'Gold', 'Haze', 'Iris', 'Jade', 'Keen', 'Lark', 'Mist', 
  'Noble', 'Opal', 'Pearl', 'Quiet', 'Rose', 'Silver', 'Teal', 
  'Ultra', 'Vivid', 'Warm', 'Xenia', 'Yarrow', 'Zenith', ...]; 
// Minimum 50 adjectives, all safe/positive/neutral

const NOUNS = ['Fox', 'Trail', 'Path', 'Creek', 'Hawk', 'Dove', 'Fern',
  'Brook', 'Maple', 'Cedar', 'Wren', 'Lark', 'Swift', 'Glade', 
  'Ridge', 'Bloom', 'River', 'Stone', 'Cloud', 'Star', ...];
// Minimum 50 nouns, all nature/animal themed
```

#### 2.2 Create `backend/services/pseudonymGenerator.js`
```javascript
// generatePseudonym(maxAttempts = 5) → async → String
// Algorithm:
//   1. Pick random adjective from ADJECTIVES
//   2. Pick random noun from NOUNS
//   3. Pick random 2-digit number (10–99)
//   4. Combine: `${adj}${noun}${num}` — enforce maxlength 20
//   5. Check uniqueness: User.exists({ pseudonym: candidate })
//   6. If exists and attempts < maxAttempts: retry with new random values
//   7. If 5 collisions: append extra random digit (10–99) to end, truncate to 20 chars
//   8. Log warning if > 3 retries
//   9. Return final unique pseudonym
```

#### 2.3 Modify `backend/routes/auth.js`

**Signup route changes:**
1. After password hashing and before User.save():
   - Call `generatePseudonym()` 
   - Set `user.pseudonym = generatedPseudonym`
2. If `anonToken` in request body:
   - Compute SHA-256 hash of anonToken
   - Set `user.anonTokenHash = hashToken(anonToken)`
3. Response: include `pseudonym`, `reputationLevel`, `reputationScore`, `contributionCount`
4. Response: MUST NOT include `email` or `name`
5. Use `user.toSafeObject()` to build response

**Login route changes:**
1. Response: include `pseudonym`, `reputationLevel`, `reputationScore`
2. Use `user.toSafeObject()`

**GET /api/auth/me changes:**
1. Include `pseudonym`, `reputationScore`, `reputationLevel`, `contributionCount`
2. MUST NOT include `email` or `name`

### Deliverables
- [ ] `pseudonymWordLists.js` with ≥ 50 adjectives + ≥ 50 nouns
- [ ] `pseudonymGenerator.js` with retry logic and collision handling
- [ ] `auth.js` signup generates pseudonym before save
- [ ] `auth.js` login response includes pseudonym
- [ ] `auth.js` /me response includes pseudonym, excludes email/name

### Validation Checklist
- [ ] POST /api/auth/signup returns `user.pseudonym` (never null)
- [ ] POST /api/auth/signup response does NOT contain `email` or `name`
- [ ] POST /api/auth/login response does NOT contain `email` or `name`
- [ ] Calling generatePseudonym() 100 times produces 100 valid strings
- [ ] All generated pseudonyms match `/^[A-Za-z0-9]{1,20}$/`
- [ ] Two simultaneous signups never get the same pseudonym (unique index guard)

### Rollback
- Remove pseudonym field population from auth.js
- generatePseudonym.js can be kept (no side effects)

---

## Phase 3: Proof of Experience (PoE) Engine

### Goal
Implement ECS (Experience Confidence Score) computation. Wire it into the rating submission endpoint. Create the ContributionPoE audit record.

### Dependencies
- Phase 1 complete (Rating schema updated)
- Phase 2 complete (auth working)

### Files Impacted

#### 3.1 Create `backend/services/poeEngine.js`

**Function: `computeECS(ratingData)` → `{ ecs, ecsBreakdown }`**

See algorithms.md for full formula. Summary:
```
dateScore:
  if no visitDate → 0
  daysAgo = (now - visitDate) in days
  if daysAgo ≤ 7   → 1.0
  if daysAgo ≤ 30  → 0.8
  if daysAgo ≤ 90  → 0.6
  if daysAgo ≤ 180 → 0.4
  if daysAgo ≤ 365 → 0.2
  else             → 0 (blocked at route level; should not reach here)

timeScore:
  if no visitTimeSlot → 0
  if visitTimeSlot === timeSlot (submitted slot) → 1.0
  if adjacent slot (morning↔afternoon, afternoon↔evening, evening↔night) → 0.5
  if opposite slot → 0.25

recallScore:
  answered = count of non-null recallAnswers (out of 4 standard fields)
  if additionalDetail ≥ 20 chars → bonus += 0.15 (capped at 1.0)
  base = answered / 4
  recallScore = min(1.0, base + bonus)

narrativeScore:
  if no comment → 0
  charCount = comment.trim().length
  if charCount ≥ 100 → 0.3 (max for narrative alone — text unverifiable)
  if charCount ≥ 50  → 0.2
  if charCount ≥ 20  → 0.1

ECS = 0.35 * dateScore + 0.25 * timeScore + 0.30 * recallScore + 0.10 * narrativeScore
ECS = Math.max(0.0, Math.min(1.0, ECS))
Baseline (no PoE data at all) = 0.3
```

**Function: `validatePoEDates(visitDate)` → `{ valid, error }`**
```
if visitDate is in the future → { valid: false, error: 'Visit date cannot be in the future' }
if visitDate > 365 days ago  → { valid: false, error: 'Visit date must be within the last year' }
else → { valid: true }
```

#### 3.2 Modify `backend/routes/ratings.js`

**POST /api/ratings changes:**

1. Accept new fields in request body:
   - `visitDate` (optional string → parse to Date)
   - `visitTimeSlot` (optional string)
   - `recallAnswers` (optional object)

2. Validate PoE fields:
   - If `visitDate` provided: call `validatePoEDates(visitDate)` → return 400 on fail
   - If `visitTimeSlot` provided but not valid enum: return 400

3. Compute ECS:
   - Call `computeECS({ visitDate, visitTimeSlot, timeSlot, recallAnswers, comment })`
   - Attach `ecs` and `ecsBreakdown` to Rating document before save

4. After Rating.save(): create ContributionPoE document:
   ```javascript
   await ContributionPoE.create({
     ratingId: rating._id,
     userToken: req.userToken,
     visitDate: rating.visitDate,
     visitTimeSlot: rating.visitTimeSlot,
     dateScore: rating.ecsBreakdown.dateScore,
     timeScore: rating.ecsBreakdown.timeScore,
     recallScore: rating.ecsBreakdown.recallScore,
     narrativeScore: rating.ecsBreakdown.narrativeScore,
     ecs: rating.ecs,
     recallAnswers: rating.recallAnswers
   });
   ```

5. Response 201 must include `ecs` field:
   ```json
   { "ratingId": "...", "rawSTI": 7.2, "ecs": 0.78, "locationName": "...", "timeSlot": "..." }
   ```

6. Do NOT block submission if ContributionPoE creation fails (log error, continue)

### Deliverables
- [ ] `poeEngine.js` with `computeECS()` and `validatePoEDates()`
- [ ] `ratings.js` accepts and validates PoE fields
- [ ] `ratings.js` computes ECS synchronously before save
- [ ] `ratings.js` creates ContributionPoE after save (non-blocking)
- [ ] Response includes `ecs` value

### Validation Checklist
- [ ] `computeECS({})` (empty) returns `{ ecs: 0.3, ecsBreakdown: {...} }`
- [ ] `computeECS({ visitDate: new Date(), visitTimeSlot: 'evening', timeSlot: 'evening', recallAnswers: { crowdLevel: 'medium', lightingCondition: 'well_lit', businessesOpen: 'yes', activityObserved: 'normal' } })` returns ecs ≥ 0.8
- [ ] POST /api/ratings with `visitDate` in the future returns 400
- [ ] POST /api/ratings with valid PoE returns 201 with `ecs` field
- [ ] ContributionPoE document created after successful rating submission
- [ ] POST /api/ratings without PoE fields still succeeds (backward compatible)
- [ ] ECS value is always between 0.0 and 1.0

### Rollback
- Remove PoE field processing from ratings.js (it was added)
- poeEngine.js has no side effects if not called
- Existing ratings continue to work (ecs defaults to 0.3)

---

## Phase 4: Trust Engine Integration (ECS → TRS)

### Goal
Update STI engine to use ECS in trust-weighted calculations. Update UserTrust with ECS tracking fields. Update reputation scoring.

### Dependencies
- Phase 3 complete (ecs available on Rating)

### Files Impacted

#### 4.1 Modify `backend/utils/stiEngine.js`

**`updateLocationSTI(locationId, timeSlot)` — no formula change, but:**
- Ensure it fetches `rating.ecs` alongside `rating.trsAtSubmission`
- ECS does NOT change the STI formula directly at this phase (STI remains trust-weighted on TRS)

**`updateUserTRS(tokenHash, rawSTI, consensusSTI, ecs)` — new ecs parameter:**
```javascript
// After updating consensusMatches, flaggedRatings, totalRatings:
// Update avgECS rolling average:
userTrust.avgECS = (userTrust.avgECS * (totalRatings - 1) + ecs) / totalRatings;
userTrust.ecsWeightedContributions += ecs;

// Call updated recomputeTRS() (ECS bonus already in model method)
userTrust.recomputeTRS();
```

#### 4.2 Create `backend/services/reputationEngine.js`

**Function: `computeReputation(userTrust)` → `{ reputationScore, reputationLevel }`**
```javascript
// Only runs if userTrust.userId is set (registered users only)
// Formula:
ecsContribution   = userTrust.avgECS * 25                                           // max 25
consensusRate     = (userTrust.consensusMatches / userTrust.totalRatings) * 40      // max 40
volumeContrib     = Math.min(userTrust.totalRatings, 20) * 1                        // max 20
lowFlagRate       = (1 - userTrust.flaggedRatings / Math.max(userTrust.totalRatings, 1)) * 15  // max 15

reputationScore   = Math.min(100, ecsContribution + consensusRate + volumeContrib + lowFlagRate)
reputationLevel   = deriveLevel(reputationScore)
// Levels: 0–20 new, 21–40 emerging, 41–60 trusted, 61–80 established, 81–100 anchor
```

**Function: `updateUserReputation(userId, userTrust)` → async**
```javascript
// Fetch User by userId
// Compute new reputation
// Update User.reputationScore, User.reputationLevel, User.contributionCount++
// Save User
```

**Wire into stiEngine.js after updateUserTRS:**
```javascript
// If userTrust.userId is set:
await reputationEngine.updateUserReputation(userTrust.userId, userTrust);
```

### Deliverables
- [ ] `stiEngine.js` passes `ecs` to `updateUserTRS()`
- [ ] `stiEngine.js` updates `avgECS` on UserTrust
- [ ] `reputationEngine.js` created with `computeReputation()` and `updateUserReputation()`
- [ ] Reputation update called after TRS update when userId exists
- [ ] User.reputationScore, reputationLevel, contributionCount updated correctly

### Validation Checklist
- [ ] Submit a rating as registered user → User.reputationScore increases
- [ ] UserTrust.avgECS updates on each submission
- [ ] `computeReputation({ avgECS: 1.0, totalRatings: 20, consensusMatches: 20, flaggedRatings: 0 })` returns 100
- [ ] `computeReputation({ avgECS: 0.3, totalRatings: 3, consensusMatches: 2, flaggedRatings: 1 })` returns < 50
- [ ] Anon user (no userId) does NOT trigger reputation update
- [ ] reputationLevel label matches score tier (0-20 → 'new_contributor')

### Rollback
- Remove reputationEngine import from stiEngine.js
- User.reputationScore stays at 0 (default)
- No data corruption risk

---

## Phase 5: SZCI Engine Implementation

### Goal
Implement the Safe Zone Cover Index data fetcher and computation engine. Wire into location creation. Implement scheduled refresh.

### Dependencies
- Phase 1 complete (LocationSZCI model)
- SZCI_DATA_SOURCE env var set

### Files Impacted

#### 5.1 Create `backend/services/sziDataFetcher.js`

**Function: `fetchOSMData(lat, lng)` → `{ policeStations, hospitals, transport, pharmacies, stores }`**
```javascript
// Build Overpass QL query:
const query = `
  [out:json][timeout:10];
  (
    node["amenity"="police"](around:1000,${lat},${lng});
    node["amenity"~"hospital|clinic"](around:2000,${lat},${lng});
    node["public_transport"~"station|stop"](around:500,${lat},${lng});
    node["amenity"="pharmacy"](around:1000,${lat},${lng});
    node["shop"]["opening_hours"~"24/7"](around:500,${lat},${lng});
  );
  out body;
`;
// POST to https://overpass-api.de/api/interpreter
// Timeout: 10 seconds, retry once on timeout
// Parse results: count nodes per category, compute nearest distance
// Return structured object
```

**Function: `fetchGooglePlacesData(lat, lng)` → same structure**
- Only called if `SZCI_DATA_SOURCE=google`
- Uses `GOOGLE_PLACES_API_KEY`
- Calls Google Places Nearby Search API

**Function: `fetchSZCIData(lat, lng)` → dispatches to correct fetcher based on env var**

**Helper: `computeNearestDistance(nodes, lat, lng)` → meters**
- Uses Haversine formula
- Returns null if nodes array is empty

#### 5.2 Create `backend/services/sziEngine.js`

**Function: `computeSZCIScore(rawData)` → `{ szcScore, components, dataCompleteness }`**
```javascript
// Per component scoring:
police:    score = Math.max(0, 10 - (nearestMeters / 100))  // 0m→10, 1000m→0
hospital:  score = Math.max(0, 10 - (nearestMeters / 200))  // 0m→10, 2000m→0
transport: score = Math.max(0, 10 - (nearestMeters / 50))   // 0m→10, 500m→0
pharmacy:  score = Math.max(0, 10 - (nearestMeters / 100))  // 0m→10, 1000m→0
stores:    score = Math.max(0, 10 - (nearestMeters / 50))   // 0m→10, 500m→0

// null components excluded from average
// szcScore = average of non-null component scores
// dataCompleteness = count of non-null components
```

**Function: `refreshSZCI(locationId)` → async**
```javascript
// 1. Fetch Location.location.coordinates
// 2. Call fetchSZCIData(lat, lng)
// 3. Compute scores via computeSZCIScore()
// 4. Upsert LocationSZCI document
// 5. Update Location.szciLastRefreshed
// 6. On error: set refreshError, increment refreshAttempts, schedule retry
```

**Function: `scheduleRefresh(locationId)` → non-blocking async wrapper**
```javascript
setImmediate(async () => {
  try { await refreshSZCI(locationId); }
  catch(e) { logger.error('SZCI refresh failed', { locationId, error: e.message }); }
});
```

**Function: `runScheduledRefresh()` → processes stale locations**
```javascript
// Called by cron/startup check
// Query: LocationSZCI where lastRefreshed < (now - SZCI_REFRESH_HOURS)
// Process in batches of 10, 5s delay between batches
```

#### 5.3 Modify `backend/routes/locations.js`

**POST /api/locations (admin) — wire SZCI trigger:**
```javascript
// After location save:
sziEngine.scheduleRefresh(location._id);
```

**GET /api/locations/:id — include SZCI in response:**
```javascript
// Fetch LocationSZCI.findOne({ locationId: id })
// Append szci object to response data (as shown in backend_schema.md §4.2)
```

#### 5.4 Create `backend/routes/szci.js`
```javascript
// GET /api/szci/:locationId        → current SZCI data
// POST /api/szci/:locationId/refresh → admin only, triggers refreshSZCI()
```

#### 5.5 Create composite score utility

**Function: `computeCompositeScore(locationId, timeSlot)` → async**
- See app_flow.md Flow 9 for full algorithm
- Used by GET /api/locations/:id/composite endpoint

**GET /api/locations/:id/composite** — add to locations.js or szci.js

#### 5.6 Modify `backend/server.js`
- Mount new routes: `/api/szci` → `routes/szci.js`
- On startup: call `runScheduledRefresh()` or register cron job

### Deliverables
- [ ] `sziDataFetcher.js` — Overpass + Google Places fetchers
- [ ] `sziEngine.js` — score computation + refresh orchestration
- [ ] `locations.js` — SZCI trigger on POST, SZCI data in GET /:id
- [ ] `locations.js` — GET /:id/composite endpoint
- [ ] `szci.js` — GET and POST/refresh routes
- [ ] `server.js` — new routes mounted + startup refresh

### Validation Checklist
- [ ] Creating a new location triggers SZCI fetch (async, non-blocking)
- [ ] GET /api/szci/:locationId returns `szcScore` between 0–10 or null
- [ ] GET /api/locations/:id includes `szci` object in response
- [ ] GET /api/locations/:id/composite returns blended score for each slot
- [ ] SZCI fetch failure does NOT prevent location creation
- [ ] `computeSZCIScore` with police at 500m: policeScore = max(0, 10 - 500/100) = 5
- [ ] Scheduled refresh processes locations in batches of 10

### Rollback
- Remove SZCI trigger from locations.js
- Remove szci.js route mount from server.js
- LocationSZCI documents remain (safe to have orphan docs)

---

## Phase 6: Profile Route + API Completion

### Goal
Implement the public contributor profile endpoint. Complete all remaining API endpoints.

### Dependencies
- Phase 2 complete (pseudonym in User model)
- Phase 4 complete (reputation in User model)

### Files Impacted

#### 6.1 Create `backend/routes/profile.js`
```javascript
// GET /api/profile/:username
// No auth required
// Query: User.findOne({ pseudonym: username })
// If not found: 404
// Return: toPublicProfile() response shape
// Response:
{
  "success": true,
  "data": {
    "pseudonym": "SafeFox21",
    "reputationLevel": "trusted_contributor",
    "reputationLevelLabel": "Trusted Contributor",
    "contributionCount": 23,
    "memberSince": "2024-01"
  }
}
// memberSince = createdAt.toISOString().slice(0, 7) (YYYY-MM format)
// reputationLevelLabel = human-readable version of reputationLevel enum
```

#### 6.2 Modify `backend/server.js`
```javascript
app.use('/api/profile', require('./routes/profile'));
```

#### 6.3 Complete heatmap endpoint (if not already handling SZCI state)
- GET /api/locations/heatmap — ensure grey markers returned for SZCI-only locations (category: null)

### Deliverables
- [ ] `profile.js` route created and mounted
- [ ] GET /api/profile/:username works with no auth
- [ ] Returns `reputationLevelLabel` (human-readable, not enum key)
- [ ] Returns `memberSince` in YYYY-MM format
- [ ] Returns 404 for unknown username

### Validation Checklist
- [ ] GET /api/profile/SafeFox21 → 200 with profile data
- [ ] GET /api/profile/doesnotexist → 404
- [ ] Response never contains email or name
- [ ] `memberSince` is YYYY-MM format string

### Rollback
- Remove route mount from server.js

---

## Phase 7: Frontend Integration

### Goal
Update frontend to support all new features: PoE contribution form, SZCI display, public profile page, reputation display.

### Dependencies
- Phases 2–6 complete (all backend APIs working)

### Sub-Phase 7A: New Utility and API Updates

#### 7A.1 Modify `frontend/src/utils/api.js`
Add API functions:
```javascript
// SZCI
export const getSZCI = (locationId) => api.get(`/szci/${locationId}`);
export const getCompositeScore = (locationId) => api.get(`/locations/${locationId}/composite`);

// Profile
export const getProfile = (username) => api.get(`/profile/${username}`);

// Ratings (update existing)
// POST /api/ratings already handled — ensure it sends visitDate, visitTimeSlot, recallAnswers
```

#### 7A.2 Create `frontend/src/utils/poeHelpers.js`
```javascript
// getTimeSlotFromDate(date) → 'morning'|'afternoon'|'evening'|'night'
// formatVisitDate(date) → 'YYYY-MM-DD' string for API
// isValidVisitDate(date) → Boolean (not future, not > 1yr ago)
// ecsToLabel(ecs) → 'Low' | 'Moderate' | 'Good' | 'High'
// ecsToColor(ecs) → CSS color for confidence meter
// reputationLevelToLabel(level) → Human-readable string
```

### Sub-Phase 7B: New Components

#### 7B.1 Create `frontend/src/components/ConfidenceMeter.jsx`
- Visual meter (0–100%) showing ECS confidence
- Props: `ecs` (0.0–1.0), `label` (optional)
- Uses neutral color scale (blue gradient, not green/red)
- Accessibility: aria-valuenow, role="progressbar"
- MUST NOT display the raw numeric ECS value to user
- Shows label: "Your experience confidence: [Low/Moderate/Good/High]"

#### 7B.2 Create `frontend/src/components/RecallQuestion.jsx`
- Props: `question` (string), `options` ([{value, label}]), `value`, `onChange`
- Renders a radio button group with label
- Accessible (fieldset + legend pattern)

#### 7B.3 Create `frontend/src/components/PoEForm.jsx`
- Wraps the PoE input steps (visit date, visit time, recall questions)
- Props: `onComplete(poeData)`, `locationId`, `selectedTimeSlot`
- State: `visitDate`, `visitTimeSlot`, `recallAnswers`
- Step 1: Date picker (HTML date input, max=today, min=1yr ago)
- Step 2: Time slot radio (Morning/Afternoon/Evening/Night)
- Step 3: 4 recall questions using RecallQuestion component
- Optional: additionalDetail textarea (max 200 chars)
- Validation: visitDate required; visitTimeSlot required; recall questions optional
- "Next" advances steps; "Back" returns; "Submit Recall" emits onComplete
- Shows progress indicator "Step 2 of 4" etc.

#### 7B.4 Create `frontend/src/components/SZCIBadge.jsx`
- Props: `szcScore`, `dataCompleteness`, `lastRefreshed`, `components`
- MUST use neutral colors only (grey, blue — no green/red)
- Label: "Infrastructure Support" (NEVER "Safety Score")
- Collapsible component breakdown
- Shows: "Data last updated: [date]"
- Footer: "This reflects emergency service accessibility, not safety"
- If `szcScore` is null: renders "Infrastructure data unavailable"

#### 7B.5 Create `frontend/src/components/PublicProfile.jsx`
- Props: `pseudonym`, `reputationLevel`, `reputationLevelLabel`, `contributionCount`, `memberSince`
- Shows reputation level as a descriptive badge (not a score number)
- Shows "X contributions to SheTrust"
- Shows "Member since [Month Year]"

### Sub-Phase 7C: Modified Components

#### 7C.1 Modify `frontend/src/components/RatingForm.jsx` (or ContributionForm.jsx)
- Wrap existing rating sliders with PoE flow
- Step order: Location → PoE (visitDate + timeSlot + recall) → Rating factors → Submit
- After successful submit: show ConfidenceMeter with returned `ecs`
- Show success confirmation: "Thank you for contributing to SheTrust"

#### 7C.2 Modify `frontend/src/pages/Home.jsx`
- Add SZCI info section explaining infrastructure data concept
- Update stat cards if needed
- No breaking changes to existing hero/CTA structure

#### 7C.3 Modify `frontend/src/pages/Map.jsx`
- SZCI-only locations: use neutral/blue marker color
- Popup for SZCI-only location: show "Infrastructure: X.X/10" label
- Show community count in popups

#### 7C.4 Modify `frontend/src/pages/Location.jsx` (or create if page doesn't exist)
- Integrate composite score display per tab (slot)
- Show SZCIBadge in collapsible section
- Show confidence message based on dataSource
- Show factor breakdown bars when community data ≥ 3

### Sub-Phase 7D: New Pages

#### 7D.1 Create `frontend/src/pages/Profile.jsx`
- Route: `/profile/:username`
- Fetch: GET /api/profile/:username
- Uses PublicProfile component
- 404 state: "Contributor not found"
- Loading state

#### 7D.2 Modify `frontend/src/App.jsx`
Add route:
```jsx
<Route path="/profile/:username" element={<Profile />} />
```

### Deliverables
- [ ] `poeHelpers.js` utility created
- [ ] `api.js` updated with SZCI and profile endpoints
- [ ] `ConfidenceMeter.jsx` created
- [ ] `RecallQuestion.jsx` created
- [ ] `PoEForm.jsx` created (multi-step)
- [ ] `SZCIBadge.jsx` created (neutral colors only)
- [ ] `PublicProfile.jsx` created
- [ ] `RatingForm.jsx` updated with PoE flow
- [ ] `Profile.jsx` page created
- [ ] `/profile/:username` route registered in App.jsx
- [ ] Map popup shows SZCI-only state correctly
- [ ] Location detail page shows composite scores

### Validation Checklist
- [ ] Contribution flow: user can complete all 4 steps without error
- [ ] ConfidenceMeter shows visual bar (no raw ECS number)
- [ ] SZCIBadge never shows green/red colors
- [ ] SZCIBadge never says "safe" or "unsafe"
- [ ] Profile page loads for existing pseudonym
- [ ] Profile page shows 404 for unknown username
- [ ] Map: grey/blue markers for SZCI-only locations
- [ ] Map: colored markers for locations with ≥ 3 community ratings
- [ ] Contribution form backward compatible (works without PoE fields)

### Rollback
- App.jsx route can be removed without breaking existing routes
- All new components are isolated (no shared state mutations)

---

## Phase 8: Database Migration

### Goal
Backfill all existing documents to match new schema. Run in order — earlier steps must complete before later ones.

### Dependencies
- All Phase 1–6 backend changes deployed (models updated)
- MongoDB connection available

### Migration Scripts (create in `backend/utils/migrations/`)

#### M-01: Backfill User.pseudonym
```javascript
// For each User without a pseudonym:
//   Generate unique pseudonym via pseudonymGenerator
//   Set user.pseudonym = generated
//   Save
// Run: node backend/utils/migrations/m01-pseudonyms.js
```

#### M-02: Backfill User.reputationScore / reputationLevel / contributionCount
```javascript
// For each User:
//   Count ratings by userToken hash (via UserTrust.tokenHash join)
//   Set contributionCount = count
//   Set reputationScore = 0 (will self-correct as ratings come in)
//   Set reputationLevel = 'new_contributor'
```

#### M-03: Backfill Rating.ecs = 0.3
```javascript
// Update all Rating documents that lack ecs field:
// Rating.updateMany({ ecs: { $exists: false } }, { $set: { ecs: 0.3 } })
```

#### M-04: Backfill UserTrust.avgECS = 0.3
```javascript
// UserTrust.updateMany({ avgECS: { $exists: false } }, { $set: { avgECS: 0.3, ecsWeightedContributions: 0 } })
```

#### M-05: Create LocationSZCI stubs for all Locations
```javascript
// For each Location without a LocationSZCI record:
//   LocationSZCI.create({ locationId: location._id, szcScore: null, dataCompleteness: 0 })
// Schedule SZCI fetch via sziEngine.scheduleRefresh()
```

### Migration Execution Order
```
M-03 → M-04 → M-01 → M-02 → M-05
```
(Data migrations before identity migrations; SZCI stubs last)

### Deliverables
- [ ] `m01-pseudonyms.js` migration script
- [ ] `m02-reputation.js` migration script
- [ ] `m03-ecs-backfill.js` migration script
- [ ] `m04-usertrust-backfill.js` migration script
- [ ] `m05-szci-stubs.js` migration script

### Validation Checklist
- [ ] After M-01: no User has null pseudonym
- [ ] After M-01: all pseudonyms are unique
- [ ] After M-03: all Rating documents have `ecs` field (value 0.3 for old ones)
- [ ] After M-05: LocationSZCI count equals Location count
- [ ] SZCI fetches trigger asynchronously after M-05

### Rollback Per Migration
- M-01: `User.updateMany({}, { $unset: { pseudonym: 1 } })` — but this breaks Phase 2
- M-03: `Rating.updateMany({}, { $unset: { ecs: 1 } })` — safe
- M-05: `LocationSZCI.deleteMany({})` — safe, no dependent data

---

## Phase 9: Testing

### Goal
Validate all implemented features against acceptance criteria from prd.md §13.

### Test Categories

#### 9.1 Unit Tests

**poeEngine.js:**
- `computeECS({})` → baseline 0.3
- `computeECS` with all fields → ecs ≥ 0.8
- `validatePoEDates(futureDate)` → invalid
- `validatePoEDates(366daysAgo)` → invalid
- ECS always between 0.0 and 1.0

**pseudonymGenerator.js:**
- Generates valid format (regex test)
- Does not exceed 20 chars
- Handles collision (mock User.exists to return true 3 times)

**reputationEngine.js:**
- `computeReputation` with max inputs → 100
- `computeReputation` with min inputs → near 0
- Level labels match score ranges

**sziEngine.js:**
- `computeSZCIScore` with police 500m → policeScore = 5
- `computeSZCIScore` with no data → null score
- `computeSZCIScore` with partial data → averages non-null only

#### 9.2 Integration Tests (API)

**Auth:**
- POST /api/auth/signup → 201, includes pseudonym, excludes email/name
- POST /api/auth/login → 200, includes pseudonym, excludes email/name
- GET /api/auth/me → 200, includes pseudonym, excludes email/name

**Ratings:**
- POST /api/ratings (no PoE) → 201, ecs = 0.3
- POST /api/ratings (full PoE) → 201, ecs ≥ 0.5
- POST /api/ratings (future visitDate) → 400
- POST /api/ratings (same location+slot within 6h) → 429

**SZCI:**
- GET /api/szci/:locationId → 200 or 404
- GET /api/locations/:id → includes szci object
- GET /api/locations/:id/composite → returns composite per slot

**Profile:**
- GET /api/profile/SafeFox21 → 200 with profile
- GET /api/profile/unknown → 404

#### 9.3 Acceptance Criteria Tests (from prd.md §13)

- [ ] Every Bengaluru location has a SZCI score after migration
- [ ] SZCI badge never contains text "safe" or "unsafe"
- [ ] SZCI weight is 0 when slot has ≥ 10 community ratings
- [ ] ECS stored with every Rating document
- [ ] ECS is 0.0–1.0 inclusive
- [ ] No API response contains `email` or `name` in public scope
- [ ] Pseudonym generated for every new account
- [ ] No points, coins, badges, streaks in any API response

### Deliverables
- [ ] Unit test suite for poeEngine, pseudonymGenerator, reputationEngine, sziEngine
- [ ] Integration test suite for all modified/new endpoints
- [ ] All prd.md §13 acceptance criteria tested and passing

---

## Phase 10: Deployment

### Goal
Ship v3.0 with zero downtime. Backend must be deployed before frontend.

### Deployment Order
```
1. Deploy backend with new env vars (SZCI_DATA_SOURCE, SZCI_REFRESH_HOURS, SZCI_COMMUNITY_THRESHOLD)
2. Run migrations M-03, M-04 (data backfills — safe, non-breaking)
3. Run migration M-05 (create LocationSZCI stubs)
4. Run migration M-01 (pseudonym backfill)
5. Run migration M-02 (reputation backfill)
6. Verify all API endpoints responding
7. Deploy frontend
8. Verify E2E flows: contribution, map, profile
9. Monitor: SZCI fetch errors, ECS distribution, socket uptime
```

### Environment Variables to Add
```bash
SZCI_DATA_SOURCE=overpass
SZCI_REFRESH_HOURS=48
SZCI_COMMUNITY_THRESHOLD=10
```

### Development Runtime Seed

For development-only runtime validation, use:

```bash
npm.cmd --prefix backend run seed:dev
```

This runs `backend/utils/seed.js`, which refuses `NODE_ENV=production`, upserts representative Bengaluru locations, manual SZCI records, development users, PoE-backed ratings, ContributionPoE records, and recomputes STI/TRS/reputation through existing services.

### Monitoring Checklist
- [ ] Backend health: GET /api/health → 200
- [ ] SZCI: at least 1 LocationSZCI document has non-null szcScore within 10 minutes of deploy
- [ ] Ratings: POST /api/ratings works end-to-end
- [ ] Socket: heatmap-update emits on new rating
- [ ] Profile: GET /api/profile/:username works

### Rollback Plan
- If backend breaks: redeploy prior version (schema changes are backward compatible — new fields have defaults)
- If frontend breaks: redeploy prior frontend (backend is fully backward compatible with old client)
- Migration rollback: see Phase 8 per-migration rollback instructions
