# File: api_contracts.md
# SheTrust — API Contracts
**Version:** 3.0 | **Authority:** Supporting reference. Expands backend_schema.md Part 4 with complete request/response examples, error codes, and contract rules.
**Cross-references:** backend_schema.md §4 (primary source), trd.md §8 (requirements), app_flow.md (behaviour context)

> **AGENT INSTRUCTION:** This file is the implementation reference for API endpoint developers. For field-level schema definitions (types, validation rules), defer to backend_schema.md. This file adds: complete curl examples, all error codes, rate-limit behaviour, and backwards-compatibility notes.

---

## Global Contract Rules

### Response Envelope
Every endpoint returns this envelope:
```json
{
  "success": true | false,
  "data": { ... } | null,
  "error": "Human-readable string" | null
}
```
There are NO exceptions. A 500 error returns:
```json
{ "success": false, "data": null, "error": "Internal server error" }
```

### Authentication Header
```
Authorization: Bearer <JWT token>
```
If no Authorization header is present and the endpoint allows anonymous access, the server issues a new anon JWT via the `X-Auth-Token` response header.

### Content-Type
All requests with a body: `Content-Type: application/json`
All responses: `Content-Type: application/json`

### PII Rule (ABSOLUTE)
No response at any endpoint may contain:
- `email`
- `name` (real name)
- `anonTokenHash`
- `pushSubscription`
- Raw JWT tokens
- GPS coordinates at user level

This rule applies even to authenticated responses. Violation is a P0 bug.

---

## 1. Authentication API

### POST /api/auth/signup

**Rate limit:** 10 requests / 15 min per IP

**Request:**
```json
{
  "name": "Priya Sharma",
  "email": "priya@example.com",
  "password": "mypassword",
  "anonToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| name | string | Yes | 2–50 chars |
| email | string | Yes | Valid email format |
| password | string | Yes | Min 6 chars |
| anonToken | string | No | Prior anon JWT to link |

**Response 201 — Success:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "_id": "64a7f9c2e8b4d1234567890a",
    "pseudonym": "AmberFox21",
    "role": "user",
    "reputationLevel": "new_contributor",
    "reputationScore": 0,
    "contributionCount": 0,
    "createdAt": "2024-06-01T10:23:45.000Z"
  }
}
```

**MUST NOT contain:** `email`, `name`, `password`, `anonTokenHash`

**Response 400 — Validation Error:**
```json
{ "success": false, "error": "Name must be at least 2 characters" }
```

**Response 409 — Duplicate Email:**
```json
{ "success": false, "error": "Email already registered" }
```

**Backwards Compatibility:** This endpoint did not previously return `pseudonym`, `reputationLevel`, or `reputationScore`. These fields are additive — existing clients that ignore extra fields are unaffected.

---

### POST /api/auth/login

**Rate limit:** 10 requests / 15 min per IP

**Request:**
```json
{
  "email": "priya@example.com",
  "password": "mypassword"
}
```

