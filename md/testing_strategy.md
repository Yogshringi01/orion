# File: testing_strategy.md
# SheTrust — Testing Strategy
**Version:** 3.0 | **Authority:** Supporting reference. Defines what to test, how to test it, and what constitutes a passing test suite.
**Cross-references:** tasks.md Epic 12, implementation_plan.md Phase 9, algorithms.md (formula correctness), agent_rules.md §7 (testing gate)

> **AGENT INSTRUCTION:** The tests defined in this document are the minimum required for phase sign-off. Do not mark a phase complete without the tests in that phase passing. Tests in this document take priority over tests in tasks.md if they conflict; raise the discrepancy rather than resolving it silently.

---

## 1. Testing Philosophy

### 1.1 What Tests Are For
Tests in SheTrust are not just bug-catchers — they are the verification layer for trust and safety guarantees. A test that verifies "email is not returned in the signup response" is not a trivial test — it is a safety guarantee for every woman on the platform.

### 1.2 Priority Ordering
| Priority | Test Type | Covers |
|----------|-----------|--------|
| P0 | Privacy boundary tests | Email/PII never exposed |
| P0 | Formula correctness tests | ECS, TRS, SZCI, Reputation math |
| P0 | Backward compatibility tests | Existing API contracts preserved |
| P1 | Integration tests | End-to-end API flows |
| P1 | Acceptance criteria tests | prd.md §13 checks |
| P2 | Unit tests | Individual service functions |
| P2 | Edge case tests | Failure modes, boundary values |

### 1.3 Test Framework Assumption
- Backend: Jest or Mocha/Chai (use whichever is already in package.json — do not add a second test framework)
- Frontend: Vitest (matches Vite build tool) or React Testing Library
- Integration tests: Supertest for API endpoint testing against a test MongoDB instance

---

## 2. Unit Tests — Backend Services

### 2.1 poeEngine.js

**Test file:** `backend/tests/poeEngine.test.js`

| Test ID | Input | Expected Output | Why |
|---------|-------|-----------------|-----|
| POE-U-01 | `computeECS({})` empty object | `{ ecs: 0.3, ecsBreakdown: { dateScore: 0, timeScore: 0, recallScore: 0, narrativeScore: 0 } }` | Baseline rule — backward compatibility |
| POE-U-02 | `computeECS({ visitDate: new Date(), visitTimeSlot: 'evening', timeSlot: 'evening', recallAnswers: { crowdLevel: 'medium', lightingCondition: 'well_lit', businessesOpen: 'yes', activityObserved: 'normal', additionalDetail: 'Police patrol visible at entrance, well lit area' }, comment: 'Very comfortable area, saw police regularly patrolling the area and the street was well lit with good visibility throughout the evening visit' })` | `ecs ≥ 0.85` | Full PoE → high ECS |
| POE-U-03 | `computeECS({ visitDate: new Date(Date.now() - 3*86400000), ... })` (3 days ago) | `dateScore = 1.0` | Within 7-day window |
| POE-U-04 | `computeECS({ visitDate: new Date(Date.now() - 15*86400000) })` | `dateScore = 0.8` | 8–30 day window |
| POE-U-05 | `computeECS({ visitDate: new Date(Date.now() - 60*86400000) })` | `dateScore = 0.6` | 31–90 day window |
| POE-U-06 | `computeECS({ visitDate: new Date(Date.now() - 120*86400000) })` | `dateScore = 0.4` | 91–180 day window |
| POE-U-07 | `computeECS({ visitDate: new Date(Date.now() - 300*86400000) })` | `dateScore = 0.2` | 181–365 day window |
| POE-U-08 | `computeTimeScore('evening', 'evening')` | `1.0` | Exact match |
| POE-U-09 | `computeTimeScore('afternoon', 'evening')` | `0.5` | Adjacent slot |
| POE-U-10 | `computeTimeScore('morning', 'night')` | `0.25` | Non-adjacent |
| POE-U-11 | `computeTimeScore(null, 'evening')` | `0` | Missing visitTimeSlot |
| POE-U-12 | `computeRecallScore({ crowdLevel: 'medium', lightingCondition: 'well_lit', businessesOpen: 'yes', activityObserved: 'normal' })` | `1.0` | All 4 fields answered, no additionalDetail |
| POE-U-13 | `computeRecallScore({ crowdLevel: 'medium', lightingCondition: null, businessesOpen: null, activityObserved: null })` | `0.25` | 1/4 fields answered |
| POE-U-14 | `computeRecallScore({ crowdLevel: 'medium', lightingCondition: 'well_lit', businessesOpen: 'yes', activityObserved: 'normal', additionalDetail: 'Police patrol near entrance and station' })` | `1.0` | 4/4 + bonus, capped at 1.0 |
| POE-U-15 | `computeRecallScore({})` | `0` | No answers |
| POE-U-16 | `computeNarrativeScore('Short')` | `0` | < 20 chars |
| POE-U-17 | `computeNarrativeScore('This is a comment that is twenty characters')` | `0.1` | 20–49 chars |
| POE-U-18 | `computeNarrativeScore('x'.repeat(100))` | `0.3` | ≥ 100 chars (max) |
| POE-U-19 | ECS always in range [0.0, 1.0] | Assert ecs ≥ 0 AND ecs ≤ 1 for 100 random inputs | Boundary safety |
| POE-U-20 | `validatePoEDates(new Date(Date.now() + 86400000))` | `{ valid: false, error: 'Visit date cannot be in the future' }` | Future date rejected |
| POE-U-21 | `validatePoEDates(new Date(Date.now() - 400*86400000))` | `{ valid: false, error: 'Visit date must be within the last year' }` | Too old rejected |
| POE-U-22 | `validatePoEDates(new Date(Date.now() - 100*86400000))` | `{ valid: true }` | Valid date accepted |

