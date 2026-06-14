# File: agent_rules.md
# SheTrust — Agent Execution Rules
**Version:** 3.0 | **Authority:** Operational overlay — applies to all coding agents.
**Cross-references:** All other documents. This file governs HOW agents consume them.

---

## 1. Document Authority Hierarchy

When documents conflict, the higher-ranked document wins. No exceptions.

```
Rank 1 (Highest) — prd.md
  Product requirements, privacy rules, product principles.
  If any other document contradicts a prd.md requirement, follow prd.md.

Rank 2 — trd.md
  Technical constraints, architecture decisions, security requirements.
  If backend_schema.md proposes an approach violating trd.md: follow trd.md.

Rank 3 — backend_schema.md
  All data models, API contracts, field definitions.
  Authoritative on: field names, types, validation rules, response envelopes.

Rank 4 — app_flow.md
  All user-facing behaviors and system behaviors.
  Authoritative on: step sequences, edge cases, error messages, UI state.

Rank 5 — implementation_plan.md
  Phase order, file modifications, validation checklists.
  Authoritative on: execution sequence and phase dependencies.

Rank 6 (Lowest) — tasks.md
  Granular subtask breakdown.
  Authoritative on: subtask-level implementation details within each task.
```

**Conflict resolution example:**
- tasks.md says ECS formula uses weight 0.40 for dateScore
- algorithms.md says weight is 0.35
- algorithms.md is not in the hierarchy above → defer to backend_schema.md poeEngine spec → use 0.35

---

## 2. File Ownership and Modification Boundaries

### Files an agent MAY modify (with justification from tasks.md):
```
backend/models/User.js
backend/models/Rating.js
backend/models/UserTrust.js
backend/routes/auth.js
backend/routes/locations.js
backend/routes/ratings.js
backend/utils/stiEngine.js
frontend/src/utils/api.js
frontend/src/context/AuthContext.jsx
frontend/src/pages/Home.jsx
frontend/src/pages/Map.jsx
frontend/src/pages/Location.jsx
frontend/src/App.jsx
```

### Files an agent MUST NOT modify:
```
backend/models/STIHistory.js          — Frozen. No changes permitted.
backend/routes/chat.js                — Out of scope for v3.0.
backend/routes/survey.js             — Out of scope for v3.0.
backend/routes/admin.js              — Out of scope for v3.0.
backend/routes/notifications.js      — Out of scope for v3.0.
backend/routes/incidents.js          — Out of scope for v3.0.
backend/utils/stiWeights.js          — Frozen. Algorithm unchanged.
backend/utils/regression.js          — Frozen. Algorithm unchanged.
backend/utils/nlpAnalyser.js         — Frozen. Gemini integration unchanged.
frontend/src/components/STIBadge.jsx — Frozen. Existing STI display unchanged.
frontend/src/components/STISection.jsx — Frozen.
frontend/src/utils/helpers.js        — Frozen. Existing helper utilities unchanged.
frontend/src/pages/Login.jsx         — Frozen. Login UI unchanged.
frontend/src/pages/Signup.jsx        — Frozen. Signup UI visual unchanged (backend behavior updated).
```

### Files an agent MUST CREATE (new files only):
```
backend/models/LocationSZCI.js
backend/models/ContributionPoE.js
backend/services/sziEngine.js
backend/services/sziDataFetcher.js
backend/services/poeEngine.js
backend/services/pseudonymGenerator.js
backend/services/reputationEngine.js
backend/routes/szci.js
backend/routes/profile.js
backend/utils/pseudonymWordLists.js
backend/utils/migrations/m01-pseudonyms.js
backend/utils/migrations/m02-reputation.js
backend/utils/migrations/m03-ecs-backfill.js
backend/utils/migrations/m04-usertrust-backfill.js
backend/utils/migrations/m05-szci-stubs.js
frontend/src/components/SZCIBadge.jsx
frontend/src/components/PoEForm.jsx
frontend/src/components/RecallQuestion.jsx
frontend/src/components/ConfidenceMeter.jsx
frontend/src/components/PublicProfile.jsx
frontend/src/pages/Profile.jsx
frontend/src/utils/poeHelpers.js
```

