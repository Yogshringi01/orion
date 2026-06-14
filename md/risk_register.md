# File: risk_register.md
# SheTrust — Risk Register
**Version:** 3.0 | **Authority:** Supporting reference. Documents known risks across product, technical, privacy, and operational domains. Used by agents to make conservative decisions when encountering ambiguous situations.
**Cross-references:** prd.md §10 (Product Principles), agent_rules.md §5 (Decision-Making Protocol), decisions.md (ADR rationale), trd.md §7 (Security Requirements)

> **AGENT INSTRUCTION:** Before making any architectural decision not explicitly covered in other documents, consult this register. If a proposed action would increase the likelihood or impact of any risk rated HIGH or CRITICAL, do NOT proceed. Log the ambiguity with a `// TODO: Agent ambiguity` comment and escalate.

---

## Risk Rating Scale

| Likelihood | Impact | Rating |
|-----------|--------|--------|
| Low × Low | → | LOW |
| Low × High | → | MEDIUM |
| High × Low | → | MEDIUM |
| High × High | → | HIGH |
| Any × Critical Impact | → | CRITICAL |

---

## 1. Privacy Risks

### RISK-P-01: Email Exposure in API Response
**Category:** Privacy  
**Likelihood:** Medium (common mistake in serialization)  
**Impact:** Critical (violates women's safety — doxxing vector)  
**Rating:** CRITICAL

**Description:** If `email` or `name` fields are accidentally included in a public API response (signup, login, profile, location), a woman's real identity is exposed alongside her safety-related contributions and location activity.

**Controls in place:**
- `toSafeObject()` method on User model strips email and name
- `toPublicProfile()` method returns only 5 safe fields
- RULE A-01 in agent_rules.md mandates verification before marking any user endpoint complete
- SEC-T-01 security test: JSON deep search for `email` in signup response

**Residual risk:** An agent adding a new endpoint that returns User data without using `toSafeObject()`.

**Mitigation for agents:** Every endpoint that touches the User model MUST call `toSafeObject()` or `toPublicProfile()`. Before marking any user-related task complete, search the response JSON for `email`, `name`, `password`, `anonTokenHash`.

---

### RISK-P-02: Raw JWT Token Stored in Database
**Category:** Privacy / Security  
**Likelihood:** Low (existing pattern is correct; SHA-256 hashing in auth.js)  
**Impact:** Critical (token theft enables full account takeover)  
**Rating:** HIGH

**Description:** If a new code path stores a raw JWT token in MongoDB instead of its SHA-256 hash, an attacker with database read access could impersonate any contributor.

**Controls in place:**
- RULE A-08 in agent_rules.md: raw tokens NEVER written to MongoDB
- Hashing occurs only in `middleware/auth.js` — not in route handlers or services
- `tokenHash` field in UserTrust, `anonTokenHash` in User, `userToken` in Rating all store SHA-256 hashes

**Residual risk:** A new service or route that stores `req.headers.authorization` directly.

**Mitigation for agents:** When writing code that references a JWT token, always use `req.userToken` (already hashed by middleware) rather than the raw `Authorization` header value.

---

### RISK-P-03: Location-Level PII Aggregation
**Category:** Privacy  
**Likelihood:** Low  
**Impact:** High (location history enables stalking)  
**Rating:** HIGH

**Description:** If individual user rating history is made queryable by location (e.g., "show me all ratings from user X"), it becomes possible to reconstruct a woman's daily movement pattern.

**Controls in place:**
- Ratings are only queryable by `locationId` (aggregated), not by `userToken` in public APIs
- Public profile endpoint returns only `contributionCount` (a number), never a list of locations rated
- `recallAnswers` and `visitDate` are stored but never returned in public API responses

**Residual risk:** A future feature request for "my rating history" page. Must be implemented as authenticated-only, user-owns-data access pattern, never as a public endpoint.

**Mitigation for agents:** Never create an endpoint that returns a list of locations rated by a specific user token without authentication and ownership verification.

---

### RISK-P-04: ECS Breakdown Reveals Visit Patterns
**Category:** Privacy  
**Likelihood:** Low  
**Impact:** Medium  
**Rating:** LOW

**Description:** The `ecsBreakdown` sub-document stored on Rating contains `visitDate` and recall answer details. If this is accidentally included in a public rating response, visit timing data could be used to infer routine.

**Controls in place:**
- Rating GET endpoints return only aggregated STI data, not individual ratings
- `visitDate` and `recallAnswers` are excluded from all public API contracts (backend_schema.md §Part 7)

**Mitigation for agents:** When adding GET endpoints for ratings, only expose aggregated fields (rawSTI, timeSlot, createdAt), never ecs breakdown or recall answers.

---

## 2. Data Integrity Risks

### RISK-D-01: ECS Gaming via Visit Date Manipulation
**Category:** Data Integrity  
**Likelihood:** Medium (motivated bad actors)  
**Impact:** High (inflated ECS → inflated TRS → distorted STI)  
**Rating:** HIGH

**Description:** A user submits a very recent `visitDate` without having visited, claiming a high `dateScore`. Since ECS cannot verify physical presence, this could systematically inflate TRS for a bad-actor account.

**Controls in place:**
- ECS is computed server-side (RULE A-03) — client cannot inject ECS values
- `visitDate` is validated: not in future, not older than 1 year
- narrativeScore is intentionally capped at 0.3 (ADR-013) to prevent text-based gaming
- TRS still requires consensus agreement — a high-ECS bad actor who disagrees with community is still flagged
- `isFlagged` mechanism removes ratings from STI when TRS < 0.3 after 5+ ratings

**Residual risk:** A coordinated attack where 10+ accounts submit ratings with fabricated visit dates that agree with each other. This bypasses both ECS and consensus detection.

**Mitigation:** TRS consensus check (`consensusSTI` vs `rawSTI`) remains the primary defense. ECS is a multiplier, not a replacement. The 6-hour deduplication window and rate limit (20/hour) constrain attack velocity.

---

### RISK-D-02: SZCI Conflated with Safety Score in UI
**Category:** Data Integrity / User Harm  
**Likelihood:** Medium (natural language intuition associates infrastructure with safety)  
**Impact:** Critical (user enters unsafe area based on SZCI score)  
**Rating:** CRITICAL

**Description:** A user sees a high SZCI score and interprets it as "this place is safe," enters the area, and experiences harm. SZCI measures infrastructure proximity, not community-reported safety.

**Controls in place:**
- ADR-001: SZCI is never called a safety score — non-negotiable
- RULE A-02: agent must grep `SZCIBadge.jsx` for banned words before marking task complete
- Forbidden Terms Reference in glossary.md
- `dataSource = 'szci_only'` disables safety category (`category = null`)
- SZCIBadge footer: "This reflects emergency service accessibility, not safety"

**Residual risk:** A future agent modifying SZCIBadge or adding a new component that surfaces SZCI data without reading the forbidden terms reference.

**Mitigation for agents:** Before rendering any SZCI value, check: does the surrounding text use any word from the forbidden terms list? If yes, reject and rewrite.

---

### RISK-D-03: STIHistory Modification
**Category:** Data Integrity  
**Likelihood:** Low (file is frozen)  
**Impact:** High (historical trend data corruption is irreversible)  
**Rating:** MEDIUM

**Description:** An agent inadvertently modifies `STIHistory.js` (frozen model), breaking historical snapshots or trend chart data.

**Controls in place:**
- `STIHistory.js` is listed as FROZEN in repo_map.md
- agent_rules.md §2 lists it in the MUST NOT modify list
- No v3.0 task references this file

**Mitigation for agents:** Before touching any file in `backend/models/`, cross-check with repo_map.md STATUS column. Never modify a FROZEN file.

---

### RISK-D-04: Composite Score Formula Drift
**Category:** Data Integrity  
**Likelihood:** Low  
**Impact:** High (SZCI weight behaves incorrectly → wrong score display)  
**Rating:** MEDIUM

**Description:** The SZCI weight decay formula (`szcWeight = max(0, 1 - count/THRESHOLD)`) is implemented inconsistently across `sziEngine.js` (backend) and frontend display logic, producing different scores.

**Controls in place:**
- `computeCompositeScore()` is backend-only — never recomputed on frontend
- Frontend receives the pre-computed composite score from GET /api/locations/:id/composite
- algorithms.md §7 is the single source of truth for the formula

**Mitigation for agents:** Composite score computation must only exist in `sziEngine.js`. Any frontend display of a "blended" score must come from the API, never re-computed client-side.

---

### RISK-D-05: Pseudonym Collision Under Load
**Category:** Data Integrity  
**Likelihood:** Low (sparse index + retry logic)  
**Impact:** Medium (signup failure or duplicate usernames)  
**Rating:** LOW

**Description:** During high-concurrency signup (e.g., viral moment), two concurrent signup requests both generate the same pseudonym candidate, both check `User.exists()` and get `false`, then both attempt to save — one fails on the unique index.

**Controls in place:**
- MongoDB unique sparse index on `pseudonym` field prevents actual duplicates
- `pseudonymGenerator.js` has 5 retry attempts with different random values
- Signup failure on pseudonym collision returns 500 → client can retry
- Word list of 50×50×90 = 225,000 combinations reduces collision probability

**Residual risk:** Very high concurrent load (>1000 simultaneous signups) could exhaust retry budget for some requests.

**Mitigation:** The unique index is the final guard. A failed pseudonym assignment results in a 500 error that the user can retry. The word lists should be expanded if usage scales significantly. Log warnings when retries > 3.

---

## 3. Operational Risks

### RISK-O-01: Overpass API Downtime Blocking SZCI
**Category:** Operational  
**Likelihood:** Medium (Overpass has occasional maintenance windows)  
**Impact:** Medium (SZCI data becomes stale; cold-start problem partially returns)  
**Rating:** MEDIUM

**Description:** The Overpass API (OpenStreetMap) goes down during a scheduled SZCI refresh, causing all locations to have stale or null SZCI data.

**Controls in place:**
- ADR-005: SZCI refresh is always async — Overpass failure never blocks rating submission
- `refreshError` and `refreshAttempts` fields track failure state
- Retry logic with backoff (6h → 12h → 24h) in `sziEngine.refreshSZCI()`
- `runScheduledRefresh()` processes only stale locations — successful refreshes are not retried
- Google Places API available as fallback (`SZCI_DATA_SOURCE=google`)

**Mitigation for agents:** Never `await` Overpass calls in a request handler. Always wrap in try/catch with graceful degradation. Stale SZCI data shows last-known score — this is acceptable per product principle "Infrastructure is not safety."

---

### RISK-O-02: Scheduled SZCI Refresh Overloading Overpass
**Category:** Operational  
**Likelihood:** Low (current scale = 35 locations)  
**Impact:** Low (Overpass rate-limits, refreshes queue up)  
**Rating:** LOW

**Description:** At scale (1000+ locations), the 48-hour batch refresh makes ~1000 Overpass queries per run, potentially hitting the public endpoint's rate limit.

**Controls in place:**
- Batch size of 10 locations with 5-second inter-batch delay
- At current scale (35 locations): 4 batches × 5s = 20s total — well within limits
- ADR-007: Google Places API available as higher-quality, paid alternative for scale

**Mitigation:** At 100+ locations, switch `SZCI_DATA_SOURCE=google` or deploy a private Overpass instance. This is a future concern, not a v3.0 blocker.

---

### RISK-O-03: WebSocket Connection Loss During Rating Submission
**Category:** Operational  
**Likelihood:** Medium (mobile network instability)  
**Impact:** Low (rating is saved; only real-time map update is missed)  
**Rating:** LOW

**Description:** A user submits a rating, the socket emit for `heatmap-update` fails because the Socket.io connection is broken, and nearby map viewers don't see the update until they refresh.

**Controls in place:**
- Socket emit is non-fatal: wrapped in try/catch in stiEngine.js
- Rating is saved and 201 returned regardless of socket state
- Map consumers fetch fresh data on page load/refresh
- decisions.md ADR-015: Socket.io is the existing pattern; no change in v3.0

**Mitigation for agents:** When implementing `stiEngine.js` socket emit, always wrap in try/catch and log failure rather than propagating to the request.

---

### RISK-O-04: NLP Analysis Failure Rate
**Category:** Operational  
**Likelihood:** Medium (Gemini API quotas, network issues)  
**Impact:** Low (comment goes unanalysed; tags and incidentType stay null)  
**Rating:** LOW

**Description:** Gemini 2.5 Flash API returns an error or timeout during NLP analysis of a rating comment.

**Controls in place:**
- NLP is non-fatal: wrapped in try/catch in nlpAnalyser.js (frozen file, unchanged in v3.0)
- Rating saves with `nlpAnalysis: null` when NLP fails
- STI computation does not depend on NLP output

**Mitigation for agents:** Do not add NLP dependencies to any new code path. NLP is supplementary to the trust system, not foundational.

---

### RISK-O-05: Migration Running Against Production Without Backup
**Category:** Operational  
**Likelihood:** Low (documentation exists; human error)  
**Impact:** Critical (irreversible data loss)  
**Rating:** HIGH

**Description:** An operator runs migration scripts against the production MongoDB URI without taking a snapshot first, and a script has an unexpected bug.

**Controls in place:**
- Pre-migration checklist in migration_strategy.md requires backup confirmation
- All scripts are idempotent (re-runnable)
- M-03, M-04, M-02 are purely additive (low risk even without backup)
- M-01 is medium risk (pseudonym assignment is irreversible without restore)
- M-05 creates new documents (can be rolled back with deleteMany)

**Mitigation:** Enforce the pre-migration checklist. Run against a test database copy first. M-01 is the only migration where a production backup is strongly recommended before execution.

---

## 4. Security Risks

### RISK-S-01: ECS Value Injected by Client
**Category:** Security  
**Likelihood:** Low (clear server-side requirement; agents are instructed)  
**Impact:** High (inflated ECS inflates TRS, distorts STI)  
**Rating:** HIGH

**Description:** A client POSTs a rating with a hand-crafted `ecs: 0.99` field in the request body, and a careless implementation sets `rating.ecs = req.body.ecs` before calling `computeECS()`.

**Controls in place:**
- RULE A-03: ECS must be computed in poeEngine.js server-side only
- The Rating model validates `ecs` range (0–1) but can't reject a client-provided value
- SEC-T-05 security test explicitly tests this scenario

**Mitigation for agents:** In `ratings.js`, always compute ECS via `const { ecs, ecsBreakdown } = computeECS(...)` AFTER reading the request body, and NEVER copy `req.body.ecs` to the Rating document. The sequence must be: read PoE fields → compute ECS → assign to rating.

---

### RISK-S-02: Pseudonym Chosen by User
**Category:** Security / Privacy  
**Likelihood:** Low (no API field accepts it; UI doesn't expose it)  
**Impact:** Medium (user might choose identifying name, defeating pseudonymity)  
**Rating:** MEDIUM

**Description:** A user discovers they can POST `{ pseudonym: 'MyRealName' }` to `/api/auth/signup` or an update endpoint, setting their own pseudonym.

**Controls in place:**
- RULE A-04: No code path allows user to set pseudonym
- Signup handler sets `user.pseudonym = await generatePseudonym()` — ignores any `pseudonym` in request body
- No PUT /api/auth/profile or settings endpoint allows pseudonym update (Signup.jsx is frozen)
- ADR-003: pseudonyms are irrevocable

**Mitigation for agents:** When writing the signup handler, explicitly do NOT destructure `pseudonym` from `req.body`. If `req.body.pseudonym` arrives, silently ignore it.

---

### RISK-S-03: SZCI Admin Endpoint Exposed Without Auth
**Category:** Security  
**Likelihood:** Low (standard middleware pattern)  
**Impact:** Medium (any user triggers SZCI refresh, causing Overpass hammering)  
**Rating:** MEDIUM

**Description:** The `POST /api/szci/:id/refresh` endpoint is created without admin role middleware, allowing any user to trigger SZCI fetches at will.

**Controls in place:**
- backend_schema.md §Part 4.4 specifies admin-only for POST /api/szci/:id/refresh
- architecture.md §10 (Security Boundaries) lists this as ADMIN ONLY
- Testing: SZCI-I-05 test verifies 403 without admin token

**Mitigation for agents:** When creating `szci.js` route for POST /refresh, apply the same admin role middleware used in `/api/admin/*` routes. Test with a non-admin token to confirm 403.

---

### RISK-S-04: CORS Relaxation in New Routes
**Category:** Security  
**Likelihood:** Low  
**Impact:** Medium (cross-origin attack surface expansion)  
**Rating:** LOW

**Description:** A new route is added without inheriting the existing CORS configuration, or an agent modifies server.js CORS settings to be more permissive.

**Controls in place:**
- trd.md SEC-08: CORS must not be relaxed
- CORS is configured globally in `server.js` — new routes automatically inherit it
- `FRONTEND_URL` env var controls the allowed origin

**Mitigation for agents:** Do not add route-level CORS overrides. Do not add `*` to CORS origins. CORS is global middleware in server.js — leave it alone.

---

### RISK-S-05: Rate Limit Weakened on Ratings Endpoint
**Category:** Security  
**Likelihood:** Low  
**Impact:** High (coordinated rating brigading becomes feasible)  
**Rating:** MEDIUM

**Description:** An agent modifies the rate limit on `POST /api/ratings` from 20/hour to a higher value (e.g., to fix a test failure), making it easier to flood a location with fabricated ratings.

**Controls in place:**
- trd.md §4.3: ratings endpoint rate limit is 20 submissions/hour — do not change
- RULE A-06: backward compatibility; rate limit is an existing security control
- agent_rules.md §2: ratings.js is MODIFY (not FREE FORM) — only specific additions allowed

**Mitigation for agents:** Do not touch the rate-limit middleware configuration in ratings.js. If a test fails due to rate limits, mock the rate limiter in the test environment rather than changing the limit.

---

## 5. Product Risks

### RISK-PR-01: Gamification Creep
**Category:** Product  
**Likelihood:** Medium (natural instinct to reward contribution)  
**Impact:** Medium (perverse incentives distort community data quality)  
**Rating:** MEDIUM

**Description:** A feature request or agent decision introduces a points system, badge, streak counter, or leaderboard "to encourage contributions," violating ADR-004 and FR-REP-03.

**Controls in place:**
- RULE A-05: Static grep verification for gamification terms
- ADR-004: Decided and non-negotiable
- prd.md FR-REP-03, FR-REP-04

**Mitigation for agents:** Before adding any contribution incentive mechanic, check: does this involve points, coins, badges (visual medals), streaks, referral rewards, or leaderboards? If yes, reject entirely. Reputation is a trust estimation tool, not a game.

---

### RISK-PR-02: SZCI Refresh Lag Creates Misleading Data
**Category:** Product  
**Likelihood:** Medium (48h cycle is long)  
**Impact:** Low (infrastructure data changes slowly)  
**Rating:** LOW

**Description:** A new police station opens 50m from a location, but SZCI won't reflect this for up to 48 hours. A user sees an old SZCI score.

**Assessment:** Acceptable. Infrastructure changes (police station openings, hospital closures) are infrequent and slow. The 48-hour cycle is appropriate for this data type. Community STI (which reflects current conditions) takes precedence at ≥10 ratings. This risk is acknowledged and accepted.

---

### RISK-PR-03: PoE Flow Abandonment
**Category:** Product  
**Likelihood:** Medium (more friction = more drop-off)  
**Impact:** Medium (lower contribution volume)  
**Rating:** MEDIUM

**Description:** The 4-step PoE contribution flow (location → date/time → recall → rating factors) causes significant drop-off because it takes longer than the 90-second target (prd.md NFR, principle #10).

**Controls in place:**
- prd.md NFR: end-to-end contribution flow must complete in ≤90 seconds
- All recall questions are optional (except visitDate and visitTimeSlot)
- ECS degrades gracefully for minimal PoE — backward compatibility preserved
- PoEForm.jsx shows step progress ("Step 2 of 3") to manage user expectations

**Mitigation:** Monitor contribution flow completion rate (target: ≥70% per prd.md §12). If drop-off is high, reduce required fields — but do not eliminate visitDate/visitTimeSlot as those are P0 per FR-POE-01.

---

### RISK-PR-04: Cold Start Solved by SZCI Perceived as Safety Score
**Category:** Product  
**Likelihood:** Medium (design must fight natural perception)  
**Impact:** Critical (see RISK-D-02)  
**Rating:** CRITICAL

**Description:** The cold start problem is solved (map is no longer empty) but at the cost of users treating SZCI as a safety guarantee. This is the same risk as RISK-D-02 approached from a product perspective.

**Assessment:** This is the highest product risk in v3.0. The solution to cold start must not create a new, worse problem (false safety assurance). Every SZCI touchpoint must reinforce the infrastructure-not-safety distinction.

**Controls:** See RISK-D-02. Additional control: acceptance criteria in prd.md §13 includes explicit SZCI language ban test.

---

## 6. Dependency Risks

### RISK-DEP-01: OpenStreetMap Data Quality for Indian Cities
**Category:** Dependency  
**Likelihood:** High (OSM coverage varies by city area)  
**Impact:** Medium (some SZCI components return null; lower dataCompleteness)  
**Rating:** MEDIUM

**Description:** OpenStreetMap coverage for Bengaluru is incomplete in some areas — particularly for smaller clinics, pharmacies, and 24h stores. This means many SZCI records will have `dataCompleteness < 5`.

**Assessment:** Accepted and expected. The SZCI formula handles null components by averaging only non-null scores. `dataCompleteness` is surfaced in the UI ("X/5 data sources"). The system degrades gracefully.

**Mitigation:** Google Places API fallback provides better coverage for Indian locations. Enable via `SZCI_DATA_SOURCE=google` when OSM quality is insufficient. This is an operator decision, not a code change.

---

### RISK-DEP-02: Gemini API Key Expiry
**Category:** Dependency  
**Likelihood:** Low (existing system handles this; no change in v3.0)  
**Impact:** Low (NLP analysis stops; rating still saves with null nlpAnalysis)  
**Rating:** LOW

**Description:** The Gemini API key expires or is revoked, causing NLP analysis to fail silently.

**Assessment:** NLP is non-fatal in both v2.1.0 and v3.0. No change needed. Monitor for error log spikes on `nlpAnalyser.js`.

---

### RISK-DEP-03: MongoDB Atlas Tier Limits
**Category:** Dependency  
**Likelihood:** Low (35 locations, moderate usage)  
**Impact:** Medium (storage or connection limits cause query failures)  
**Rating:** LOW

**Description:** Adding two new collections (LocationSZCI, ContributionPoE) and new fields to existing documents increases storage requirements. A free-tier MongoDB Atlas cluster may hit limits.

**Assessment:** The two new collections at current scale (35 locations, ~500 users, ~5,000 ratings) add minimal storage. ContributionPoE is linked 1:1 to Rating — it doubles the rating collection footprint roughly. LocationSZCI has 35 documents, each ~2KB. Total new storage: ~10MB. Free tier (512MB) is not impacted.

**Mitigation:** Monitor Atlas storage metrics. Scale to M10 cluster if storage approaches 80% of allocation.

---

## 7. Risk Summary Table

| Risk ID | Description | Rating | Owner | Status |
|---------|-------------|--------|-------|--------|
| RISK-P-01 | Email exposed in API response | CRITICAL | All agents | Active control |
| RISK-P-02 | Raw JWT token stored in DB | HIGH | All agents | Active control |
| RISK-P-03 | Location history aggregation | HIGH | Future feature owners | Monitoring |
| RISK-P-04 | ECS breakdown reveals visit patterns | LOW | ratings.js owner | Active control |
| RISK-D-01 | ECS gaming via fabricated visit date | HIGH | poeEngine + TRS | Active control |
| RISK-D-02 | SZCI conflated with safety score | CRITICAL | All agents + design | Active control |
| RISK-D-03 | STIHistory modification | MEDIUM | All agents | Active control |
| RISK-D-04 | Composite score formula drift | MEDIUM | sziEngine.js owner | Active control |
| RISK-D-05 | Pseudonym collision under load | LOW | pseudonymGenerator | Active control |
| RISK-O-01 | Overpass API downtime | MEDIUM | sziEngine | Active control |
| RISK-O-02 | Overpass rate limit at scale | LOW | sziDataFetcher | Monitoring |
| RISK-O-03 | WebSocket loss during submission | LOW | stiEngine | Active control |
| RISK-O-04 | NLP failure rate | LOW | nlpAnalyser | Active control |
| RISK-O-05 | Migration without backup | HIGH | Operator | Process control |
| RISK-S-01 | ECS injected by client | HIGH | ratings.js | Active control |
| RISK-S-02 | Pseudonym chosen by user | MEDIUM | auth.js | Active control |
| RISK-S-03 | SZCI admin endpoint unprotected | MEDIUM | szci.js | Active control |
| RISK-S-04 | CORS relaxation | LOW | server.js | Active control |
| RISK-S-05 | Rate limit weakened | MEDIUM | ratings.js | Active control |
| RISK-PR-01 | Gamification creep | MEDIUM | All agents | Active control |
| RISK-PR-02 | SZCI refresh lag | LOW | Accepted | Accepted |
| RISK-PR-03 | PoE flow abandonment | MEDIUM | UX + PM | Monitoring |
| RISK-PR-04 | SZCI perceived as safety score | CRITICAL | Design + agents | Active control |
| RISK-DEP-01 | OSM data quality | MEDIUM | Operator | Accepted |
| RISK-DEP-02 | Gemini API key expiry | LOW | Operator | Monitoring |
| RISK-DEP-03 | MongoDB tier limits | LOW | Operator | Monitoring |

---

## 8. Decision Rules Derived from Risks

When an agent encounters a situation not explicitly covered elsewhere and there is no clear right answer, these rules apply — derived directly from the risk profile:

1. **Prefer null over fabricated score** — If a score cannot be computed (SZCI, ECS, TRS), return null rather than a default that might be misinterpreted as a valid score. *(Derived from RISK-D-02, RISK-D-04)*

2. **Prefer async over sync for external APIs** — Any call to Overpass, Gemini, or Google Places must be async and non-blocking. Never await external APIs in request handlers. *(Derived from RISK-O-01, RISK-O-04)*

3. **Prefer 404 over partial data for missing resources** — If a required resource (location, user, SZCI record) is not found, return 404 rather than an empty object that might be treated as valid. *(Derived from agent_rules.md §5 conservative defaults)*

4. **Prefer explicit over implicit for privacy fields** — Never rely on "the field just won't be there" as a privacy control. Explicitly delete or exclude private fields in every response serializer. *(Derived from RISK-P-01)*

5. **Prefer server-side over client-side for trust inputs** — ECS, TRS, reputation score: always computed on server, never accepted from client. *(Derived from RISK-S-01)*

6. **Prefer additive schema changes over destructive ones** — New fields with defaults. Never rename or remove existing fields in v3.0. *(Derived from RISK-D-03, ADR-006)*

7. **Prefer explicit language rejection over implicit filtering** — The SZCI forbidden words list is a hard block, not a suggestion. A grep that finds "safe" in SZCIBadge.jsx is a P0 bug regardless of context. *(Derived from RISK-D-02, RISK-PR-04)*
