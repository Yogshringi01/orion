# File: architecture.md
# SheTrust — System Architecture
**Version:** 3.0 | **Authority:** Supporting reference. Describes system structure; does not override trd.md or backend_schema.md.
**Cross-references:** trd.md (technical constraints), backend_schema.md (data contracts), repo_map.md (file inventory)

> **AGENT INSTRUCTION:** Use this document to understand how components relate and communicate. For exact field definitions, defer to backend_schema.md. For exact algorithm formulas, defer to algorithms.md.

---

## 1. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                         CLIENT TIER                              │
│                                                                  │
│   React + Vite (frontend/)                                       │
│   ┌────────────┐ ┌─────────────┐ ┌──────────────┐               │
│   │ Map (SZCI  │ │ Contribution│ │ Profile      │               │
│   │ + STI)     │ │ Flow (PoE)  │ │ (/profile/u) │               │
│   └────────────┘ └─────────────┘ └──────────────┘               │
│         │               │                │                       │
│         └───────────────┼────────────────┘                       │
│                   api.js (Axios)                                 │
│                   AuthContext (JWT store)                        │
└──────────────────────────┬───────────────────────────────────────┘
                           │ HTTPS REST + WebSocket (Socket.io)
┌──────────────────────────▼───────────────────────────────────────┐
│                        API TIER                                  │
│                                                                  │
│   Node.js + Express (backend/)                                   │
│                                                                  │
│   Routes:                                                        │
│   /api/auth      → auth.js                                       │
│   /api/locations → locations.js                                  │
│   /api/ratings   → ratings.js                                    │
│   /api/szci      → szci.js          [NEW v3.0]                   │
│   /api/profile   → profile.js       [NEW v3.0]                   │
│   /api/chat      → chat.js                                       │
│   /api/admin     → admin.js                                      │
│                                                                  │
│   Middleware:                                                     │
│   auth.js → JWT verify / anon token issuance                     │
│   Helmet  → security headers                                     │
│   Rate limiting → express-rate-limit                             │
│                                                                  │
│   Services:                                                      │
│   poeEngine.js        → ECS computation         [NEW v3.0]      │
│   sziEngine.js        → SZCI computation        [NEW v3.0]      │
│   sziDataFetcher.js   → OSM / Google Places     [NEW v3.0]      │
│   pseudonymGenerator.js → username creation     [NEW v3.0]      │
│   reputationEngine.js → reputation score        [NEW v3.0]      │
│                                                                  │
│   Utils:                                                         │
│   stiEngine.js   → STI + trust computation [MODIFIED v3.0]      │
│   stiWeights.js  → regression weights                            │
│   nlpAnalyser.js → Gemini NLP                                    │
└──────────────────────────┬───────────────────────────────────────┘
                           │ Mongoose ODM
┌──────────────────────────▼───────────────────────────────────────┐
│                       DATA TIER                                  │
│                                                                  │
│   MongoDB Atlas                                                  │
│                                                                  │
│   Collections:                                                   │
│   users           → User model                                   │
│   locations       → Location model                               │
│   ratings         → Rating model                                 │
│   usertrusts      → UserTrust model                              │
│   stihistories    → STIHistory model                             │
│   locationszci    → LocationSZCI model  [NEW v3.0]               │
│   contributionpoes→ ContributionPoE model [NEW v3.0]             │
└──────────────────────────────────────────────────────────────────┘
                           │
