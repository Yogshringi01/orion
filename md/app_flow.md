# File: app_flow.md
# SheTrust — Application Flow
**Version:** 3.0 | **Authority:** Fourth-tier. Defines all user-facing flows and system behaviors.
**Cross-references:** prd.md (user stories, acceptance criteria), backend_schema.md (API contracts)

---

## Navigation Architecture

```
/ (Home)
├── /map                   → Interactive safety map
├── /location/:id          → Location detail page
├── /contribute            → Contribution flow (PoE + rating form)
├── /login                 → Login page
├── /signup                → Signup page
├── /profile/:username     → Public contributor profile
└── /settings              → User settings (authenticated only)
```

**Navigation type:** Top navbar (desktop) + bottom sheet / hamburger (mobile)

**Auth-gated routes:**
- `/settings` — requires login, redirects to `/login` if not authenticated
- `/contribute` — requires anon token OR login; anon token issued automatically

**Public routes:** All others

---

## Flow 1: Guest Journey (No Account, No Token)

### 1.1 First Visit

```
1. User arrives at / (Home page)
2. System checks localStorage for 'shetrust_anon_token'
3. No token found → user is in Guest state
4. Page renders:
   a. Hero section with platform description
   b. "Browse safety map" CTA → /map
   c. Stat cards (35+ locations, 4 time slots, TRS, 0 personal data)
   d. How-it-works section
5. Guest may click "Browse map" → proceed to Flow 3 (Map Browse)
6. Guest may click "Rate a location" or "Contribute" CTA
7. → System issues anon JWT via first API call (X-Auth-Token response header)
   → Token stored in localStorage as 'shetrust_anon_token'
   → Guest now has Anon Contributor status
   → Redirect to /contribute
```

---

## Flow 2: Anon Contributor Journey

### 2.1 Automatic Token Assignment

```
1. Any API call to a protected endpoint (POST /api/ratings)
2. authMiddleware detects: no token in Authorization header
3. Server generates new anonId (UUID v4)
4. Server signs anon JWT: { anonId } — 90 day expiry
5. Server sets X-Auth-Token response header with new JWT
6. Frontend api.js interceptor catches X-Auth-Token
7. Frontend stores in localStorage as 'shetrust_anon_token'
8. All subsequent requests include this token as Bearer
9. Contributions linked to this token's SHA-256 hash in UserTrust
```

### 2.2 Contribution Flow (Full PoE)

```
1. User navigates to /contribute (or clicks "Rate this place" on a location)
2. Contribution form loads

── Step 1: Location Selection ──
3. If navigated from /location/:id → location pre-selected, show location name
4. If navigated directly → show location search input
5. User types location name → debounced GET /api/locations?search=<query>
6. Dropdown shows matching locations with their current overall STI badge
7. User selects location → proceed to Step 2

── Step 2: Visit Context (PoE) ──
8. Form shows:
   a. "When did you visit?" — date picker (max: today, min: 1 year ago)
   b. "What time of day?" — radio: Morning / Afternoon / Evening / Night
9. Validation:
   a. Date must not be in the future
   b. Date must not be more than 1 year old
   c. Time of day must be selected
10. User fills in date + time → proceed to Step 3

── Step 3: Recall Questions ──
11. System displays 4 recall questions (based on selected time slot):
    a. "What was the crowd level?" → Low / Medium / High
    b. "How was the lighting?" → Well-lit / Dim / Dark
    c. "Were businesses open nearby?" → Yes / Some / No
    d. "How would you describe the activity?" → Normal / Unusual crowd / Very deserted / Other
12. Optional: "Any specific observations?" (text area, max 200 chars)
13. User answers questions → answers stored as recallAnswers object
14. Progress indicator shows "3 of 4 steps"

── Step 4: Safety Rating ──
15. Form shows rating sliders/inputs:
    a. Lighting quality (1–10) — pre-filled suggestion based on recall if lightingCondition answered
    b. Crowd behavior (1–10)
    c. Police visibility (1–10)
    d. Incident level (0–10, higher = more incidents witnessed)
    e. Network availability (0–10, optional)
16. Optional comment (max 500 chars)
17. Optional experience tags (checkboxes): well_lit, poorly_lit, crowded, deserted, etc.
18. "Submit Rating" button

── Submission ──
19. Client POSTs to /api/ratings with all PoE + rating fields
20. Server computes ECS (synchronous, < 50ms)
21. Server returns 201 with { ratingId, rawSTI, ecs }
22. Client shows success confirmation:
    a. "Thank you for contributing to SheTrust"
    b. Shows ECS confidence meter (visual, no exact number)
    c. "Your experience confidence: [Meter visual]"
    d. Shows updated location STI if available (may be unchanged if <3 total ratings)
23. CTAs: "Rate another location" | "View this location's full profile"
```