---

### 2.2 pseudonymGenerator.js

**Test file:** `backend/tests/pseudonymGenerator.test.js`

| Test ID | Scenario | Expected | Why |
|---------|----------|----------|-----|
| PSN-U-01 | Generate 100 pseudonyms with mocked non-colliding DB | All match `/^[A-Za-z0-9]{4,20}$/` | Format validation |
| PSN-U-02 | All generated pseudonyms ≤ 20 characters | `pseudonym.length <= 20` | Schema maxlength constraint |
| PSN-U-03 | Mock `User.exists` to return true for first 4 calls, then false | Still returns a valid pseudonym on 5th attempt | Collision handling |
| PSN-U-04 | Mock `User.exists` to return true for all 5 attempts | Returns pseudonym with extra digit appended, still ≤ 20 chars | Overflow handling |
| PSN-U-05 | Run 1000 generations (mocked DB non-colliding) | No two identical pseudonyms in the batch | Randomness check |
| PSN-U-06 | Pseudonym contains no spaces | `!/\s/.test(pseudonym)` | Schema match constraint |
| PSN-U-07 | Log warning emitted when attempts > 3 | spy on console.warn/logger | Observability |

---

### 2.3 reputationEngine.js

**Test file:** `backend/tests/reputationEngine.test.js`

| Test ID | Input | Expected | Why |
|---------|-------|----------|-----|
| REP-U-01 | `computeReputation({ avgECS: 1.0, totalRatings: 20, consensusMatches: 20, flaggedRatings: 0 })` | `{ reputationScore: 100, reputationLevel: 'anchor_contributor' }` | Max inputs → max score |
| REP-U-02 | `computeReputation({ avgECS: 0, totalRatings: 1, consensusMatches: 0, flaggedRatings: 1 })` | `reputationScore` near 0, level `'new_contributor'` | Min inputs → min score |
| REP-U-03 | Score 80 | Level `'established_contributor'` | Boundary test |
| REP-U-04 | Score 81 | Level `'anchor_contributor'` | Boundary test |
| REP-U-05 | Score 60 | Level `'trusted_contributor'` | Boundary test |
| REP-U-06 | Score 61 | Level `'established_contributor'` | Boundary test |
| REP-U-07 | Score 40 | Level `'emerging_contributor'` | Boundary test |
| REP-U-08 | Score 41 | Level `'trusted_contributor'` | Boundary test |
| REP-U-09 | Score 20 | Level `'new_contributor'` | Boundary test |
| REP-U-10 | Score 21 | Level `'emerging_contributor'` | Boundary test |
| REP-U-11 | `computeReputation({ totalRatings: 0 })` | `{ reputationScore: 0, reputationLevel: 'new_contributor' }` | Zero-rating edge case |
| REP-U-12 | Volume component: `totalRatings=25` | volumeContrib = 20 (capped at 20) | Volume cap |
| REP-U-13 | Volume component: `totalRatings=10` | volumeContrib = 10 | Below cap |

