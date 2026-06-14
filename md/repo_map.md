# File: repo_map.md
# SheTrust — Repository Map
**Version:** 3.0 | **Authority:** Supporting reference. Updated whenever files are added, removed, or reclassified.
**Cross-references:** trd.md §11 (folder structure), agent_rules.md §2 (modification boundaries), implementation_plan.md (phase ownership)

> **AGENT INSTRUCTION:** This is the canonical file inventory. Before touching any file, look it up here. The STATUS column tells you whether the file is frozen, in scope for modification, or new. Never modify a FROZEN file. Never skip creating a NEW file.

---

## Legend

| Status | Meaning |
|--------|---------|
| `FROZEN` | Must not be modified under any circumstance in v3.0 |
| `MODIFY` | Exists in repo; v3.0 requires specific additions |
| `NEW` | Does not exist yet; must be created in v3.0 |
| `NO CHANGE` | Exists; v3.0 does not touch it (same as FROZEN for practical purposes) |
| `SEED-UPDATE` | Exists; minor update to seed/util data only |

---

## Root

```
shetrust/
├── .env.example           MODIFY   — add SZCI_DATA_SOURCE, SZCI_REFRESH_HOURS, SZCI_COMMUNITY_THRESHOLD, GOOGLE_PLACES_API_KEY
├── .gitignore             NO CHANGE
├── package.json           NO CHANGE — workspace root
└── package-lock.json      NO CHANGE
```

---

## Backend

### Entry Point

```
backend/
├── server.js              MODIFY   — mount /api/szci and /api/profile routes; call sziEngine.runScheduledRefresh() on startup
├── socket.js              NO CHANGE — Socket.io setup; heatmap-update emitter unchanged
└── package.json           NO CHANGE
```

### Middleware

```
backend/middleware/
└── auth.js                NO CHANGE — JWT verify, anon token issuance, X-Auth-Token header; SHA-256 hashing unchanged
```

**Why auth.js is NO CHANGE:** The anon token issuance mechanism, SHA-256 hashing, and JWT signing are all correct and unchanged in v3.0. The only auth behaviour change (pseudonym) is in routes/auth.js.

### Models

```
backend/models/
├── User.js                MODIFY   — add: pseudonym, reputationScore, reputationLevel, contributionCount fields; update toSafeObject(); add toPublicProfile()
├── Location.js            MODIFY   — add: szciLastRefreshed (Date, null default) as denormalized refresh timestamp
├── Rating.js              MODIFY   — add: visitDate, visitTimeSlot, recallAnswers, ecs, ecsBreakdown fields
├── UserTrust.js           MODIFY   — add: avgECS, ecsWeightedContributions, userId fields; update recomputeTRS() with ECS bonus
├── STIHistory.js          FROZEN   — historical snapshots; no changes permitted
├── LocationSZCI.js        NEW      — SZCI data per location (Phase 1 / 5)
└── ContributionPoE.js     NEW      — PoE audit record per rating (Phase 1 / 3)
```

**Field-level change summary per model:**

| Model | New Fields | Updated Methods |
|-------|-----------|-----------------|
| User | pseudonym, reputationScore, reputationLevel, contributionCount | toSafeObject() strips email+name; toPublicProfile() added |
| Location | szciLastRefreshed | none |
| Rating | visitDate, visitTimeSlot, recallAnswers, ecs, ecsBreakdown | rawSTI pre-save hook unchanged |
| UserTrust | avgECS, ecsWeightedContributions, userId | recomputeTRS() adds ECS bonus |

### Routes

```
backend/routes/
├── auth.js                MODIFY   — signup: call generatePseudonym(), link anonToken hash; all responses use toSafeObject()
├── locations.js           MODIFY   — GET /:id: include SZCI data; POST (admin): trigger scheduleRefresh(); add GET /:id/composite
├── ratings.js             MODIFY   — POST: accept PoE fields; compute ECS; create ContributionPoE; return ecs in response
├── szci.js                NEW      — GET /api/szci/:locationId; POST /api/szci/:locationId/refresh (admin)
├── profile.js             NEW      — GET /api/profile/:username (public, no auth)
├── chat.js                FROZEN   — AI chat; out of scope
├── survey.js              FROZEN   — survey; out of scope
├── admin.js               FROZEN   — admin tools; out of scope
├── notifications.js       FROZEN   — push notifications; out of scope
└── incidents.js           FROZEN   — incident reports; out of scope
```

### Services (New Directory)

```
backend/services/
├── sziEngine.js           NEW      — computeSZCIScore(), refreshSZCI(), scheduleRefresh(), runScheduledRefresh(), computeCompositeScore()
├── sziDataFetcher.js      NEW      — fetchOSMData(), fetchGooglePlacesData(), fetchSZCIData(), haversineMeters()
├── poeEngine.js           NEW      — computeECS(), validatePoEDates(), computeDateScore(), computeTimeScore(), computeRecallScore(), computeNarrativeScore()
├── pseudonymGenerator.js  NEW      — generatePseudonym()
└── reputationEngine.js    NEW      — computeReputation(), deriveReputationLevel(), updateUserReputation()
```