---

## Flow 3: Map Browse Journey

### 3.1 Map Loading

```
1. User navigates to /map
2. Map component loads Mapbox GL
3. Default center: Bengaluru [77.5946, 12.9716], zoom: 12
4. GET /api/locations/heatmap?slot=<currentSlot>&city=Bengaluru
   → currentSlot computed from local time (morning: 6-12, afternoon: 12-17, evening: 17-21, night: 21-6)
5. Heatmap circles render:
   → STI null or SZCI-only: grey circle, no STI label
   → STI ≥ 8 (safe): green
   → STI 5–7.9 (moderate): yellow/amber
   → STI < 5 (risky): red
6. Time slot selector displayed: Morning | Afternoon | Evening | Night
   → Defaults to current time slot
7. City selector (currently only "Bengaluru")
```

### 3.2 Map Interaction

```
8. User clicks/taps a location marker
9. Location popup appears:
   a. Location name + type icon
   b. Current time slot STI badge (or SZCI-based indicator if community data sparse)
   c. Community rating count for this slot
   d. If community count < 10: SZCI badge shown as "Infrastructure: X.X/10"
      with label "Based on X community ratings + infrastructure data"
   e. "View full profile" link → /location/:id
   f. "Rate this location" button → /contribute?locationId=<id>
10. User dismisses popup by clicking elsewhere on map
```

### 3.3 Real-time Map Updates

```
11. Socket.io client connected to backend
12. Listens for 'heatmap-update' event:
    { locationId, timeSlot, sti, category, ratingCount, location }
13. On event: if matching current slot filter → update marker color/size
14. No page reload required
```

---

## Flow 4: Location Detail Journey

### 4.1 Location Detail Page (`/location/:id`)

```
1. User navigates to /location/:id (from map popup or search)
2. Parallel API calls:
   a. GET /api/locations/:id → location data + timeSlots
   b. GET /api/locations/:id/composite → SZCI-blended scores per slot
3. Page renders:

── Header ──
4. Location name, area, city
5. Location type badge (metro station, park, etc.)
6. "Rate this location" button

── Score Section ──
7. Current time slot auto-selected (or first slot with data)
8. Tab row: Morning | Afternoon | Evening | Night
9. Per selected slot:
   a. If communityCount ≥ 10:
      → Show community STI only (large, colored badge)
      → "Based on X community experiences"
   b. If communityCount 3–9:
      → Show composite score (community + SZCI blend)
      → Show split: "Community: X.X" + "Infrastructure: Y.Y"
      → Confidence indicator: "Growing confidence — X community ratings"
      → SZCI component breakdown collapsible
   c. If communityCount < 3:
      → Show SZCI score ONLY as "Infrastructure readiness: X.X/10"
      → Clear label: "No community data yet for this time"
      → "Be the first to rate this location during [slot]"
      → NEVER show STI-style coloring for SZCI-only display

── Factor Breakdown ──
10. If community data exists (≥ 3):
    Average lighting: [bar] | Average crowd: [bar]
    Police visibility: [bar] | Incident level: [bar]

── SZCI Breakdown (Infrastructure Readiness) ──
11. Collapsible section "Infrastructure Support Details"
12. Shows:
    - Police station: X.X/10 (Nearest: ~Xm)
    - Hospital: X.X/10 (Nearest: ~Xm)
    - Transport: X.X/10 (Nearest: ~Xm)
    - Pharmacy: X.X/10 (Nearest: ~Xm)
    - 24×7 stores: X.X/10 (Nearest: ~Xm)
13. Label: "Infrastructure data last updated: [date]"
14. Label: "This is NOT a safety score — it reflects emergency service accessibility"

── Recent Insights (NLP-derived) ──
15. If comments exist with NLP analysis:
    Shows aggregated tags: "Frequently mentioned: well_lit, crowded, police_patrolling"

── STI Trend Chart ──
16. GET /api/locations/:id/history?slot=<current>&days=30
17. Simple line chart showing STI over last 30 days for selected slot
```