---

### 2.4 sziEngine.js

**Test file:** `backend/tests/sziEngine.test.js`

| Test ID | Input | Expected | Why |
|---------|-------|----------|-----|
| SZCI-U-01 | `computeSZCIScore({ policeStations: { nearestMeters: 0 }, hospitals: { nearestMeters: 0 }, transport: { nearestMeters: 0 }, pharmacies: { nearestMeters: 0 }, stores: { nearestMeters: 0 } })` | `szcScore = 10.0`, `dataCompleteness = 5` | All at 0m → 10/10 each |
| SZCI-U-02 | Police at 500m | `policeScore = max(0, 10 - 500/100) = 5.0` | Distance formula |
| SZCI-U-03 | Hospital at 1000m | `hospitalScore = max(0, 10 - 1000/200) = 5.0` | Distance formula |
| SZCI-U-04 | Transport at 500m | `transportScore = max(0, 10 - 500/50) = 0.0` | Beyond max radius |
| SZCI-U-05 | Police at 1000m | `policeScore = 0.0` | At max radius |
| SZCI-U-06 | `computeSZCIScore` with all `nearestMeters: null` | `{ szcScore: null, dataCompleteness: 0 }` | No data → null |
| SZCI-U-07 | 3 non-null components: police=5, hospital=5, transport=8; pharmacy=null, stores=null | `szcScore = 6.0`, `dataCompleteness = 3` | Partial data average |
| SZCI-U-08 | `computeCompositeScore` with `communityCount=0, szcScore=7.0, communitySTI=null` | `{ compositeScore: 7.0, dataSource: 'szci_only', category: null }` | SZCI-only case |
| SZCI-U-09 | `computeCompositeScore` with `communityCount=10, szcScore=5.0, communitySTI=8.0` | `{ compositeScore: 8.0, dataSource: 'community_only', szcWeight: 0 }` | Threshold reached → SZCI weight = 0 |
| SZCI-U-10 | `computeCompositeScore` with `communityCount=5, szcScore=6.0, communitySTI=8.0` | `szcWeight=0.5, compositeScore = 0.5*6 + 0.5*8 = 7.0` | Blended case |
| SZCI-U-11 | `computeCompositeScore` with both null | `{ compositeScore: null, dataSource: 'none' }` | No data |

---

## 3. Integration Tests — API Endpoints

### 3.1 Authentication Endpoints

**Test file:** `backend/tests/auth.integration.test.js`

| Test ID | Request | Expected | Why |
|---------|---------|----------|-----|
| AUTH-I-01 | POST /api/auth/signup (valid data) | 201, response.user.pseudonym is string | Pseudonym generated |
| AUTH-I-02 | POST /api/auth/signup (valid data) | response JSON has no `email` key at any depth | PII guarantee (P0) |
| AUTH-I-03 | POST /api/auth/signup (valid data) | response JSON has no `name` key at any depth | PII guarantee (P0) |
| AUTH-I-04 | POST /api/auth/signup (duplicate email) | 409 | Duplicate prevention |
| AUTH-I-05 | POST /api/auth/signup twice with same data | Two different pseudonyms generated | Uniqueness |
| AUTH-I-06 | POST /api/auth/login (valid credentials) | 200, response.user.pseudonym present, no email | Login response |
| AUTH-I-07 | POST /api/auth/login (wrong password) | 401 | Auth rejection |
| AUTH-I-08 | GET /api/auth/me (with valid token) | 200, pseudonym present, no email, no name | Authenticated profile |
| AUTH-I-09 | POST /api/auth/signup (password < 6 chars) | 400 | Validation |