---

## 3. Absolute Rules (Cannot Be Overridden by Any Task)

These rules are derived from prd.md and cannot be softened by any lower-ranked document or agent reasoning:

### RULE A-01: No PII in Public API Responses
Any endpoint accessible without admin role MUST NOT return:
- `email`
- `name`
- `anonTokenHash`
- `pushSubscription`
- Raw anon JWT token
- GPS coordinates at user level (only aggregated)

**Verification:** Before completing any auth or user endpoint task, agent MUST confirm the response JSON contains none of the above fields.

### RULE A-02: SZCI Is Never a Safety Score
Any component, endpoint, or text that surfaces SZCI data MUST NOT use the words:
- "safe" / "safety" / "safer"
- "unsafe" / "dangerous" / "risk" / "risky"
- "security" (as in personal security)

Permitted language: "Infrastructure support", "Emergency readiness", "Area accessibility", "Infrastructure readiness"

**Verification:** Agent MUST grep the SZCIBadge.jsx component for the banned words before marking task complete.

### RULE A-03: ECS Is Computed Server-Side Only
ECS MUST be computed in `backend/services/poeEngine.js` and set on the Rating before save. The frontend MUST NOT compute or override ECS. The frontend only displays the ECS value returned in the API response.

### RULE A-04: Pseudonyms Are System-Generated
No code path may allow a user to set their own pseudonym. The only way a User document gets a pseudonym is via `pseudonymGenerator.js` called from `auth.js` signup.

### RULE A-05: No Gamification
No new code may introduce points, coins, badges (visual medals), streaks, referral bonuses, leaderboards, or competitive rankings. Reputation is a trust estimation tool — not a game.

**Verification:** Search any new component for: "points", "coins", "badge" (in competitive sense), "streak", "leaderboard", "rank #".

### RULE A-06: Backward Compatibility
Existing API consumers must not break. Specifically:
- POST /api/ratings without PoE fields MUST still return 201
- GET /api/locations without SZCI MUST still return valid location data
- JWT auth tokens issued before v3.0 MUST still be accepted

### RULE A-07: SZCI Refresh Is Never Synchronous With Rating Submission
`sziEngine.refreshSZCI()` must always be called via `scheduleRefresh()` (setImmediate wrapper), never with `await` in a request handler.

### RULE A-08: Raw Tokens Are Never Stored
The raw JWT (anon or user) is NEVER written to MongoDB. Only `SHA-256(token)` is stored (as `tokenHash` in UserTrust, `anonTokenHash` in User, `userToken` in Rating).

---

## 4. Parallel Development Rules

The following tasks CAN run in parallel (different agents / branches):

**Parallel Group A (Phase 1 — Schema only, no code logic):**
- Task 1.1.1.x (User field additions)
- Task 1.2.1.x (Rating field additions)
- Task 1.3.1.x (UserTrust field additions)
- Task 1.4.1 (LocationSZCI model creation)
- Task 1.5.1 (ContributionPoE model creation)

**Parallel Group B (Phase 2 utilities, after Phase 1):**
- Task 2.1.1 (Word lists)
- No other task depends on word lists at this point

**Parallel Group C (Phase 5 + Phase 6, after Phase 1):**
- Task 5.1.1 (Data fetcher — pure utility, no DB deps)
- Task 6.1.1 (Profile route — only needs User model from Phase 1)

**Parallel Group D (Phase 7 — all frontend tasks):**
- Task 7.1.1, 7.1.2 (API client + poeHelpers)
- Tasks 8.1.1 through 8.1.5 (all new components)
- These depend only on Phase 1–6 backend being complete