---

## Flow 5: Authentication Flow

### 5.1 Signup Flow

```
1. User clicks "Create account" from any CTA
2. Navigates to /signup
3. Form: Name (private), Email (private), Password
4. User submits

── Client validation ──
5. Name: 2–50 chars
6. Email: valid format
7. Password: min 6 chars

── Server side (POST /api/auth/signup) ──
8. Check email uniqueness → 409 if exists
9. Hash password (bcrypt, salt 12)
10. Generate pseudonym (pseudonymGenerator.js):
    a. Random adjective from adjectives list
    b. Random animal/nature word from second list
    c. Random 2-digit number (10–99)
    d. Concatenate: "SafeFox21"
    e. Check uniqueness in User collection
    f. Retry up to 5 times with different combinations
    g. If all collisions: append 3rd digit
11. Create User document with pseudonym, reputationScore: 0, contributionCount: 0
12. If anonToken provided in request: link hash to anonTokenHash
13. Sign user JWT (userId) → 30d expiry
14. Return 201 with JWT + safe user object (NO email, NO name in response)

── Client side ──
15. Store JWT as 'shetrust_auth_token' in localStorage
16. Store user object as 'shetrust_user' in localStorage
17. AuthContext updates state
18. Redirect to / (home) or to original destination
```

### 5.2 Login Flow

```
1. User navigates to /login
2. Form: Email, Password
3. POST /api/auth/login
4. Server validates credentials
5. Return JWT + safe user object
6. Client stores + redirects as per signup flow
```

### 5.3 Logout Flow

```
1. User clicks logout
2. POST /api/auth/logout (invalidates any server-side session records)
3. Client removes 'shetrust_auth_token' and 'shetrust_user' from localStorage
4. AuthContext sets user → null
5. Redirect to /
6. Note: anon token ('shetrust_anon_token') is retained — user can still browse
```

### 5.4 Token Migration (Anon → Registered)

```
1. User has contributed anonymously (anon token in localStorage)
2. User creates account
3. Signup request includes anonToken from localStorage
4. Server stores hashToken(anonToken) as User.anonTokenHash
5. Existing Rating documents with this tokenHash now attributable to the account
6. UserTrust record for that tokenHash gets userId linked
7. TRS history carries over to the new account
```

---

## Flow 6: SZCI Computation Flow (System)

### 6.1 Trigger: New Location Created