**Response 200 — Success:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "_id": "64a7f9c2e8b4d1234567890a",
    "pseudonym": "AmberFox21",
    "role": "user",
    "reputationLevel": "trusted_contributor",
    "reputationScore": 52,
    "contributionCount": 23
  }
}
```

**Response 401 — Invalid Credentials:**
```json
{ "success": false, "error": "Invalid credentials" }
```

---

### GET /api/auth/me

**Auth:** Required (user JWT)

**Response 200:**
```json
{
  "success": true,
  "user": {
    "_id": "64a7f9c2e8b4d1234567890a",
    "pseudonym": "AmberFox21",
    "role": "user",
    "reputationLevel": "trusted_contributor",
    "reputationScore": 52,
    "contributionCount": 23,
    "notifPrefs": {
      "pushEnabled": false,
      "emailEnabled": false,
      "stiDropAlerts": true,
      "weeklyDigest": false,
      "zoneAlerts": false,
      "alertThreshold": 6
    }
  }
}
```

**MUST NOT contain:** `email`, `name`, `password`, `anonTokenHash`, `pushSubscription`

**Response 401:** Token expired or invalid

---

### POST /api/auth/logout

**Auth:** Optional

**Response 200:**
```json
{ "success": true, "data": null, "error": null }
```

Note: Anon token in localStorage is NOT cleared by this endpoint — only the user JWT.

---

## 2. Locations API

### GET /api/locations

**Auth:** Not required  
**Query Parameters:**

| Param | Type | Description | Default |
|-------|------|-------------|---------|
| slot | string | morning/afternoon/evening/night | current time-based slot |
| category | string | safe/moderate/risky | all |
| city | string | City filter | Bengaluru |
| lat | number | Center latitude | — |
| lng | number | Center longitude | — |
| radius | number | Radius in meters | 5000 |
| search | string | Text search on name+area | — |
| limit | number | Results per page | 20 |
| page | number | Page number | 1 |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64a7f9c2e8b4d123456789ab",
      "name": "Koramangala Metro Station",
      "area": "Koramangala",
      "city": "Bengaluru",
      "type": "metro_station",
      "location": { "type": "Point", "coordinates": [77.6167, 12.9352] },
      "overallSTI": 7.2,
      "totalRatings": 34,
      "isVerified": true,
      "tags": ["well_lit", "police_patrol"]
    }
  ],
  "pagination": { "total": 47, "page": 1, "limit": 20, "pages": 3 }
}
```

---

### GET /api/locations/heatmap

