# File: trd.md
# SheTrust — Technical Requirements Document
**Version:** 3.0 | **Authority:** Second-tier. Serves prd.md. Governs all technical decisions.
**Cross-references:** prd.md (requirements authority), backend_schema.md (data contracts), app_flow.md (flow contracts)

---

## 1. Existing Architecture Audit

### 1.1 Backend (Confirmed from repository)

| Component | Technology | Version | File |
|-----------|------------|---------|------|
| Runtime | Node.js | LTS | — |
| Framework | Express | ^4.19.2 | backend/server.js |
| Database ODM | Mongoose | ^8.4.4 | backend/models/* |
| Auth | JWT (jsonwebtoken) | ^9.0.2 | backend/middleware/auth.js |
| Password hashing | bcryptjs | ^2.4.3 | backend/models/User.js |
| Real-time | Socket.io | ^4.8.3 | backend/socket.js |
| Security headers | Helmet | ^7.1.0 | backend/server.js |
| Rate limiting | express-rate-limit | ^7.3.1 | backend/server.js |
| UUID generation | uuid | ^10.0.0 | backend/middleware/auth.js |
| NLP | Gemini 2.5 Flash (HTTPS) | — | backend/utils/nlpAnalyser.js |
| Photo upload | multer (optional) | ^1.4.5 | package.json |
| Push notifications | web-push (optional) | ^3.6.7 | package.json |
| Email | nodemailer (optional) | ^6.9.14 | package.json |

**API Version:** v2.1.0
**API Prefix:** `/api`

**Existing Route Mounts (from server.js):**
```
/api/auth          → routes/auth.js
/api/locations     → routes/locations.js
/api/ratings       → routes/ratings.js (rate-limited: 20/hr)
/api/chat          → routes/chat.js
/api/survey        → routes/survey.js
/api/admin         → routes/admin.js
/api/notifications → routes/notifications.js
/api/incidents     → routes/incidents.js
/api/health        → inline
```

### 1.2 Frontend (Confirmed from repository)

| Component | Technology | Version |
|-----------|------------|---------|
| Framework | React | ^18.3.1 |
| Build tool | Vite | ^5.3.1 |
| Routing | react-router-dom | ^6.24.0 |
| HTTP client | axios | ^1.7.2 |
| Maps | mapbox-gl + react-map-gl | ^3.4.0 / ^7.1.7 |
| Real-time | socket.io-client | ^4.8.3 |
| Date utilities | date-fns | ^3.6.0 |

**Frontend Entry Points (confirmed):**
- `frontend/src/pages/Home.jsx` — landing page with stats, how-it-works, STI factors
- `frontend/src/context/AuthContext.jsx` — auth state management
- `frontend/src/utils/api.js` — Axios instance with token interceptors
- `frontend/src/utils/helpers.js` — STI color, time slot, formatting utilities

### 1.3 Database (Confirmed from repository)

| Model | File | Status |
|-------|------|--------|
| User | backend/models/User.js | ✅ Exists, needs updates |
| Location | backend/models/Location.js | ✅ Exists, needs updates |
| Rating | backend/models/Rating.js | ✅ Exists, needs updates |
| UserTrust | backend/models/UserTrust.js | ✅ Exists, needs updates |
| STIHistory | backend/models/STIHistory.js | ✅ Exists, no changes |

**New Models Required:**
- `LocationSZCI` — SZCI score and infrastructure proximity data
- `ContributionPoE` — PoE metadata per Rating (or embedded in Rating)

### 1.4 Authentication Flow (Confirmed)

```
Request arrives
  → No token / expired → Issue new anon JWT (anonId) → Set X-Auth-Token header → req.userToken = hash(token)
  → Valid anon JWT → req.userToken = hash(token)
  → Valid user JWT (userId) → req.userId, req.userToken = hash(token), req.userRole
```

Anonymous token: `{ anonId: uuid }` — 90 day expiry
User token: `{ userId: ObjectId }` — 30 day expiry
Both hashed with SHA-256 for DB storage (tokenHash in UserTrust)

---

## 2. Technical Constraints

| Constraint | Description | Source |
|------------|-------------|--------|
| TC-01 | Stack must remain Node.js + Express + MongoDB | prd.md + repo |
| TC-02 | Frontend must remain React + Vite | prd.md + repo |
| TC-03 | Maps must remain Mapbox GL | repo |
| TC-04 | Auth must remain JWT (no OAuth) | prd.md |
| TC-05 | SZCI infrastructure data cannot be fabricated | prd.md FR-SZCI-01 |
| TC-06 | ECS computation must be synchronous (no async delay) | prd.md NFR-08 |
| TC-07 | Email must never appear in any public API response | prd.md PR-01 |
| TC-08 | Raw anon tokens must never be stored in DB | auth architecture |
| TC-09 | SZCI refresh must not block rating submission | prd.md NFR-01 |
| TC-10 | Pseudonym must be generated server-side, not client-side | prd.md FR-ID-06 |

---

## 3. Infrastructure Requirements

### 3.1 External APIs Required (New)

#### SZCI Data Source
**Option A (Recommended): OpenStreetMap Overpass API**
- Free, no API key required for reasonable usage
- Query nearby POIs: hospitals, police stations, metro stations, pharmacies, 24h shops
- Rate limit: ~10,000 requests/day on public servers
- Endpoint: `https://overpass-api.de/api/interpreter`

**Option B: Google Places API**
- Paid (after free tier)
- More accurate for Indian locations
- Requires `GOOGLE_PLACES_API_KEY` env var

**Decision:** Default to Overpass API. Support Google Places via env var toggle.
```
SZCI_DATA_SOURCE=overpass   # or 'google'
GOOGLE_PLACES_API_KEY=      # only needed if SZCI_DATA_SOURCE=google
SZCI_REFRESH_HOURS=48       # how often to refresh SZCI data per location
```

#### Existing External APIs
- Gemini AI: `GEMINI_API_KEY` for NLP comment analysis
- Mapbox: `VITE_MAPBOX_TOKEN` for map rendering

### 3.2 New Environment Variables

```bash
# SZCI
SZCI_DATA_SOURCE=overpass         # 'overpass' | 'google'
GOOGLE_PLACES_API_KEY=            # required if SZCI_DATA_SOURCE=google
SZCI_REFRESH_HOURS=48             # integer, hours between SZCI refreshes per location
SZCI_COMMUNITY_THRESHOLD=10       # integer, contribution count at which SZCI weight → 0

# Pseudonym generation
PSEUDONYM_ADJECTIVES_SEED=        # optional: path to custom word list
```

### 3.3 Deployment (Existing + Unchanged)
- Frontend: Vercel (shetrust-frontend.vercel.app — confirmed deployed)
- Backend: Any Node.js host (Railway, Render, Fly.io)
- Database: MongoDB Atlas
- Socket.io: Must be on same host as backend

---

## 4. Backend Requirements

### 4.1 New Files Required

```
backend/
  models/
    LocationSZCI.js         # NEW — SZCI data per location
    ContributionPoE.js      # NEW — PoE metadata per contribution
  services/
    sziEngine.js            # NEW — SZCI computation and decay logic
    sziDataFetcher.js       # NEW — OSM/Google Places data fetcher
    poeEngine.js            # NEW — ECS computation
    pseudonymGenerator.js   # NEW — username generation
    reputationEngine.js     # NEW — reputation score computation
  routes/
    szci.js                 # NEW — GET /api/szci/:locationId
    profile.js              # NEW — GET /api/profile/:username
  utils/
    pseudonymWordLists.js   # NEW — adjective + animal word arrays
```

### 4.2 Modified Files

```
backend/
  models/
    User.js          # ADD: pseudonym, reputationScore, contributionCount
    Rating.js        # ADD: visitDate, visitTimeSlot, recallAnswers, ecs
  utils/
    stiEngine.js     # MODIFY: integrate ECS into TRS update pathway
  routes/
    auth.js          # MODIFY: generate pseudonym on signup
    ratings.js       # MODIFY: accept PoE fields, compute ECS
```

### 4.3 Backend Business Rules

**Rate Limiting (existing, do not change):**
- Global: 200 req / 15 min per IP
- Ratings: 20 submissions / 1 hour per token
- Auth: 10 attempts / 15 min per IP

**Rating Deduplication (existing, do not change):**
- Same userToken + same locationId + same timeSlot within 6 hours → 429 error

**SZCI Refresh Trigger:**
- On: Location creation (new)
- On: Scheduled job every `SZCI_REFRESH_HOURS` (48h default)
- Never on: Rating submission (async only, non-blocking)

**Pseudonym Generation Rules:**
- Format: `{Adjective}{Animal}{NN}` e.g. AmberFox21
- Max 20 characters total
- Must be unique (retry with new random if collision)
- Max 5 retry attempts before adding extra digit
- Generated only once, never regenerated

---

## 5. Frontend Requirements

### 5.1 New Components Required

```
frontend/src/
  components/
    SZCIBadge.jsx           # NEW — infrastructure readiness display
    PoEForm.jsx             # NEW — visit context + recall questions
    RecallQuestion.jsx      # NEW — individual recall question component
    PublicProfile.jsx       # NEW — pseudonymous user profile card
    ConfidenceMeter.jsx     # NEW — shows ECS confidence visually
    ContributionForm.jsx    # MODIFY — wrap existing with PoE step
  pages/
    Profile.jsx             # NEW — /profile/:username
  utils/
    poeHelpers.js           # NEW — ECS-related frontend utilities
```

### 5.2 Modified Components

```
frontend/src/
  pages/
    Home.jsx                # MODIFY — add SZCI info section
  components/
    RatingForm.jsx          # MODIFY — add PoE step before rating submission
    LocationCard.jsx        # MODIFY — show SZCI badge when community data sparse
  utils/
    api.js                  # MODIFY — add SZCI and profile endpoints
```

### 5.3 New Frontend Routes

```
/profile/:username          → Profile.jsx — public contributor profile
```

### 5.4 SZCI UI Rules (Critical)
- SZCI score display: Use neutral colors (grey/blue), never green/red
- Community STI display: Use existing green/yellow/red heatmap scheme
- When community data ≥ threshold: Hide SZCI badge, show only STI
- When community data < threshold: Show both, clearly separated
- Transition message: "Based on X community ratings + infrastructure data"

---

## 6. Database Requirements

### 6.1 MongoDB Index Strategy

**New indexes required:**
- `LocationSZCI`: `{ locationId: 1 }` unique + `{ lastRefreshed: 1 }` (for refresh jobs)
- `ContributionPoE`: `{ ratingId: 1 }` unique
- `User`: `{ pseudonym: 1 }` unique sparse index

**Existing indexes (do not modify):**
- `Location`: `{ location: '2dsphere' }`, `{ name: 'text', area: 'text' }`
- `Rating`: compound on `{ locationId, userToken, timeSlot, createdAt }`
- `UserTrust`: `{ tokenHash: 1 }` unique

### 6.2 Migration Requirements

| Migration | Type | Risk |
|-----------|------|------|
| Add `pseudonym` to existing User documents | Backfill | Low — null-safe |
| Add `reputationScore` to existing User documents | Backfill | Low — default 0 |
| Add `contributionCount` to existing User documents | Backfill from Rating count | Low |
| Create LocationSZCI for existing Location documents | New collection | Low |
| Add `ecs` field to existing Rating documents | Backfill | Medium — ECS = 0.3 default for existing |

---

## 7. Security Requirements

| ID | Requirement | Implementation |
|----|-------------|----------------|
| SEC-01 | No raw tokens in database | SHA-256 hash before storage (existing) |
| SEC-02 | No PII in public API responses | Response serializer must strip email, name |
| SEC-03 | Password never returned in any response | `select: false` on password field (existing) |
| SEC-04 | SZCI API calls must not expose API keys to frontend | Server-side only |
| SEC-05 | Rate limiting on contribution endpoints | Existing — do not weaken |
| SEC-06 | ECS cannot be client-manipulated | ECS computed server-side only |
| SEC-07 | Pseudonyms cannot be chosen by users | Server-side generation only |
| SEC-08 | CORS restricted to known origins | Existing — do not relax |

---

## 8. API Requirements

### 8.1 New Endpoints

```
GET  /api/szci/:locationId          → Current SZCI for a location
GET  /api/szci/:locationId/refresh  → Trigger SZCI refresh (admin only)
GET  /api/profile/:username         → Public contributor profile (no PII)
GET  /api/locations/:id/composite   → STI + SZCI composite score
```

### 8.2 Modified Endpoints

```
POST /api/auth/signup    → Now generates pseudonym before responding
POST /api/ratings        → Now accepts visitDate, visitTimeSlot, recallAnswers; computes ECS
GET  /api/auth/me        → Now includes pseudonym, reputationScore (NOT email in public fields)
```

### 8.3 Response Envelope Standard (Existing — Maintain)
```json
{
  "success": true | false,
  "data": { ... } | null,
  "error": "string" | null,
  "pagination": { "total", "page", "limit", "pages" } // only when paginating
}
```

---

## 9. Data Flow Definitions

### 9.1 Contribution Submission Flow (Updated)
```
Client POSTs /api/ratings with {visitDate, visitTimeSlot, recallAnswers, ...ratingFactors}
  → authMiddleware (ensure userToken)
  → Validate inputs (existing + new PoE fields)
  → Compute ECS (synchronous, poeEngine.js)
  → Create Rating document (with ecs field)
  → Create ContributionPoE document (linked to Rating)
  → Return 201 immediately
  → [async] updateLocationSTI (now ECS-aware)
  → [async] updateUserTRS (now ECS-weighted)
  → [async] socket emit heatmap-update
  → [async] NLP analysis if comment ≥ 10 chars
```

### 9.2 STI Composite Computation Flow
```
Request for location score arrives
  → Fetch community STI from Location.timeSlots (existing)
  → Fetch SZCI from LocationSZCI (new)
  → Count community contributions for slot
  → Compute SZCI weight: max(0, 1 - count/THRESHOLD)
  → community_weight = 1 - SZCI_weight
  → composite = SZCI_weight * SZCI.score + community_weight * communitySTI
  → Return composite with confidence metadata
```

### 9.3 SZCI Refresh Flow
```
Trigger: location created OR scheduled job (every 48h)
  → sziDataFetcher queries OSM Overpass API for location coordinates
  → Fetch: police stations within 1km, hospitals within 2km, metro/bus within 500m,
           pharmacies within 1km, 24h shops within 500m
  → Compute SZCI score (0–10) using sziEngine
  → Upsert LocationSZCI document
  → Update Location.szciLastRefreshed (denormalized for quick checks)
```

---

## 10. Scalability Considerations

| Concern | Current Scale | Mitigation |
|---------|---------------|------------|
| SZCI external API calls | ~35 locations → ~35 OSM queries / 48h | Acceptable. Use batch queries with Overpass BBOX |
| ECS computation | Synchronous per request | < 5ms, no DB calls needed |
| WebSocket connections | ~500 concurrent users | Existing Socket.io handles this |
| MongoDB read load | Heatmap endpoint hits Location collection | Existing indexes sufficient |
| SZCI data staleness | 48h refresh cycle | Acceptable for infrastructure data |

---

## 11. Folder Structure (Complete)

```
shetrust/
├── .env.example
├── .gitignore
├── package.json              # workspace root
├── backend/
│   ├── server.js
│   ├── socket.js
│   ├── package.json
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   ├── User.js           # MODIFY
│   │   ├── Location.js       # MODIFY
│   │   ├── Rating.js         # MODIFY
│   │   ├── UserTrust.js      # MODIFY
│   │   ├── STIHistory.js     # NO CHANGE
│   │   ├── LocationSZCI.js   # NEW
│   │   └── ContributionPoE.js # NEW
│   ├── routes/
│   │   ├── auth.js           # MODIFY
│   │   ├── locations.js      # MINOR MODIFY
│   │   ├── ratings.js        # MODIFY
│   │   ├── szci.js           # NEW
│   │   ├── profile.js        # NEW
│   │   ├── chat.js           # NO CHANGE
│   │   ├── survey.js         # NO CHANGE
│   │   ├── admin.js          # NO CHANGE
│   │   ├── notifications.js  # NO CHANGE
│   │   └── incidents.js      # NO CHANGE
│   ├── services/
│   │   ├── sziEngine.js      # NEW
│   │   ├── sziDataFetcher.js # NEW
│   │   ├── poeEngine.js      # NEW
│   │   ├── pseudonymGenerator.js # NEW
│   │   └── reputationEngine.js   # NEW
│   └── utils/
│       ├── stiEngine.js      # MODIFY
│       ├── stiWeights.js     # NO CHANGE
│       ├── regression.js     # NO CHANGE
│       ├── nlpAnalyser.js    # NO CHANGE
│       ├── pseudonymWordLists.js # NEW
│       └── seed.js           # MODIFY (seed SZCI + pseudonyms)
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── context/
        │   └── AuthContext.jsx   # MINOR MODIFY
        ├── components/
        │   ├── STIBadge.jsx      # NO CHANGE
        │   ├── STISection.jsx    # NO CHANGE
        │   ├── SZCIBadge.jsx     # NEW
        │   ├── PoEForm.jsx       # NEW
        │   ├── RecallQuestion.jsx # NEW
        │   ├── PublicProfile.jsx  # NEW
        │   ├── ConfidenceMeter.jsx # NEW
        │   └── ContributionForm.jsx # MODIFY (wrap with PoE)
        ├── pages/
        │   ├── Home.jsx          # MODIFY
        │   ├── Map.jsx           # MODIFY
        │   ├── Location.jsx      # MODIFY
        │   ├── Profile.jsx       # NEW
        │   ├── Login.jsx         # NO CHANGE
        │   └── Signup.jsx        # NO CHANGE
        └── utils/
            ├── api.js            # MODIFY
            ├── helpers.js        # NO CHANGE
            └── poeHelpers.js     # NEW
```
