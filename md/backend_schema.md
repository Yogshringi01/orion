# File: backend_schema.md
# SheTrust — Backend Schema
**Version:** 3.0 | **Authority:** Third-tier. Governs all data models, API contracts, and database decisions.
**Cross-references:** prd.md (privacy requirements PR-01 to PR-07), trd.md (infrastructure requirements)

---

## Part 1: Existing Models (Confirmed from Repository)

### 1.1 User Model (`backend/models/User.js`)

**Current fields:**
```
id              ObjectId        PK, auto-generated
name            String          required, trim, 2–50 chars
email           String          required, unique, lowercase, trim — PRIVATE
password        String          required, min 6 chars — select: false (never returned)
avatar          String          null default
anonTokenHash   String          null default, SHA-256 hash of prior anon JWT
isVerified      Boolean         default false
role            String          enum: ['user','moderator','admin'], default 'user'
lastLogin       Date            null default
pushSubscription {endpoint, keys: {p256dh, auth}}  — never expose to client
notifPrefs      Object          {pushEnabled, emailEnabled, stiDropAlerts, weeklyDigest, zoneAlerts, alertThreshold}
ratedLocationIds [ObjectId]     refs to Location, denormalized for alert queries
createdAt       Date
updatedAt       Date (timestamps)
```

**Methods:**
- `pre('save')` — bcrypt password hashing, salt=12
- `comparePassword(candidate)` — bcrypt compare
- `toSafeObject()` — strips password, anonTokenHash, pushSubscription

---

### 1.2 Location Model (`backend/models/Location.js`)

**Current fields:**
```
id              ObjectId        PK
name            String          required, trim, max 200
area            String          e.g. "Koramangala"
city            String          default 'Bengaluru'
type            String          enum: ['metro_station','bus_stop','market','park','road','residential','commercial','other']
location        GeoJSON Point   coordinates: [longitude, latitude] — 2dsphere index
timeSlots       [TimeSlotSTI]   array of 4 sub-documents (morning/afternoon/evening/night)
totalRatings    Number          default 0
overallSTI      Number          null default, recomputed across all rated slots
isVerified      Boolean         default false (admin-verified)
tags            [String]        e.g. ["well_lit","police_patrol"]
createdAt       Date
updatedAt       Date
```

**TimeSlotSTI sub-document:**
```
slot            String          enum: morning/afternoon/evening/night
sti             Number          null if < 3 ratings, 0–10
category        String          enum: safe/moderate/risky/unrated
ratingCount     Number          default 0
avgLighting     Number          null
avgCrowd        Number          null
avgPolice       Number          null
avgIncident     Number          null
lastUpdated     Date            null
```

**Indexes:** `2dsphere` on location, text on name+area, compound on city+timeSlots.slot

---

### 1.3 Rating Model (`backend/models/Rating.js`)

**Current fields:**
```
id                  ObjectId        PK
locationId          ObjectId        FK → Location, index
userToken           String          SHA-256 hash of anon/user JWT — NEVER raw token
timeSlot            String          enum: morning/afternoon/evening/night
lighting            Number          1–10, required
crowdBehavior       Number          1–10, required
policeVisibility    Number          1–10, required
incidentWeight      Number          0–10, required (higher = more incidents = worse)
networkAvailability Number          0–10, null if not provided
rawSTI              Number          computed pre-save: 0.30*L + 0.30*C + 0.20*P + 0.20*(10-I)
comment             String          max 500, default ''
nlpAnalysis         Object          {incidentType, severity, sentiment, tags, processedAt}
tags                [String]        enum values: well_lit, poorly_lit, crowded, deserted, etc.
trsAtSubmission     Number          TRS of submitter at time of submission, default 0.5
isIncluded          Boolean         default true; false = excluded from STI
submittedAt         GeoJSON Point   optional GPS coords at submission time
createdAt           Date
```

**Pre-save hook:** `rawSTI = 0.30*L + 0.30*C + 0.20*P + 0.20*(10-I)` (rounded to 1 decimal)

---

### 1.4 UserTrust Model (`backend/models/UserTrust.js`)

**Current fields:**
```
id                  ObjectId        PK
tokenHash           String          SHA-256 hash — unique index
trs                 Number          0.0–1.0, default 0.5 (Trust Reliability Score)
totalRatings        Number          default 0
consensusMatches    Number          ratings within ±2 of location consensus
flaggedRatings      Number          outlier ratings
isFlagged           Boolean         default false; true when TRS < 0.3 AND totalRatings ≥ 5
flagReason          String          null default
lastActivity        Date
createdAt           Date
```