**Auth:** Not required  
**Query Parameters:** `slot`, `city`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64a7f9c2e8b4d123456789ab",
      "name": "Koramangala Metro Station",
      "location": { "type": "Point", "coordinates": [77.6167, 12.9352] },
      "sti": 7.2,
      "category": "moderate",
      "ratingCount": 12
    }
  ]
}
```

**SZCI-only locations** (no community STI): `sti: null`, `category: null`. Frontend uses neutral/blue marker color for these.

---

### GET /api/locations/:id

**Auth:** Not required

**Response 200:**
```json
{
  "success": true,
  "data": {
    "_id": "64a7f9c2e8b4d123456789ab",
    "name": "Koramangala Metro Station",
    "area": "Koramangala",
    "city": "Bengaluru",
    "type": "metro_station",
    "location": { "type": "Point", "coordinates": [77.6167, 12.9352] },
    "timeSlots": [
      {
        "slot": "morning",
        "sti": 8.1,
        "category": "safe",
        "ratingCount": 8,
        "avgLighting": 8.5,
        "avgCrowd": 7.2,
        "avgPolice": 6.8,
        "avgIncident": 1.2,
        "lastUpdated": "2024-06-01T08:14:22.000Z"
      },
      {
        "slot": "evening",
        "sti": 6.4,
        "category": "moderate",
        "ratingCount": 5,
        "avgLighting": 7.1,
        "avgCrowd": 6.8,
        "avgPolice": 4.2,
        "avgIncident": 2.8,
        "lastUpdated": "2024-06-01T19:45:10.000Z"
      }
    ],
    "overallSTI": 7.2,
    "totalRatings": 34,
    "isVerified": true,
    "tags": ["well_lit"],
    "szci": {
      "szcScore": 8.1,
      "dataCompleteness": 4,
      "dataSource": "overpass",
      "components": {
        "policeProximity": { "score": 7.0, "nearestMeters": 450, "count": 1 },
        "hospitalProximity": { "score": 9.0, "nearestMeters": 800, "count": 2 },
        "transportProximity": { "score": 10.0, "nearestMeters": 0, "count": 1 },
        "pharmacyAvailability": { "score": 8.0, "nearestMeters": 120, "count": 3 },
        "allHoursStores": { "score": null, "nearestMeters": null, "count": 0 }
      },
      "lastRefreshed": "2024-06-01T02:00:00.000Z"
    }
  }
}
```

**If no SZCI data:** `"szci": null` (NOT 404 — location data is still returned)

**Response 404:** Location ID not found

---

### GET /api/locations/:id/composite

**Auth:** Not required  
**Purpose:** Returns SZCI-blended scores for all 4 time slots

**Response 200:**
```json
{
  "success": true,
  "data": {
    "locationId": "64a7f9c2e8b4d123456789ab",
    "szcScore": 8.1,
    "timeSlots": [
      {
        "slot": "morning",
        "communitySTI": 8.1,
        "communityCount": 8,
        "szcScore": 8.1,
        "szcWeight": 0.2,
        "compositeScore": 8.1,
        "compositeCategory": "safe",
        "dataSource": "blended",
        "message": "Based on 8 community ratings + infrastructure data"
      },
      {
        "slot": "afternoon",
        "communitySTI": null,
        "communityCount": 0,
        "szcScore": 8.1,
        "szcWeight": 1.0,
        "compositeScore": 8.1,
        "compositeCategory": null,
        "dataSource": "szci_only",
        "message": "Infrastructure readiness data only — be the first to rate this location"
      },
      {
        "slot": "evening",
        "communitySTI": 6.4,
        "communityCount": 5,
        "szcScore": 8.1,
        "szcWeight": 0.5,
        "compositeScore": 7.25,
        "compositeCategory": "moderate",
        "dataSource": "blended",
        "message": "Based on 5 community ratings + infrastructure data"
      },
      {
        "slot": "night",
        "communitySTI": null,
        "communityCount": 1,
        "szcScore": 8.1,
        "szcWeight": 0.9,
        "compositeScore": 8.1,
        "compositeCategory": null,
        "dataSource": "szci_only",
        "message": "Infrastructure readiness data only — be the first to rate this location"
      }
    ]
  }
}
```

**Note:** When `dataSource = 'szci_only'`, `compositeCategory` is always `null`. The frontend MUST NOT render a colored safety category badge for these slots.

---

### GET /api/locations/:id/history

**Auth:** Not required  
**Query Parameters:** `slot` (required), `days` (default 30)

**Response 200:**
```json
{
  "success": true,
  "data": [
    { "sti": 7.1, "category": "moderate", "ratingCount": 4, "recordedAt": "2024-05-01T00:00:00.000Z" },
    { "sti": 7.4, "category": "moderate", "ratingCount": 5, "recordedAt": "2024-05-15T00:00:00.000Z" },
    { "sti": 6.4, "category": "moderate", "ratingCount": 5, "recordedAt": "2024-06-01T00:00:00.000Z" }
  ]
}
```

---

## 3. Ratings API

### POST /api/ratings

**Auth:** Anonymous token (auto-issued) or user JWT  
**Rate limit:** 20 submissions / 1 hour per token

**Full Request (with PoE):**
```json
{
  "locationId": "64a7f9c2e8b4d123456789ab",
  "timeSlot": "evening",
  "lighting": 7,
  "crowdBehavior": 6,
  "policeVisibility": 5,
  "incidentWeight": 2,
  "networkAvailability": 8,
  "comment": "The area was well lit but police presence was low during my visit last Tuesday evening. Saw a patrol vehicle once.",
  "tags": ["well_lit", "low_police"],
  "visitDate": "2024-05-28",
  "visitTimeSlot": "evening",
  "recallAnswers": {
    "crowdLevel": "medium",
    "lightingCondition": "well_lit",
    "businessesOpen": "yes",
    "activityObserved": "normal",
    "additionalDetail": "Saw police patrol near station entrance"
  }
}
```

**Minimal Request (no PoE — backward compatible):**
```json
{
  "locationId": "64a7f9c2e8b4d123456789ab",
  "timeSlot": "evening",
  "lighting": 7,
  "crowdBehavior": 6,
  "policeVisibility": 5,
  "incidentWeight": 2
}
```

**Required fields:** `locationId`, `timeSlot`, `lighting`, `crowdBehavior`, `policeVisibility`, `incidentWeight`  
**Optional fields:** `networkAvailability`, `comment`, `tags`, `visitDate`, `visitTimeSlot`, `recallAnswers`

**Field validation:**

| Field | Validation |
|-------|-----------|
| locationId | Valid MongoDB ObjectId; location must exist |
| timeSlot | Enum: morning/afternoon/evening/night |
| lighting | Integer 1–10 |
| crowdBehavior | Integer 1–10 |
| policeVisibility | Integer 1–10 |
| incidentWeight | Integer 0–10 |
| networkAvailability | Integer 0–10 (optional) |
| comment | Max 500 chars (optional) |
| visitDate | Date string; not future; not > 365 days ago (optional) |
| visitTimeSlot | Enum: morning/afternoon/evening/night (optional) |
| recallAnswers.crowdLevel | Enum: low/medium/high (optional) |
| recallAnswers.lightingCondition | Enum: well_lit/dim/dark (optional) |
| recallAnswers.businessesOpen | Enum: yes/some/no (optional) |
| recallAnswers.activityObserved | Enum: normal/unusual_crowd/deserted/other (optional) |
| recallAnswers.additionalDetail | Max 200 chars (optional) |

**Response 201 — Success:**
```json
{
  "success": true,
  "message": "Rating submitted successfully",
  "data": {
    "ratingId": "64a8b1c3e9d5e2345678901b",
    "rawSTI": 7.2,
    "ecs": 0.78,
    "locationName": "Koramangala Metro Station",
    "timeSlot": "evening",
    "isNewToken": false
  }
}
```

If `isNewToken: true`, the `X-Auth-Token` response header contains the newly issued anon JWT.

**Response 400 — Future Date:**
```json
{ "success": false, "error": "Visit date cannot be in the future" }
```

**Response 400 — Stale Date:**
```json
{ "success": false, "error": "Visit date must be within the last year" }
```

**Response 400 — Validation Error:**
```json
{ "success": false, "error": "lighting must be between 1 and 10" }
```

**Response 429 — Cooldown (same location+slot within 6h):**
```json
{ "success": false, "error": "You've already rated this location during this time slot recently. Please try again in X hours." }
```

**Response 429 — Rate Limit (20/hour):**
```json
{ "success": false, "error": "Too many requests, please try again later." }
```

---

## 4. SZCI API

### GET /api/szci/:locationId

**Auth:** Not required

**Response 200:**
```json
{
  "success": true,
  "data": {
    "locationId": "64a7f9c2e8b4d123456789ab",
    "szcScore": 8.1,
    "dataCompleteness": 4,
    "dataSource": "overpass",
    "label": "High infrastructure support",
    "description": "This area has nearby emergency services and good transit access.",
    "components": {
      "policeProximity": { "score": 7.0, "nearestMeters": 450, "count": 1 },
      "hospitalProximity": { "score": 9.0, "nearestMeters": 800, "count": 2 },
      "transportProximity": { "score": 10.0, "nearestMeters": 0, "count": 1 },
      "pharmacyAvailability": { "score": 8.0, "nearestMeters": 120, "count": 3 },
      "allHoursStores": { "score": null, "nearestMeters": null, "count": 0 }
    },
    "lastRefreshed": "2024-06-01T02:00:00.000Z"
  }
}
```

**Label derivation (server-side):**
- `szcScore ≥ 8` → "High infrastructure support"
- `szcScore ≥ 5` → "Moderate infrastructure support"
- `szcScore ≥ 3` → "Limited infrastructure support"
- `szcScore ≥ 0` → "Minimal infrastructure support"
- `szcScore null` → "Infrastructure data unavailable"

**Response 404:** No SZCI record for this location
```json
{ "success": false, "error": "No infrastructure data found for this location" }
```

---

### POST /api/szci/:locationId/refresh

**Auth:** Required (admin JWT)

**Response 200:**
```json
{
  "success": true,
  "data": {
    "message": "SZCI refresh scheduled for location 64a7f9c2e8b4d123456789ab",
    "locationId": "64a7f9c2e8b4d123456789ab"
  }
}
```

Note: Refresh is async. This endpoint schedules the refresh and returns immediately. The response does NOT include fresh SZCI data. To get updated data, call GET /api/szci/:locationId after a few seconds.

**Response 403:** Not an admin
```json
{ "success": false, "error": "Insufficient permissions" }
```

---

## 5. Profile API

### GET /api/profile/:username

**Auth:** Not required  
**Path parameter:** `username` — the pseudonym (case-sensitive)

**Response 200:**
```json
{
  "success": true,
  "data": {
    "pseudonym": "AmberFox21",
    "reputationLevel": "trusted_contributor",
    "reputationLevelLabel": "Trusted Contributor",
    "contributionCount": 23,
    "memberSince": "2024-01"
  }
}
```

**Fields returned:** Exactly these 5 fields. Nothing more.  
**Fields NOT returned:** `email`, `name`, `_id`, `reputationScore` (raw number), `createdAt` (full timestamp), `role`

**Response 404:** Username not found
```json
{ "success": false, "error": "Contributor not found" }
```

**reputationLevelLabel mapping:**
| enum value | label |
|-----------|-------|
| new_contributor | New Contributor |
| emerging_contributor | Emerging Contributor |
| trusted_contributor | Trusted Contributor |
| established_contributor | Established Contributor |
| anchor_contributor | Anchor Contributor |

---

## 6. Existing Endpoints (Unchanged in v3.0)

### GET /api/health
```json
{ "status": "ok", "version": "3.0.0", "timestamp": "2024-06-01T12:00:00.000Z" }
```

### GET /api/locations/:id/heatmap
Unchanged from v2.1.0.

### POST /api/auth/logout
Unchanged from v2.1.0. Clears server-side session references.

### /api/chat, /api/survey, /api/admin, /api/notifications, /api/incidents
Frozen — no changes in v3.0. Contracts unchanged.

---

## 7. WebSocket Events

### Server → Client: `heatmap-update`
Emitted after every `updateLocationSTI()` call.
```json
{
  "locationId": "64a7f9c2e8b4d123456789ab",
  "timeSlot": "evening",
  "sti": 6.8,
  "category": "moderate",
  "ratingCount": 6,
  "location": { "type": "Point", "coordinates": [77.6167, 12.9352] }
}
```

**Note:** SZCI updates do NOT emit a WebSocket event. Only community STI changes do.

---

## 8. HTTP Status Code Reference

| Code | Usage in SheTrust |
|------|------------------|
| 200 | Successful GET |
| 201 | Successful POST (resource created) |
| 400 | Validation error / bad request body |
| 401 | No valid auth token (or expired) |
| 403 | Valid token but insufficient role |
| 404 | Resource not found |
| 409 | Conflict (duplicate email at signup) |
| 429 | Rate limit exceeded |
| 500 | Unhandled server error |

---

## 9. Backwards Compatibility Matrix

| Endpoint | v2.1.0 Client Behaviour | v3.0 Change | Breaking? |
|----------|------------------------|-------------|-----------|
| POST /api/auth/signup | Receives `_id`, `role`, `createdAt` | Also receives `pseudonym`, `reputationLevel`, etc. | No — additive |
| POST /api/ratings | Sends `locationId`, `timeSlot`, factors | Also accepts PoE fields | No — all PoE fields optional |
| POST /api/ratings | Receives `ratingId`, `rawSTI` | Also receives `ecs` | No — additive |
| GET /api/locations/:id | Receives location without `szci` | Now includes `szci` (null if not yet computed) | No — additive |
| Old anon JWTs | Issued pre-v3.0 with `{ anonId }` | Still accepted by auth middleware | No — unchanged |