**Sequential dependencies that CANNOT be parallelized:**
```
Phase 1 → Phase 2 → Phase 3 → Phase 4 (strict chain)
Phase 5 depends on Phase 1 (LocationSZCI model)
Phase 6 depends on Phase 2 (pseudonym in User)
Phase 7 depends on Phases 2–6 (all APIs working)
Phase 8 migrations must run in order: M-03 → M-04 → M-01 → M-02 → M-05
```

---

## 5. Decision-Making Protocol for Ambiguous Cases

When an agent encounters a situation not explicitly addressed:

**Step 1:** Check prd.md product principles (§10). Do any principles resolve this?

**Step 2:** Check if the situation is analogous to a defined edge case in app_flow.md §10 (Edge Cases and Failure Modes).

**Step 3:** Check backend_schema.md for field-level constraints that imply behavior.

**Step 4:** If still unresolved — **default to the most conservative/safe behavior:**
- Prefer returning an error over silently accepting bad data
- Prefer async over sync for external API calls
- Prefer null over 0 for missing scores
- Prefer 404 over empty arrays for missing resources
- Prefer not exposing data over exposing data

**Step 5:** Log the ambiguity. Add a TODO comment with `// TODO: Agent ambiguity — [description]` and continue with the conservative choice.

---

## 6. Code Quality Standards

All new code MUST follow these standards:

### Error Handling
- Every async function that calls an external service MUST have try/catch
- Errors from non-critical operations (ContributionPoE creation, SZCI fetch, NLP) MUST NOT propagate to the client
- Log all errors with: service name, locationId/ratingId where applicable, error.message

### Response Envelope
All endpoints return:
```json
{ "success": true|false, "data": {...}|null, "error": "string"|null }
```
Deviating from this format is not permitted.

### Mongoose Queries
- Never use `User.find({})` where `User.findOne({})` is sufficient
- Always use `select('-password -email -name')` or `toSafeObject()` when returning User data
- Index coverage: every query on a large collection must use an indexed field

### Constants Over Magic Numbers
```javascript
// WRONG:
if (communityCount >= 10) { ... }

// RIGHT:
const SZCI_COMMUNITY_THRESHOLD = parseInt(process.env.SZCI_COMMUNITY_THRESHOLD) || 10;
if (communityCount >= SZCI_COMMUNITY_THRESHOLD) { ... }
```

### Environment Variables
- Read env vars once at module load, not inside request handlers
- Always provide sensible defaults for optional env vars
- Document every env var in .env.example

---

## 7. Testing Gate

An agent MUST NOT mark a phase complete without passing its validation checklist (defined in implementation_plan.md). The following tests are mandatory before any phase is considered done:

| Phase | Mandatory Test |
|-------|----------------|
| 1 | Schema validation for all new/modified models |
| 2 | POST /api/auth/signup returns pseudonym; never returns email |
| 3 | POST /api/ratings with future visitDate returns 400 |
| 4 | User.reputationScore increases after registered user rating |
| 5 | GET /api/szci/:id returns data; SZCI does not block rating POST |
| 6 | GET /api/profile/:username returns 200 (no PII); 404 for unknown |
| 7 | Contribution flow completes E2E in frontend |
| 8 | `User.countDocuments({ pseudonym: null })` returns 0 after M-01 |

---

## 8. Communication Protocol Between Agents

If multiple agents are working in parallel:

1. **Branch naming:** `feature/phase-N-description` (e.g. `feature/phase-1-schema`, `feature/phase-5-szci`)
2. **No cross-branch imports:** Each agent works within their designated files
3. **Interface contracts:** Agents must not change function signatures that other agents depend on without flagging. Function signatures defined in tasks.md are the contract.
4. **Merge order:** Match phase order. Phase 1 merges before Phase 2.
5. **Conflicts:** If two agents modify the same file, the agent working on the higher-priority phase takes precedence. Schema changes (Phase 1) take precedence over route changes (Phase 5–6).