### Utils

```
backend/utils/
├── stiEngine.js           MODIFY   — updateUserTRS(): add ecs param, update avgECS, call reputationEngine after TRS save
├── stiWeights.js          FROZEN   — dynamic regression weights; algorithm unchanged
├── regression.js          FROZEN   — regression computation; algorithm unchanged
├── nlpAnalyser.js         FROZEN   — Gemini 2.5 Flash NLP; unchanged
├── pseudonymWordLists.js  NEW      — ADJECTIVES[] and NOUNS[] arrays (≥50 entries each)
└── seed.js                SEED-UPDATE — update to seed SZCI stubs and pseudonyms for test data
```

### Migrations (New Directory)

```
backend/utils/migrations/
├── m01-pseudonyms.js      NEW      — backfill User.pseudonym for existing users
├── m02-reputation.js      NEW      — backfill User.reputationScore=0, reputationLevel='new_contributor', contributionCount
├── m03-ecs-backfill.js    NEW      — backfill Rating.ecs=0.3 for all existing ratings
├── m04-usertrust-backfill.js NEW   — backfill UserTrust.avgECS=0.3, ecsWeightedContributions=0
└── m05-szci-stubs.js      NEW      — create LocationSZCI stub docs for all existing Locations, trigger async SZCI fetch
```

**Execution order:** M-03 → M-04 → M-01 → M-02 → M-05

---

## Frontend

### Entry Points

```
frontend/
├── package.json           NO CHANGE
├── vite.config.js         NO CHANGE
└── index.html             NO CHANGE
```

### Source Root

```
frontend/src/
├── main.jsx               NO CHANGE
└── App.jsx                MODIFY   — add <Route path="/profile/:username" element={<Profile />} />
```

### Context

```
frontend/src/context/
└── AuthContext.jsx         MODIFY   — include pseudonym, reputationLevel, reputationScore, contributionCount in user state object
```

**What changes in AuthContext:** The user object stored in state/localStorage must include new fields returned by updated auth endpoints. No structural changes to auth flow itself.

### Components

```
frontend/src/components/
├── STIBadge.jsx            FROZEN   — existing STI display; must not be modified
├── STISection.jsx          FROZEN   — existing STI section; must not be modified
├── ContributionForm.jsx    MODIFY   — wrap existing rating sliders with PoE step; show ConfidenceMeter on success
├── SZCIBadge.jsx           NEW      — infrastructure support display (neutral colors only; NEVER safety language)
├── PoEForm.jsx             NEW      — multi-step visit context + recall questions (3 steps)
├── RecallQuestion.jsx      NEW      — single recall question as accessible radio group (fieldset+legend)
├── ConfidenceMeter.jsx     NEW      — visual ECS confidence bar (blue gradient; no raw number displayed)
└── PublicProfile.jsx       NEW      — pseudonymous contributor profile card
```

**Component dependency tree (new components):**
```
ContributionForm.jsx
  └── PoEForm.jsx
        └── RecallQuestion.jsx (×4)
  └── ConfidenceMeter.jsx (shown on success)

Location.jsx
  └── SZCIBadge.jsx

Profile.jsx
  └── PublicProfile.jsx
```

### Pages

```
frontend/src/pages/
├── Home.jsx               MODIFY   — add SZCI concept section; update stat cards
├── Map.jsx                MODIFY   — SZCI-only markers: blue/neutral; popup: "Infrastructure: X.X/10"
├── Location.jsx           MODIFY   — composite score per tab; SZCIBadge collapsible section; confidence message
├── Profile.jsx            NEW      — /profile/:username; fetches GET /api/profile/:username; renders PublicProfile
├── Login.jsx              FROZEN   — login UI unchanged
└── Signup.jsx             FROZEN   — signup visual unchanged (backend behavior updated via auth.js)
```

### Utils

```
frontend/src/utils/
├── api.js                 MODIFY   — add getSZCI(), getCompositeScore(), getProfile(); update rating POST to send PoE fields
├── helpers.js             FROZEN   — STI color, time slot, formatting utilities; must not be modified
└── poeHelpers.js          NEW      — isValidVisitDate(), formatVisitDate(), ecsToLabel(), ecsToPercent(), reputationLevelToLabel(), getTimeSlotLabel()
```

### Styles (if present)

```
frontend/src/styles/       NO CHANGE — new components use inline styles or CSS modules; global styles unchanged
```

### Hooks (if present)

```
frontend/src/hooks/        NO CHANGE — no new hooks required for v3.0
```

---

## File Count Summary