**Method:** `recomputeTRS()` — ratio = consensusMatches/totalRatings → TRS = max(0.1, min(0.98, ratio))

---

### 1.5 STIHistory Model (`backend/models/STIHistory.js`)

**Current fields (NO CHANGES):**
```
id              ObjectId        PK
locationId      ObjectId        FK → Location, index
timeSlot        String          enum: morning/afternoon/evening/night
sti             Number
category        String          enum: safe/moderate/risky/unrated
ratingCount     Number
recordedAt      Date            index
```

**Compound index:** `{locationId, timeSlot, recordedAt: -1}`

---

## Part 2: Updated Existing Models

### 2.1 User Model — Updates

**New fields to ADD:**

```javascript
// Pseudonymous public identity
pseudonym: {
  type: String,
  unique: true,
  sparse: true,       // sparse: some legacy docs may lack it briefly during migration
  trim: true,
  maxlength: 20,
  match: /^[A-Za-z0-9]+$/  // alphanumeric only, no spaces
},

// Reputation system (v3.0)
reputationScore: {
  type: Number,
  default: 0,
  min: 0,
  max: 100
},

// Denormalized contribution count (updated on each submission)
contributionCount: {
  type: Number,
  default: 0,
  min: 0
},

// Reputation level label (derived, stored for fast display)
reputationLevel: {
  type: String,
  enum: ['new_contributor', 'emerging_contributor', 'trusted_contributor', 
         'established_contributor', 'anchor_contributor'],
  default: 'new_contributor'
}
```

**Updated `toSafeObject()` method:**
```javascript
UserSchema.methods.toSafeObject = function() {
  const obj = this.toObject();
  // Strip ALL private fields — this is the public-safe version
  delete obj.password;
  delete obj.anonTokenHash;
  delete obj.pushSubscription;
  delete obj.email;         // NEW: email stripped from public representation
  delete obj.name;          // NEW: real name stripped from public representation
  delete obj.notifPrefs;
  delete obj.ratedLocationIds;
  return obj;
};
```

**New method:**
```javascript
UserSchema.methods.toPublicProfile = function() {
  return {
    pseudonym:         this.pseudonym,
    reputationLevel:   this.reputationLevel,
    contributionCount: this.contributionCount,
    // TRS not exposed directly; surfaced as trust level label via UserTrust
  };
};
```

**New index:**
```javascript
UserSchema.index({ pseudonym: 1 }, { unique: true, sparse: true });
```

---

### 2.2 Rating Model — Updates

**New fields to ADD:**

```javascript
// Proof of Experience (PoE) — visit context
visitDate: {
  type: Date,
  default: null,
  // Validation: must not be in the future; not older than 1 year
},

visitTimeSlot: {
  type: String,
  enum: ['morning', 'afternoon', 'evening', 'night', null],
  default: null,
  // Should match timeSlot field; collected separately to detect consistency
},

recallAnswers: {
  crowdLevel:       { type: String, enum: ['low', 'medium', 'high', null], default: null },
  lightingCondition:{ type: String, enum: ['well_lit', 'dim', 'dark', null], default: null },
  businessesOpen:   { type: String, enum: ['yes', 'some', 'no', null], default: null },
  activityObserved: { type: String, enum: ['normal', 'unusual_crowd', 'deserted', 'other', null], default: null },
  additionalDetail: { type: String, maxlength: 200, default: '' }
},

// Experience Confidence Score (PoE output)
ecs: {
  type: Number,
  default: 0.3,     // 0.3 = baseline for no PoE data (existing ratings backfill)
  min: 0.0,
  max: 1.0
},

// ECS breakdown (for transparency)
ecsBreakdown: {
  dateScore:     { type: Number, default: null },   // 0–1
  timeScore:     { type: Number, default: null },   // 0–1
  recallScore:   { type: Number, default: null },   // 0–1
  narrativeScore:{ type: Number, default: null },   // 0–1
}
```

---

### 2.3 UserTrust Model — Updates

**New fields to ADD:**

```javascript
// Tracks ECS history for reputation computation
avgECS: {
  type: Number,
  default: 0.3,
  min: 0.0,
  max: 1.0
},

ecsWeightedContributions: {
  type: Number,
  default: 0  // sum of ECS values across all contributions
},

// Link to User account (null for pure anonymous contributors)
userId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User',
  default: null,
  index: true,
  sparse: true
}
```