---

### 3.2 Ratings Endpoint

**Test file:** `backend/tests/ratings.integration.test.js`

| Test ID | Request | Expected | Why |
|---------|---------|----------|-----|
| RATE-I-01 | POST /api/ratings (minimal, no PoE) | 201, response.data.ecs === 0.3 | Backward compatibility (P0) |
| RATE-I-02 | POST /api/ratings (with full PoE: recent date, matching slot, 4 recall answers) | 201, response.data.ecs ≥ 0.7 | PoE increases ECS |
| RATE-I-03 | POST /api/ratings (visitDate = tomorrow) | 400, error contains "future" | Future date rejected |
| RATE-I-04 | POST /api/ratings (visitDate = 400 days ago) | 400, error contains "year" | Stale date rejected |
| RATE-I-05 | POST /api/ratings (same location+slot, same token, within 6h) | 429 | Deduplication |
| RATE-I-06 | POST /api/ratings (no auth header) | 201 with X-Auth-Token response header | Anon token auto-issued |
| RATE-I-07 | POST /api/ratings (visitTimeSlot = 'invalid_slot') | 400 | Enum validation |
| RATE-I-08 | POST /api/ratings (lighting = 11, out of range) | 400 | Factor range validation |
| RATE-I-09 | After successful rating: ContributionPoE document exists in DB | DB check: ContributionPoE.findOne({ ratingId }) | PoE audit record |
| RATE-I-10 | POST /api/ratings response never contains email/name | JSON depth search | PII safety |

---

### 3.3 SZCI Endpoints

**Test file:** `backend/tests/szci.integration.test.js`

| Test ID | Request | Expected | Why |
|---------|---------|----------|-----|
| SZCI-I-01 | GET /api/szci/:existingLocationId (after SZCI computed) | 200, szcScore field present (null or 0–10) | Endpoint exists |
| SZCI-I-02 | GET /api/szci/:nonExistentId | 404 | Not found |
| SZCI-I-03 | GET /api/locations/:id | response.data.szci is object or null (never throws) | SZCI embedded in location |
| SZCI-I-04 | GET /api/locations/:id/composite | 200, array of 4 slot objects each with `dataSource` field | Composite endpoint |
| SZCI-I-05 | POST /api/szci/:id/refresh (no admin token) | 403 | Admin-only guard |
| SZCI-I-06 | POST /api/szci/:id/refresh (admin token) | 200 or 202 (refresh triggered, response immediate) | Admin refresh |
| SZCI-I-07 | POST /api/ratings (verify SZCI fetch does NOT delay response) | 201 response received in < 500ms even if Overpass is slow | Async guarantee (P0) |

---

### 3.4 Profile Endpoint

**Test file:** `backend/tests/profile.integration.test.js`

| Test ID | Request | Expected | Why |
|---------|---------|----------|-----|
| PROF-I-01 | GET /api/profile/:existingPseudonym | 200 | Exists |
| PROF-I-02 | GET /api/profile/:nonExistentPseudonym | 404 | Not found |
| PROF-I-03 | GET /api/profile/:pseudonym response structure | Has: pseudonym, reputationLevel, reputationLevelLabel, contributionCount, memberSince | Required fields |
| PROF-I-04 | GET /api/profile/:pseudonym response structure | Does NOT have: email, name, _id, reputationScore (raw) | PII exclusion (P0) |
| PROF-I-05 | GET /api/profile/:pseudonym (no auth header) | 200 (no auth required) | Public endpoint |
| PROF-I-06 | memberSince format | Matches `/^\d{4}-\d{2}$/` | Format validation |

---

## 4. Acceptance Criteria Tests (from prd.md §13)

These tests map directly to the acceptance criteria table in prd.md. Every criterion must have a corresponding test.

### 4.1 SZCI Acceptance