| Category | Frozen/No Change | Modify | New | Total |
|----------|-----------------|--------|-----|-------|
| Root config | 3 | 1 | 0 | 4 |
| Backend models | 1 | 4 | 2 | 7 |
| Backend routes | 5 | 3 | 2 | 10 |
| Backend services | 0 | 0 | 5 | 5 |
| Backend utils | 3 | 1 | 2 | 6 |
| Backend migrations | 0 | 0 | 5 | 5 |
| Frontend pages | 2 | 3 | 1 | 6 |
| Frontend components | 2 | 1 | 5 | 8 |
| Frontend utils | 1 | 1 | 1 | 3 |
| Frontend context/other | 1 | 1 | 0 | 2 |
| **Total** | **18** | **15** | **23** | **56** |

---

## Critical Path (Dependency Order)

```
Phase 1 (Schema)
  backend/models/User.js              MODIFY
  backend/models/Rating.js            MODIFY
  backend/models/UserTrust.js         MODIFY
  backend/models/Location.js          MODIFY
  backend/models/LocationSZCI.js      NEW ← required by Phase 5
  backend/models/ContributionPoE.js   NEW ← required by Phase 3

Phase 2 (Pseudonyms)
  backend/utils/pseudonymWordLists.js NEW
  backend/services/pseudonymGenerator.js NEW
  backend/routes/auth.js              MODIFY

Phase 3 (PoE)
  backend/services/poeEngine.js       NEW
  backend/routes/ratings.js           MODIFY

Phase 4 (Trust)
  backend/utils/stiEngine.js          MODIFY
  backend/services/reputationEngine.js NEW

Phase 5 (SZCI)
  backend/services/sziDataFetcher.js  NEW
  backend/services/sziEngine.js       NEW
  backend/routes/szci.js              NEW
  backend/routes/locations.js         MODIFY (SZCI endpoints)
  backend/server.js                   MODIFY (route mount)

Phase 6 (Profile API)
  backend/routes/profile.js           NEW
  backend/server.js                   MODIFY (route mount)

Phase 7 (Frontend)
  frontend/src/utils/api.js           MODIFY
  frontend/src/utils/poeHelpers.js    NEW
  frontend/src/components/ConfidenceMeter.jsx NEW
  frontend/src/components/RecallQuestion.jsx  NEW
  frontend/src/components/PoEForm.jsx         NEW
  frontend/src/components/SZCIBadge.jsx       NEW
  frontend/src/components/PublicProfile.jsx   NEW
  frontend/src/components/ContributionForm.jsx MODIFY
  frontend/src/pages/Profile.jsx              NEW
  frontend/src/pages/Home.jsx                 MODIFY
  frontend/src/pages/Map.jsx                  MODIFY
  frontend/src/pages/Location.jsx             MODIFY
  frontend/src/App.jsx                        MODIFY
  frontend/src/context/AuthContext.jsx        MODIFY

Phase 8 (Migrations)
  backend/utils/migrations/m03-ecs-backfill.js    NEW
  backend/utils/migrations/m04-usertrust-backfill.js NEW
  backend/utils/migrations/m01-pseudonyms.js       NEW
  backend/utils/migrations/m02-reputation.js       NEW
  backend/utils/migrations/m05-szci-stubs.js       NEW
```

---

## Environment Variables Reference

| Variable | File(s) That Read It | Required | Default |
|----------|---------------------|----------|---------|
| `MONGO_URI` | server.js | Yes | — |
| `JWT_SECRET` | middleware/auth.js | Yes | — |
| `GEMINI_API_KEY` | utils/nlpAnalyser.js | Yes | — |
| `VITE_MAPBOX_TOKEN` | frontend (Mapbox GL) | Yes | — |
| `SZCI_DATA_SOURCE` | services/sziDataFetcher.js | No | `overpass` |
| `SZCI_REFRESH_HOURS` | services/sziEngine.js | No | `48` |
| `SZCI_COMMUNITY_THRESHOLD` | services/sziEngine.js | No | `10` |
| `GOOGLE_PLACES_API_KEY` | services/sziDataFetcher.js | Conditional | — (only if SZCI_DATA_SOURCE=google) |
| `PORT` | server.js | No | `5000` |
| `NODE_ENV` | server.js | No | `development` |
| `FRONTEND_URL` | server.js (CORS) | Yes | — |

---

## Notes for Agents

1. **Never import from FROZEN files in new code.** Import only from MODIFY or NEW files.
2. **LocationSZCI and ContributionPoE must be created in Phase 1** — later phases depend on these models existing.
3. **sziEngine.js imports sziDataFetcher.js** — both must be in Phase 5 and sziDataFetcher must be written first.
4. **reputationEngine.js is called from stiEngine.js** — stiEngine.js modification (Phase 4) depends on reputationEngine.js existing first.
5. **Frontend components can be developed in parallel** (Phase 7) after all backend phases (1–6) are stable.
6. **Migration scripts must run against a running MongoDB instance** — they are not unit-testable in isolation.