**Updated `recomputeTRS()` method:**
```javascript
UserTrustSchema.methods.recomputeTRS = function() {
  if (this.totalRatings < 3) {
    this.trs = 0.5;
    return;
  }
  const consensusRatio = this.consensusMatches / this.totalRatings;
  // ECS bonus: high average ECS (>0.6) adds up to 0.1 to TRS
  const ecsBonus = this.avgECS > 0.6 ? (this.avgECS - 0.6) * 0.25 : 0;
  this.trs = Math.max(0.1, Math.min(0.98, consensusRatio + ecsBonus));
  this.isFlagged = this.trs < 0.3 && this.totalRatings >= 5;
};
```

---

## Part 3: New Models

### 3.1 LocationSZCI Model (`backend/models/LocationSZCI.js`)

**Purpose:** Store Safe Zone Cover Index data per location, refreshed independently of community ratings.

```javascript
const LocationSZCISchema = new mongoose.Schema({
  locationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Location',
    required: true,
    unique: true,    // one SZCI record per location
    index: true
  },

  // SZCI component scores (0–10 each, null if data unavailable)
  components: {
    policeProximity: {
      score:        { type: Number, min: 0, max: 10, default: null },
      nearestMeters:{ type: Number, default: null },  // distance to nearest police station
      count:        { type: Number, default: 0 }       // count within search radius
    },
    hospitalProximity: {
      score:        { type: Number, min: 0, max: 10, default: null },
      nearestMeters:{ type: Number, default: null },
      count:        { type: Number, default: 0 }
    },
    transportProximity: {
      score:        { type: Number, min: 0, max: 10, default: null },
      nearestMeters:{ type: Number, default: null },
      count:        { type: Number, default: 0 }
    },
    pharmacyAvailability: {
      score:        { type: Number, min: 0, max: 10, default: null },
      nearestMeters:{ type: Number, default: null },
      count:        { type: Number, default: 0 }
    },
    allHoursStores: {
      score:        { type: Number, min: 0, max: 10, default: null },
      nearestMeters:{ type: Number, default: null },
      count:        { type: Number, default: 0 }
    }
  },

  // Composite SZCI score (0–10, weighted average of components with available data)
  szcScore: {
    type: Number,
    min: 0,
    max: 10,
    default: null
  },

  // How many components had data (out of 5)
  dataCompleteness: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },

  // Data source used
  dataSource: {
    type: String,
    enum: ['overpass', 'google', 'manual', 'unavailable'],
    default: 'unavailable'
  },

  // Refresh tracking
  lastRefreshed: {
    type: Date,
    default: null,
    index: true   // index for scheduled refresh queries
  },
  refreshError: {
    type: String,
    default: null   // last error message if refresh failed
  },
  refreshAttempts: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

LocationSZCISchema.index({ lastRefreshed: 1 });
```

**SZCI Score Meanings (NOT safety, infrastructure readiness):**
- 8–10: High infrastructure support
- 5–7: Moderate infrastructure support
- 3–4: Limited infrastructure support
- 0–2: Minimal infrastructure support
- null: No data available

---

### 3.2 ContributionPoE Model (`backend/models/ContributionPoE.js`)

**Purpose:** Store PoE metadata alongside a rating without modifying the core Rating model structure. Linked 1:1 to Rating.

> **Architecture Note:** PoE fields (visitDate, recallAnswers, ecs) are ALSO embedded in the Rating model (added in section 2.2) for performance. ContributionPoE exists as a separate collection for detailed PoE audit and future analytics. Rating.ecs is the authoritative ECS value used in STI computation.