| Criterion | Test | Verification Method |
|-----------|------|---------------------|
| Every Bengaluru location in DB has a SZCI score | After M-05 migration: `LocationSZCI.countDocuments()` === `Location.countDocuments()` | DB query |
| SZCI-based display never uses "safe" or "unsafe" | Grep `SZCIBadge.jsx` rendered HTML for banned words | String search |
| SZCI influence = 0% when slot has ≥10 community contributions | `computeCompositeScore` with communityCount=10: szcWeight === 0 | Unit test |
| SZCI UI clearly states data source and rating count | SZCIBadge renders "X community ratings" text | Component test |

### 4.2 PoE Acceptance

| Criterion | Test | Verification Method |
|-----------|------|---------------------|
| Contribution form requires visit date and visit time slot | Submit without visitDate → 400 | Integration test |
| At least 3 recall questions presented before score submission | PoEForm renders 4 RecallQuestion components | Component render test |
| ECS computed and stored with every Rating | Rating.findOne({ ecs: { $exists: false } }) returns null | DB query after test rating |
| ECS value between 0.0 and 1.0 | Assert on 100 rating submissions | Integration test |
| ECS surfaced in TRS update logic | After high-ECS submission: UserTrust.avgECS updates | DB state check |

### 4.3 Pseudonymous Identity Acceptance

| Criterion | Test | Verification Method |
|-----------|------|---------------------|
| Every new account receives unique pseudonymous username | Signup 10 accounts, all pseudonyms distinct | Integration test |
| No API response with public scope contains email or real name | Auth endpoints grep | JSON deep search |
| Public profile returns only required fields | Profile endpoint response key set check | Integration test |

### 4.4 Anti-Gamification Acceptance

| Criterion | Test | Verification Method |
|-----------|------|---------------------|
| No points/coins/badges/streaks/leaderboards | Grep all new source files | Static analysis / grep |

---

## 5. Frontend Component Tests

### 5.1 ConfidenceMeter.jsx

| Test ID | Scenario | Expected |
|---------|----------|----------|
| CM-C-01 | Render with ecs=0.8 | Bar visually at ~80% width |
| CM-C-02 | Render with ecs=0.8 | Text shows "High", not "0.8" |
| CM-C-03 | Render with ecs=0.3 | Text shows "Low" or "Moderate" |
| CM-C-04 | aria-valuenow attribute | Equals Math.round(ecs * 100) |
| CM-C-05 | role attribute | "progressbar" |

### 5.2 SZCIBadge.jsx

| Test ID | Scenario | Expected |
|---------|----------|----------|
| SZCI-C-01 | Render with szcScore=7.5 | Shows "7.5" but not with red/green color |
| SZCI-C-02 | Render with szcScore=null | Shows "Infrastructure data unavailable" |
| SZCI-C-03 | Rendered HTML contains "safe" | FAIL (banned word grep) |
| SZCI-C-04 | Rendered HTML contains "unsafe" | FAIL (banned word grep) |
| SZCI-C-05 | Footer text present | Contains "emergency service accessibility" or similar permitted language |
| SZCI-C-06 | Color classes | No red, no green CSS classes applied to score badge |

### 5.3 PoEForm.jsx

| Test ID | Scenario | Expected |
|---------|----------|----------|
| POE-C-01 | Render step 1 | Date picker and time slot radio visible |
| POE-C-02 | "Next" button at step 1 without date | Disabled or shows validation error |
| POE-C-03 | Complete all 3 steps | onComplete called with { visitDate, visitTimeSlot, recallAnswers } |
| POE-C-04 | Back button at step 2 | Returns to step 1 with data preserved |
| POE-C-05 | Progress indicator | Shows "Step 1 of 3", "Step 2 of 3", "Step 3 of 3" |

---

## 6. Migration Tests

These tests validate the migration scripts work correctly against a test database.