┌──────────────────────────▼───────────────────────────────────────┐
│                    EXTERNAL SERVICES                             │
│                                                                  │
│   Overpass API (OSM)  → SZCI infrastructure data [NEW v3.0]     │
│   Google Places API   → SZCI alternative source [NEW v3.0]      │
│   Gemini 2.5 Flash    → NLP comment analysis [EXISTING]         │
│   Mapbox GL           → Map rendering [EXISTING]                │
└──────────────────────────────────────────────────────────────────┘
```

---

## 2. Authentication Architecture

```
Request arrives at any /api/* endpoint
         │
         ▼
auth.js middleware
         │
         ├─── No Authorization header present?
         │         │
         │         ▼
         │    Generate new anonId (UUID v4)
         │    Sign anon JWT: { anonId } — 90 day expiry
         │    Set X-Auth-Token response header
         │    req.userToken = SHA256(rawToken)
         │    (UserTrust record created on first rating)
         │
         ├─── Valid anon JWT { anonId }?
         │         │
         │         ▼
         │    req.userToken = SHA256(rawToken)
         │    req.userId = null
         │    req.userRole = 'anonymous'
         │
         └─── Valid user JWT { userId }?
                   │
                   ▼
              req.userId = ObjectId
              req.userToken = SHA256(rawToken)
              req.userRole = user.role
```

**Token Storage Rules:**
- Raw tokens: stored in client `localStorage` only, never in DB
- DB storage: SHA-256 hash of token (`tokenHash` in UserTrust, `userToken` in Rating, `anonTokenHash` in User)
- All hashing occurs in `middleware/auth.js` — never in route handlers or services

---

## 3. Rating Submission Data Flow

```
Client POSTs /api/ratings
{visitDate, visitTimeSlot, recallAnswers, lighting, crowdBehavior, policeVisibility, incidentWeight, comment, tags}
         │
         ▼
authMiddleware → attach req.userToken
         │
         ▼
ratings.js route handler
    ├── Validate basic fields (existing)
    ├── Validate PoE fields:
    │     validatePoEDates(visitDate) → 400 if invalid
    │     validate visitTimeSlot enum → 400 if invalid
    │
    ├── computeECS(poeData) [poeEngine.js] — SYNCHRONOUS
    │     returns { ecs, ecsBreakdown }
    │
    ├── Build Rating document
    │     rawSTI = 0.30*L + 0.30*C + 0.20*P + 0.20*(10-I)  [pre-save hook]
    │     rating.ecs = ecs
    │     rating.ecsBreakdown = ecsBreakdown
    │
    ├── rating.save() — 201 returned immediately after this
    │
    ▼ (ASYNC — non-blocking after 201)
    ├── ContributionPoE.create({...})   [try/catch, non-fatal]
    ├── updateLocationSTI(locationId, timeSlot)  [stiEngine.js]
    │     → trust-weighted STI recomputation
    │     → STIHistory snapshot
    │     → socket.emit('heatmap-update')
    ├── updateUserTRS(tokenHash, rawSTI, consensusSTI, ecs)  [stiEngine.js]
    │     → update avgECS on UserTrust
    │     → recomputeTRS() with ECS bonus
    │     → if userTrust.userId: updateUserReputation()  [reputationEngine.js]
    └── nlpAnalyser.analyseComment(comment)  [if comment ≥ 10 chars]
```

---

## 4. SZCI Data Flow

```
TRIGGER A: New location created (POST /api/locations)
TRIGGER B: Scheduled job (every SZCI_REFRESH_HOURS, default 48h)
TRIGGER C: Admin manual refresh (POST /api/szci/:id/refresh)

         │
         ▼
sziEngine.scheduleRefresh(locationId)
         │
         ▼  [setImmediate — non-blocking]
sziEngine.refreshSZCI(locationId)
         │
         ├── Location.findById(locationId) → get [lng, lat]
         │
         ├── sziDataFetcher.fetchSZCIData(lat, lng)
         │     │
         │     ├── [if SZCI_DATA_SOURCE=overpass]
         │     │     fetchOSMData(lat, lng)
         │     │       POST to overpass-api.de/api/interpreter
         │     │       timeout: 10s, retry once
         │     │       parse nodes → { policeStations, hospitals, transport, pharmacies, stores }
         │     │
         │     └── [if SZCI_DATA_SOURCE=google]
         │           fetchGooglePlacesData(lat, lng)
         │             POST to Google Places Nearby Search
         │             requires GOOGLE_PLACES_API_KEY
         │
         ├── sziEngine.computeSZCIScore(rawData)
         │     each component: score = max(0, 10 - nearestMeters/scaleFactor)
         │     szcScore = average of non-null component scores
         │
         ├── LocationSZCI.findOneAndUpdate({ locationId }, data, { upsert: true })
         │
         ├── Location.findByIdAndUpdate(locationId, { szciLastRefreshed: new Date() })
         │
         └── [on error]: set refreshError, increment refreshAttempts
                         schedule retry (6h backoff)
```

---

## 5. Composite Score Computation (Display-Time)

```
GET /api/locations/:id/composite  OR  location detail page load
         │
         ▼
computeCompositeScore(locationId, timeSlot) [sziEngine.js]
         │
         ├── Location.timeSlots[slot].sti      → communitySTI  (null if < 3 ratings)
         ├── Location.timeSlots[slot].ratingCount → communityCount
         ├── LocationSZCI.szcScore             → szcScore
         │
         ├── szcWeight = max(0, 1 - communityCount / THRESHOLD)
         │   [THRESHOLD default: 10]
         │
         ├── CASE: communitySTI=null, szcScore=null
         │     → compositeScore=null, dataSource='none'
         │
         ├── CASE: communitySTI=null, szcScore≠null
         │     → compositeScore=szcScore, dataSource='szci_only'
         │     → MUST NOT show safety category label
         │
         ├── CASE: communitySTI≠null, szcScore=null
         │     → compositeScore=communitySTI, dataSource='community_only'
         │
         └── CASE: both present
               → compositeScore = szcWeight*szcScore + (1-szcWeight)*communitySTI
               → category = safe/moderate/risky
               → dataSource = 'blended'
```

---

## 6. Trust Score Data Flow (ECS → TRS → Reputation)

```
Rating saved (ecs computed)
         │
         ▼
updateUserTRS(tokenHash, rawSTI, consensusSTI, ecs)
         │
         ├── UserTrust.findOne({ tokenHash })  [or create new with trs=0.5]
         ├── consensusSTI = Location.timeSlots[slot].sti (before this rating)
         │
         ├── if |rawSTI - consensusSTI| ≤ 2: consensusMatches++
         │   else: flaggedRatings++
         ├── totalRatings++
         │
         ├── avgECS = (avgECS * (totalRatings-1) + ecs) / totalRatings
         ├── ecsWeightedContributions += ecs
         │
         ├── recomputeTRS():
         │     if totalRatings < 3: trs = 0.5
         │     else:
         │       consensusRatio = consensusMatches / totalRatings
         │       ecsBonus = avgECS > 0.6 ? (avgECS - 0.6) * 0.25 : 0
         │       trs = clamp(consensusRatio + ecsBonus, 0.1, 0.98)
         │       isFlagged = trs < 0.3 AND totalRatings ≥ 5
         │
         ├── userTrust.save()
         │
         └── if userTrust.userId:
               updateUserReputation(userId, userTrust)
                 computeReputation() → { reputationScore, reputationLevel }
                 user.reputationScore = score
                 user.reputationLevel = level
                 user.contributionCount++
                 user.save()
```

---

## 7. WebSocket Architecture

```
Backend (socket.js):
  io = new Server(httpServer, { cors: {...} })
  io.on('connection', socket => {
    // Join city room or default
    socket.join('bengaluru')
  })

  // Emitted after every STI update:
  io.to('bengaluru').emit('heatmap-update', {
    locationId, timeSlot, sti, category, ratingCount, location
  })

Frontend (Map.jsx):
  socket = io(BACKEND_URL)
  socket.on('heatmap-update', ({ locationId, timeSlot, sti, category }) => {
    if (timeSlot === currentSlot) {
      // Update marker color/size without page reload
    }
  })
```

---

## 8. Component Interaction Map (Frontend)

```
App.jsx
  ├── AuthContext (global state: user, token, pseudonym, reputationLevel)
  │
  ├── /map → Map.jsx
  │     ├── Mapbox GL (heatmap circles)
  │     ├── Socket.io client (live updates)
  │     └── Popup → LocationCard (shows SZCI or STI badge)
  │
  ├── /location/:id → Location.jsx
  │     ├── STISection.jsx [FROZEN — community scores per slot]
  │     ├── SZCIBadge.jsx [NEW — infrastructure readiness collapsible]
  │     └── Composite score display per tab
  │
  ├── /contribute → ContributionForm.jsx (MODIFY)
  │     ├── PoEForm.jsx [NEW]
  │     │     ├── RecallQuestion.jsx ×4 [NEW]
  │     │     └── Date picker + time slot radio
  │     └── ConfidenceMeter.jsx [NEW — shown on success]
  │
  ├── /profile/:username → Profile.jsx [NEW]
  │     └── PublicProfile.jsx [NEW]
  │
  ├── /login → Login.jsx [FROZEN]
  └── /signup → Signup.jsx [FROZEN — visual; backend behavior updated]
```

---

## 9. Database Collection Index Summary

| Collection | Indexes |
|-----------|---------|
| users | `{ email: 1 }` unique; `{ pseudonym: 1 }` unique sparse |
| locations | `{ location: '2dsphere' }`; `{ name: 'text', area: 'text' }`; compound `{ city, timeSlots.slot }` |
| ratings | `{ locationId: 1 }`; compound `{ locationId, userToken, timeSlot, createdAt }` |
| usertrusts | `{ tokenHash: 1 }` unique; `{ userId: 1 }` sparse |
| stihistories | compound `{ locationId, timeSlot, recordedAt: -1 }` |
| locationszci | `{ locationId: 1 }` unique; `{ lastRefreshed: 1 }` |
| contributionpoes | `{ ratingId: 1 }` unique; `{ userToken: 1 }` |

---

## 10. Security Boundaries

```
PUBLIC (no auth):
  GET  /api/locations
  GET  /api/locations/:id
  GET  /api/locations/heatmap
  GET  /api/locations/:id/composite
  GET  /api/szci/:locationId
  GET  /api/profile/:username

ANONYMOUS (anon token required — auto-issued):
  POST /api/ratings

REGISTERED USER (user JWT):
  GET  /api/auth/me

ADMIN ONLY (user JWT + role=admin):
  POST /api/locations
  POST /api/szci/:locationId/refresh
  /api/admin/*
```

**PII containment boundary:**
```
email, name, password → User document only
  → NEVER exits User model in any API response (public or authenticated)
  → toSafeObject() and toPublicProfile() enforce this

Raw JWT tokens → client localStorage only
  → NEVER written to any DB field
  → SHA-256 hash only in DB

recallAnswers, visitDate → Rating + ContributionPoE only
  → NEVER returned in any public API response
  → Accessible only via admin/audit tooling
```

---

## 11. External API Integration Points

### Overpass API (OpenStreetMap)
- **URL:** `https://overpass-api.de/api/interpreter`
- **Method:** POST with Overpass QL body
- **Timeout:** 10 seconds (retry once)
- **Rate limit:** ~10,000 req/day on public endpoint
- **Usage frequency:** Once per location per 48 hours
- **Failure behavior:** Set `LocationSZCI.refreshError`, schedule retry at 6h backoff
- **Called from:** `sziDataFetcher.js` only (never from route handlers)

### Google Places API (Optional)
- **Activation:** `SZCI_DATA_SOURCE=google`
- **Requirement:** `GOOGLE_PLACES_API_KEY` env var
- **Called from:** `sziDataFetcher.js` only

### Gemini 2.5 Flash (NLP)
- **Status:** Existing, unchanged
- **Called from:** `nlpAnalyser.js` only
- **Failure behavior:** Rating saved; nlpAnalysis stays null

### Mapbox GL
- **Status:** Existing, unchanged
- **Config:** `VITE_MAPBOX_TOKEN` env var (frontend only)
- **Used by:** `Map.jsx` for tile rendering and marker display

---

## 12. Deployment Architecture

```
[Vercel CDN]
  └── frontend/ (React SPA, static build)
        VITE_MAPBOX_TOKEN = configured in Vercel env
        VITE_API_URL = backend URL

[Railway / Render / Fly.io]
  └── backend/ (Node.js + Express)
        + MongoDB Atlas (separate service)
        + Socket.io (must run on same Node.js process — cannot be split)

Constraint: Socket.io requires sticky sessions if scaled horizontally.
Current scale (500 concurrent users) → single instance sufficient.
```