```
1. POST /api/locations (admin) creates new Location document
2. Location creation hook triggers sziEngine.scheduleRefresh(locationId)
3. sziEngine runs async (non-blocking):

── Data Fetch (sziDataFetcher.js) ──
4. Get Location.location.coordinates [lng, lat]
5. If SZCI_DATA_SOURCE=overpass:
   a. Build Overpass QL queries:
      police stations: node["amenity"="police"](around:1000,lat,lng)
      hospitals: node["amenity"~"hospital|clinic"](around:2000,lat,lng)
      metro/bus: node["public_transport"~"station|stop"](around:500,lat,lng)
      pharmacies: node["amenity"="pharmacy"](around:1000,lat,lng)
      24h shops: node["shop"]["opening_hours"~"24/7"](around:500,lat,lng)
   b. Execute queries (with 5s timeout, retry once)
   c. Parse results: count + calculate nearest distance

── Score Computation (sziEngine.js) ──
6. For each component, score = distanceToScore(nearestMeters, maxRadius):
   police:     score = max(0, 10 - (nearestMeters / 100))  // 0m→10, 1000m→0
   hospital:   score = max(0, 10 - (nearestMeters / 200))  // 0m→10, 2000m→0
   transport:  score = max(0, 10 - (nearestMeters / 50))   // 0m→10, 500m→0
   pharmacy:   score = max(0, 10 - (nearestMeters / 100))  // 0m→10, 1000m→0
   stores:     score = max(0, 10 - (nearestMeters / 50))   // 0m→10, 500m→0
   
7. Null components (no data found) are excluded from average
8. szcScore = average of non-null component scores
9. dataCompleteness = count of non-null components

── Storage ──
10. Upsert LocationSZCI document
11. Update Location.szciLastRefreshed (denormalized)

── Failure handling ──
12. If Overpass API fails: set LocationSZCI.refreshError, increment refreshAttempts
13. Retry scheduled for 6 hours later
14. Location remains usable — SZCI just shows null
```

### 6.2 Trigger: Scheduled Refresh

```
1. Every SZCI_REFRESH_HOURS (48h default) — can be a cron job or startup check
2. Query: LocationSZCI.find({ lastRefreshed: { $lt: new Date(now - 48h) } })
3. For each stale location: repeat Flow 6.1 steps 4–14
4. Batch size: 10 at a time to avoid overloading Overpass API
5. 5 second delay between batches
```

---

## Flow 7: Trust Update Flow (Updated for PoE)

```
1. Rating submitted → rawSTI computed → Rating saved → 201 returned
2. Async: updateLocationSTI(locationId, timeSlot) called

── updateLocationSTI ──
3. Fetch all Rating documents: { locationId, timeSlot, isIncluded: true }
4. For each rating: fetch UserTrust.trs (default 0.5 if not found)
5. Compute trust-weighted averages for all factors
6. Apply network and sentiment adjustments
7. STI = max(0, min(10, weighted_formula_result))
8. Update Location.timeSlots[slot].sti, category, ratingCount, avg factors, lastUpdated
9. Recompute Location.overallSTI
10. Save STIHistory snapshot
11. Emit socket 'heatmap-update'

── updateUserTRS ──
12. Load UserTrust for submitter's tokenHash
13. Get location slot's current STI (consensus)
14. If |rawSTI - consensusSTI| ≤ 2: consensusMatches++
15. Else: flaggedRatings++
16. totalRatings++
17. avgECS update: avgECS = (avgECS * (totalRatings-1) + ecs) / totalRatings
18. Call recomputeTRS() — now includes ECS bonus
19. Save UserTrust

── reputationEngine.js (if userId linked) ──
20. If UserTrust.userId is set:
21. Compute reputationScore from:
    a. avgECS contribution (max 25 points): avgECS * 25
    b. Consensus rate (max 40 points): (consensusMatches/totalRatings) * 40
    c. Contribution volume (max 20 points): min(totalRatings, 20) * 1
    d. Low flag rate (max 15 points): (1 - flaggedRatings/max(totalRatings,1)) * 15
22. reputationScore = sum capped at 100
23. Derive reputationLevel from score
24. Update User.reputationScore, User.reputationLevel, User.contributionCount
```

---

## Flow 8: Public Profile Journey

### 8.1 Viewing a Profile

```
1. User clicks contributor pseudonym anywhere (e.g., future feature: comment attribution)
2. Or navigates directly to /profile/SafeFox21
3. GET /api/profile/SafeFox21
4. Response: { pseudonym, reputationLevel, reputationLevelLabel, contributionCount, memberSince }
5. Page shows:
   - Large pseudonym display
   - Reputation level badge (e.g. "Trusted Contributor")
   - "X contributions to SheTrust"
   - Member since [month year]
   - NO location history, NO email, NO real name
```

---

## Flow 9: Score Generation Flow (Technical Detail)