| Test ID | Migration | Test | Expected |
|---------|-----------|------|----------|
| MIG-01 | m03-ecs-backfill | After run: `Rating.countDocuments({ ecs: { $exists: false } })` | 0 |
| MIG-02 | m03-ecs-backfill | All existing Rating docs have ecs=0.3 | DB query |
| MIG-03 | m04-usertrust-backfill | `UserTrust.countDocuments({ avgECS: { $exists: false } })` | 0 |
| MIG-04 | m01-pseudonyms | `User.countDocuments({ pseudonym: null })` | 0 |
| MIG-05 | m01-pseudonyms | All pseudonyms unique: aggregate with $group | 0 duplicates |
| MIG-06 | m05-szci-stubs | `LocationSZCI.countDocuments()` === `Location.countDocuments()` | Equal counts |

---

## 7. Security Tests

| Test ID | Scenario | Expected |
|---------|----------|----------|
| SEC-T-01 | POST /api/auth/signup response body (JSON.stringify) does not contain user's email | String search on response | No match |
| SEC-T-02 | GET /api/profile/:username response body does not contain email | String search | No match |
| SEC-T-03 | GET /api/auth/me response body does not contain raw password | String search | No match |
| SEC-T-04 | POST /api/szci/:id/refresh without admin token | 403 | Auth guard works |
| SEC-T-05 | POST /api/ratings with client-provided ecs value | Server ignores it; uses computed ECS | Server-side ECS |
| SEC-T-06 | POST /api/ratings 21st time within 1 hour | 429 | Rate limit enforced |

---

## 8. Test Execution Order

```
Phase 1 validation:
  → Schema validation tests (Jest model instantiation)

Phase 2 validation:
  → PSN-U-01 to PSN-U-07 (pseudonymGenerator)
  → AUTH-I-01 to AUTH-I-09 (auth endpoints)

Phase 3 validation:
  → POE-U-01 to POE-U-22 (poeEngine)
  → RATE-I-01 to RATE-I-10 (ratings endpoint)

Phase 4 validation:
  → REP-U-01 to REP-U-13 (reputationEngine)
  → TRS update assertions (avgECS, reputationScore after submission)

Phase 5 validation:
  → SZCI-U-01 to SZCI-U-11 (sziEngine)
  → SZCI-I-01 to SZCI-I-07 (SZCI endpoints)

Phase 6 validation:
  → PROF-I-01 to PROF-I-06 (profile endpoint)

Phase 7 validation:
  → CM-C-01 to CM-C-05 (ConfidenceMeter)
  → SZCI-C-01 to SZCI-C-06 (SZCIBadge)
  → POE-C-01 to POE-C-05 (PoEForm)

Phase 8 validation:
  → MIG-01 to MIG-06 (migration tests)

Full suite:
  → Acceptance criteria (§4)
  → Security tests (§7)
```

---

## 9. Test Environment Setup

```bash
# Required environment variables for test runs:
MONGO_URI=mongodb://localhost:27017/shetrust_test  # separate test DB
JWT_SECRET=test_secret_not_for_production
SZCI_DATA_SOURCE=mock   # Use mock data fetcher in tests — do NOT call real Overpass API
SZCI_COMMUNITY_THRESHOLD=10
GEMINI_API_KEY=         # NLP can be mocked in test environment

# Before each test suite:
await mongoose.connect(process.env.MONGO_URI)
await mongoose.connection.dropDatabase()  # clean slate

# After each test suite:
await mongoose.disconnect()
```

**Mock Requirements:**
- `sziDataFetcher.fetchSZCIData` — must be mockable to return fixture data
- `nlpAnalyser.analyseComment` — must be mockable to return null (skip Gemini calls in tests)
- `User.exists` in pseudonymGenerator — must be mockable for collision testing

---

## 10. Continuous Integration Checklist

Before any code can be merged to main:

- [ ] All unit tests pass (`npm test`)
- [ ] All integration tests pass (requires test MongoDB)
- [ ] Security test SEC-T-01 (no email in signup response) passes
- [ ] Security test SEC-T-05 (ECS is server-side) passes
- [ ] SZCIBadge banned-word grep passes
- [ ] No new `TODO: Agent ambiguity` comments without paired GitHub issue