```javascript
const ContributionPoESchema = new mongoose.Schema({
  ratingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Rating',
    required: true,
    unique: true,
    index: true
  },

  // Linked user token (hashed)
  userToken: {
    type: String,
    required: true,
    index: true
  },

  // Visit context (raw inputs for ECS computation)
  visitDate: {
    type: Date,
    default: null
  },
  visitTimeSlot: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', 'night', null],
    default: null
  },

  // ECS component scores (computed at submission time)
  dateScore: {
    type: Number,
    min: 0, max: 1,
    default: null
  },
  timeScore: {
    type: Number,
    min: 0, max: 1,
    default: null
  },
  recallScore: {
    type: Number,
    min: 0, max: 1,
    default: null
  },
  narrativeScore: {
    type: Number,
    min: 0, max: 1,
    default: null
  },

  // Final ECS (authoritative value, duplicated from Rating.ecs)
  ecs: {
    type: Number,
    min: 0, max: 1,
    default: 0.3
  },

  // Full recall answers (more detail than Rating.recallAnswers)
  recallAnswers: {
    crowdLevel:       { type: String, enum: ['low', 'medium', 'high', null], default: null },
    lightingCondition:{ type: String, enum: ['well_lit', 'dim', 'dark', null], default: null },
    businessesOpen:   { type: String, enum: ['yes', 'some', 'no', null], default: null },
    activityObserved: { type: String, enum: ['normal', 'unusual_crowd', 'deserted', 'other', null], default: null },
    additionalDetail: { type: String, maxlength: 200, default: '' }
  },

  createdAt: { type: Date, default: Date.now }
}, { timestamps: false });
```

---

## Part 4: API Contracts

### 4.1 Authentication Endpoints

#### POST /api/auth/signup
**Request:**
```json
{
  "name": "string (2–50 chars, PRIVATE)",
  "email": "string (valid email, PRIVATE)",
  "password": "string (min 6 chars)",
  "anonToken": "string (optional, prior anon JWT to link)"
}
```
**Response 201:**
```json
{
  "success": true,
  "token": "JWT string (30d expiry)",
  "user": {
    "_id": "ObjectId",
    "pseudonym": "SafeFox21",
    "role": "user",
    "reputationLevel": "new_contributor",
    "reputationScore": 0,
    "contributionCount": 0,
    "createdAt": "ISO date"
  }
}
```
> Note: email and name are NOT returned in the user object.

**Response 409:** Email already exists
**Response 400:** Validation error

---

#### POST /api/auth/login
**Request:**
```json
{ "email": "string", "password": "string" }
```
**Response 200:**
```json
{
  "success": true,
  "token": "JWT string",
  "user": {
    "_id": "ObjectId",
    "pseudonym": "SafeFox21",
    "role": "user",
    "reputationLevel": "trusted_contributor",
    "reputationScore": 45,
    "contributionCount": 23
  }
}
```

---

#### GET /api/auth/me
**Headers:** `Authorization: Bearer <token>`
**Response 200:**
```json
{
  "success": true,
  "user": {
    "_id": "ObjectId",
    "pseudonym": "SafeFox21",
    "role": "user",
    "reputationLevel": "trusted_contributor",
    "reputationScore": 45,
    "contributionCount": 23,
    "notifPrefs": { ... }
  }
}
```
> Note: email and name are NOT included even for authenticated users.

---

### 4.2 Location Endpoints

#### GET /api/locations
**Query params:** `slot`, `category`, `city`, `lat`, `lng`, `radius`, `search`, `limit`, `page`
**Response 200:** (existing structure, unchanged)

#### GET /api/locations/:id
**Response 200:**
```json
{
  "success": true,
  "data": {
    "_id": "ObjectId",
    "name": "Koramangala 5th Block Metro",
    "area": "Koramangala",
    "city": "Bengaluru",
    "type": "metro_station",
    "location": { "type": "Point", "coordinates": [77.61, 12.93] },
    "timeSlots": [...],
    "totalRatings": 12,
    "overallSTI": 7.2,
    "isVerified": true,
    "tags": ["well_lit"],
    "szci": {
      "szcScore": 8.1,
      "dataCompleteness": 4,
      "components": {
        "policeProximity": { "score": 7, "nearestMeters": 450 },
        "hospitalProximity": { "score": 9, "nearestMeters": 800 },
        "transportProximity": { "score": 10, "nearestMeters": 0 },
        "pharmacyAvailability": { "score": 8, "nearestMeters": 120 },
        "allHoursStores": { "score": null, "nearestMeters": null }
      },
      "lastRefreshed": "ISO date"
    }
  }
}
```

#### GET /api/locations/:id/composite
**Purpose:** Returns time-slot composite scores (SZCI-blended STI)
**Response 200:**
```json
{
  "success": true,
  "data": {
    "locationId": "ObjectId",
    "szcScore": 8.1,
    "timeSlots": [
      {
        "slot": "evening",
        "communitySTI": 6.8,
        "communityCount": 5,
        "szcWeight": 0.5,
        "compositeScore": 7.45,
        "compositeCategory": "moderate",
        "dataSource": "blended",
        "message": "Based on 5 community ratings + infrastructure data"
      }
    ]
  }
}
```

---

### 4.3 Rating Endpoints