### 9.1 Composite Score Computation (for display)

```
Input: locationId, timeSlot
1. Fetch Location.timeSlots[slot]:
   communitySTI = slot.sti (null if < 3 ratings)
   communityCount = slot.ratingCount
2. Fetch LocationSZCI.szcScore

── Composite weight decision ──
3. THRESHOLD = SZCI_COMMUNITY_THRESHOLD (default: 10)
4. szcWeight = max(0, 1 - (communityCount / THRESHOLD))
5. communityWeight = 1 - szcWeight

── Score assembly ──
6. If communitySTI is null AND szcScore is null:
   → compositeScore = null, category = 'unrated', dataSource = 'none'
7. If communitySTI is null AND szcScore is not null:
   → compositeScore = szcScore, category = null, dataSource = 'szci_only'
   → MUST NOT display as safety category
8. If communitySTI is not null AND szcScore is null:
   → compositeScore = communitySTI, category = slot.category, dataSource = 'community_only'
9. If both present:
   → compositeScore = szcWeight * szcScore + communityWeight * communitySTI
   → category = categorize(compositeScore)
   → dataSource = 'blended'

── Output ──
10. Return { compositeScore, category, communitySTI, communityCount, szcScore, szcWeight, dataSource, message }
    message construction:
      dataSource='szci_only': "Infrastructure readiness data only — be the first to rate this location"
      dataSource='community_only': "Based on X community ratings"
      dataSource='blended': "Based on X community ratings + infrastructure data"
      dataSource='none': "No data yet for this location"
```

---

## Flow 10: Edge Cases and Failure Modes

### 10.1 Rating Submission Failures

| Scenario | Behavior |
|----------|----------|
| User rates same location+slot within 6 hours | 429 with human-readable cooldown message |
| Invalid PoE date (future date) | 400 with "Visit date cannot be in the future" |
| Invalid PoE date (>1 year ago) | 400 with "Visit date must be within the last year" |
| visitDate provided but visitTimeSlot not matching timeSlot | Warning stored, ECS timeScore reduced; request still accepted |
| All recall answers skipped | ECS recallScore = 0; request accepted with reduced ECS |
| SZCI fetch fails | Rating proceeds normally; no SZCI update attempted |
| Socket emit fails | Rating saved, STI updated; real-time update silently fails |
| NLP analysis fails | Rating saved; nlpAnalysis remains null |

### 10.2 Map Empty States

| Scenario | Display |
|----------|---------|
| Location has 0 community ratings, 0 SZCI data | Grey marker, no score shown |
| Location has 0 community ratings, SZCI available | Blue/neutral marker, "Infrastructure only" label |
| Location has 1–2 community ratings (below STI threshold) | Grey marker + small count indicator |
| Location has ≥ 3 community ratings | Colored marker with STI |

### 10.3 Pseudonym Collision Handling

```
1. Generate candidate: "SafeFox21"
2. Query User.exists({ pseudonym: "SafeFox21" })
3. If exists: regenerate with new random values
4. Retry up to 5 times
5. If 5 collisions: append extra random digit to last part → "SafeFox215"
6. Log warning if >3 retries (signals word list exhaustion)
```

### 10.4 SZCI Data Unavailability

```
- Overpass API timeout (5s): Set LocationSZCI.refreshError = "timeout", retry in 6h
- Overpass API 429 (rate limit): Set error, exponential backoff: 6h → 12h → 24h
- No POIs found within radius: scores remain null, dataCompleteness = 0, dataSource = "unavailable"
  → UI shows "Infrastructure data unavailable for this location"
- All components null: szcScore = null, do not display SZCI widget
```

### 10.5 Token Expiry

```
- Anon JWT expires (90 days): New token issued on next request via X-Auth-Token header
  → Old UserTrust record remains (historical contributions preserved)
  → New token gets fresh UserTrust starting at trs = 0.5
- User JWT expires (30 days): /api/auth/me returns 401
  → Client clears localStorage token + user
  → User returned to Guest state
  → AuthContext redirects to /login on protected route access
```