#### POST /api/ratings
**Headers:** `Authorization: Bearer <token>`
**Request (updated):**
```json
{
  "locationId": "ObjectId",
  "timeSlot": "morning|afternoon|evening|night",
  "lighting": 7,
  "crowdBehavior": 6,
  "policeVisibility": 5,
  "incidentWeight": 2,
  "networkAvailability": 8,
  "comment": "optional string, max 500",
  "tags": ["well_lit", "crowded"],
  "visitDate": "2024-06-01",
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
**Response 201:**
```json
{
  "success": true,
  "message": "Rating submitted successfully",
  "data": {
    "ratingId": "ObjectId",
    "rawSTI": 7.2,
    "ecs": 0.78,
    "locationName": "Koramangala Metro",
    "timeSlot": "evening",
    "isNewToken": false
  }
}
```

---

### 4.4 SZCI Endpoints

#### GET /api/szci/:locationId
**Response 200:**
```json
{
  "success": true,
  "data": {
    "locationId": "ObjectId",
    "szcScore": 8.1,
    "dataCompleteness": 4,
    "dataSource": "overpass",
    "components": { ... },
    "lastRefreshed": "ISO date",
    "label": "High infrastructure support",
    "description": "This area has nearby emergency services and good transit access."
  }
}
```
**Response 404:** No SZCI data for this location yet

#### POST /api/szci/:locationId/refresh (admin only)
**Headers:** `Authorization: Bearer <admin token>`
**Response 200:** Refreshed SZCI data

---

### 4.5 Profile Endpoints

#### GET /api/profile/:username
**Purpose:** Public contributor profile. No auth required. No PII.
**Response 200:**
```json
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
```
**Response 404:** Username not found

---

## Part 5: Error Format Standard

All errors follow this envelope:
```json
{
  "success": false,
  "error": "Human-readable error message"
}
```

**HTTP Status Codes Used:**
| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Validation error / bad request |
| 401 | Unauthenticated (login required) |
| 403 | Unauthorized (insufficient role) |
| 404 | Resource not found |
| 409 | Conflict (duplicate) |
| 429 | Rate limited |
| 500 | Server error |

---

## Part 6: Database Relationships

```
User (1) ──────────── (0..1) UserTrust (via userId FK — new)
User (1) ──────────── (many) Rating (via ratedLocationIds denorm)
Location (1) ──────── (many) Rating (locationId FK)
Location (1) ──────── (1) LocationSZCI (locationId FK unique)
Location (1) ──────── (many) STIHistory (locationId FK)
Rating (1) ─────────── (0..1) ContributionPoE (ratingId FK unique)
UserTrust (1) ────────  (keyed by tokenHash — not ObjectId FK)
```

---

## Part 7: Sensitive Fields

| Field | Model | Sensitivity | Rule |
|-------|-------|-------------|------|
| password | User | Critical | `select: false`, bcrypt hashed |
| email | User | High | Never in public API response |
| name | User | High | Never in public API response |
| anonTokenHash | User | High | Never in public API response |
| pushSubscription | User | Medium | Never in any API response |
| tokenHash | UserTrust | Medium | Never exposed — internal use only |
| userToken | Rating | Medium | SHA-256 hash only — raw token never stored |
| visitDate | Rating/PoE | Low | Not publicly displayed per prd.md PR-05 |
| recallAnswers | Rating/PoE | Low | Not publicly displayed |

---

## Part 8: Migration Checklist

| Step | Action | Risk | Rollback |
|------|--------|------|---------|
| M-01 | Add `pseudonym` field to User (sparse) | Low | Remove field |
| M-02 | Backfill pseudonyms for existing users | Low | Set to null |
| M-03 | Add `reputationScore`, `reputationLevel`, `contributionCount` to User | Low | Remove fields |
| M-04 | Backfill `contributionCount` from Rating.count per userToken | Medium | Reset to 0 |
| M-05 | Add `ecs`, `ecsBreakdown`, `visitDate`, `visitTimeSlot`, `recallAnswers` to Rating | Low | Remove fields |
| M-06 | Backfill `ecs = 0.3` for all existing Ratings | Low | Reset |
| M-07 | Add `avgECS`, `ecsWeightedContributions`, `userId` to UserTrust | Low | Remove fields |
| M-08 | Create LocationSZCI documents for all existing Locations | Low | Drop collection |
| M-09 | Trigger SZCI fetch for all existing locations | Low | Wait for next scheduled refresh |
