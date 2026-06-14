# File: algorithms.md
# SheTrust — Algorithm Definitions
**Version:** 3.0 | **Authority:** Supporting reference for backend_schema.md and implementation_plan.md.
**Cross-references:** backend_schema.md (implementation), prd.md (trust requirements TR-01 to TR-06)

> **AGENT INSTRUCTION:** This document contains the authoritative mathematical definitions for every scoring algorithm. When implementing, transcribe these formulas exactly. Do not optimize or simplify without a confirmed requirement change.

---

## 1. Raw STI (Safety Trust Index) — Existing, Unchanged

**Formula (pre-save hook on Rating model):**
```
rawSTI = 0.30 * lighting
       + 0.30 * crowdBehavior
       + 0.20 * policeVisibility
       + 0.20 * (10 - incidentWeight)

rawSTI = round(rawSTI, 1)  // 1 decimal place
rawSTI ∈ [0, 10]
```

**Inputs:**
- `lighting` ∈ [1, 10]
- `crowdBehavior` ∈ [1, 10]
- `policeVisibility` ∈ [1, 10]
- `incidentWeight` ∈ [0, 10] (higher = more incidents = worse)
- `networkAvailability` ∈ [0, 10] (currently excluded from rawSTI — stored separately)

**Output:** rawSTI ∈ [0.0, 10.0]

**Note:** Dynamic regression weights from `stiWeights.js` are used in the *location-level* STI computation (trust-weighted), not in rawSTI.

---

## 2. Location STI — Existing, Trust-Weighted

**Computed in `stiEngine.js` → `updateLocationSTI(locationId, timeSlot)`**

```
For each rating R in { location, timeSlot, isIncluded: true }:
  trs_R = UserTrust.trs for R.userToken (default 0.5 if not found)
  
totalWeight = Σ trs_R
weightedLighting  = Σ (R.lighting         * trs_R) / totalWeight
weightedCrowd     = Σ (R.crowdBehavior    * trs_R) / totalWeight
weightedPolice    = Σ (R.policeVisibility * trs_R) / totalWeight
weightedIncident  = Σ (R.incidentWeight   * trs_R) / totalWeight

STI = w_L * weightedLighting
    + w_C * weightedCrowd
    + w_P * weightedPolice
    + w_I * (10 - weightedIncident)

// where w_L, w_C, w_P, w_I come from stiWeights.js (dynamic regression)

STI = max(0, min(10, STI))
STI = round(STI, 1)

category:
  STI >= 8.0 → 'safe'
  STI >= 5.0 → 'moderate'
  STI < 5.0  → 'risky'
  
Minimum 3 valid ratings required before STI is published (else null)
```

---

## 3. TRS (Trust Reliability Score) — Updated in v3.0

**Computed in `UserTrust.recomputeTRS()` method**

```
if totalRatings < 3:
  trs = 0.5  // baseline — not enough data
  return

consensusRatio = consensusMatches / totalRatings

// ECS bonus: avgECS > 0.6 adds up to 0.1 to TRS
ecsBonus = avgECS > 0.6 ? (avgECS - 0.6) * 0.25 : 0
// Maximum ecsBonus: (1.0 - 0.6) * 0.25 = 0.10

trs = max(0.1, min(0.98, consensusRatio + ecsBonus))

isFlagged = trs < 0.3 AND totalRatings >= 5
```

**Variables:**
- `consensusMatches`: count of ratings where `|rawSTI - consensusSTI| ≤ 2`
- `flaggedRatings`: count of ratings where deviation > 2
- `avgECS`: rolling average ECS across all contributions (updated each submission)
- `trs` ∈ [0.1, 0.98]

**Consensus determination:**
```
After each rating submission:
  consensusSTI = current Location.timeSlots[slot].sti (before this rating is included)
  If |rawSTI - consensusSTI| ≤ 2: consensusMatches++
  Else: flaggedRatings++
  totalRatings++
```

---

## 4. ECS (Experience Confidence Score) — New in v3.0

**Computed in `poeEngine.js` → `computeECS(data)`**

### 4.1 Component Scores

**dateScore — How recent was the visit?**
```
if no visitDate: dateScore = 0

daysAgo = (Date.now() - visitDate.getTime()) / 86400000

dateScore =
  daysAgo <= 7   → 1.0   (this week)
  daysAgo <= 30  → 0.8   (this month)
  daysAgo <= 90  → 0.6   (this quarter)
  daysAgo <= 180 → 0.4   (this half-year)
  daysAgo <= 365 → 0.2   (this year)
  else           → 0.0   (blocked at route level; should never reach poeEngine)
```

**timeScore — Does the reported visit time match the rating slot?**
```
if no visitTimeSlot: timeScore = 0

ADJACENT_SLOTS = {
  morning:   ['afternoon'],
  afternoon: ['morning', 'evening'],
  evening:   ['afternoon', 'night'],
  night:     ['evening']
}

timeScore =
  visitTimeSlot === ratingTimeSlot              → 1.0  (exact match)
  ADJACENT_SLOTS[ratingTimeSlot].includes(visitTimeSlot) → 0.5  (adjacent)
  else                                          → 0.25 (non-adjacent)
```

**recallScore — How completely did the user recall observable details?**
```
RECALL_FIELDS = ['crowdLevel', 'lightingCondition', 'businessesOpen', 'activityObserved']

if no recallAnswers: recallScore = 0

answered = count of RECALL_FIELDS where value != null
base = answered / 4  // 0, 0.25, 0.5, 0.75, or 1.0

additionalDetailBonus =
  recallAnswers.additionalDetail.trim().length >= 20 → 0.15
  else → 0

recallScore = min(1.0, base + additionalDetailBonus)
```

**narrativeScore — Does the comment show contextual knowledge?**
```
if no comment or comment.trim() === '': narrativeScore = 0

charCount = comment.trim().length

narrativeScore =
  charCount >= 100 → 0.3  (max — text alone cannot verify presence)
  charCount >= 50  → 0.2
  charCount >= 20  → 0.1
  else             → 0.0
```

### 4.2 ECS Composite Formula
```
ECS_raw = 0.35 * dateScore
        + 0.25 * timeScore
        + 0.30 * recallScore
        + 0.10 * narrativeScore

ECS = max(0.0, min(1.0, ECS_raw))

// Baseline rule: if ECS_raw = 0 (no PoE data provided), set ECS = 0.3
// This baseline preserves backward compatibility with existing ratings
if ECS_raw === 0:
  ECS = 0.3
```

### 4.3 Weight Rationale
| Component | Weight | Rationale |
|-----------|--------|-----------|
| dateScore | 0.35 | Recency is the strongest credibility signal — recent memory is more accurate |
| recallScore | 0.30 | Observable environmental details are location-specific and hard to guess |
| timeScore | 0.25 | Time consistency validates the slot rating; mismatches reduce credibility |
| narrativeScore | 0.10 | Narrative alone is easy to fabricate; low weight intentional |

### 4.4 ECS Range Interpretation
| Range | Label | Meaning |
|-------|-------|---------|
| 0.75–1.0 | High | Strong visit context; detailed recall; recent experience |
| 0.55–0.74 | Good | Partial context; reasonable recall |
| 0.35–0.54 | Moderate | Limited context or older visit |
| 0.00–0.34 | Low | Minimal or no visit evidence; near-baseline weight |

---

## 5. Reputation Score — New in v3.0

**Computed in `reputationEngine.js` → `computeReputation(userTrust)`**

```
if totalRatings === 0:
  return { reputationScore: 0, reputationLevel: 'new_contributor' }

ecsContribution  = avgECS * 25                                           // max 25 pts
consensusRate    = (consensusMatches / totalRatings) * 40                // max 40 pts
volumeContrib    = min(totalRatings, 20) * 1                             // max 20 pts
lowFlagRate      = (1 - flaggedRatings / max(totalRatings, 1)) * 15      // max 15 pts

reputationScore  = round(min(100, ecsContribution + consensusRate + volumeContrib + lowFlagRate))
```

**Component rationale:**
| Component | Max | Rationale |
|-----------|-----|-----------|
| ECS contribution | 25 | High-quality verified experiences signal trustworthy contributor |
| Consensus rate | 40 | Agreement with community is the strongest trust signal |
| Volume (capped) | 20 | Contribution count matters but caps at 20 to prevent gaming |
| Low flag rate | 15 | Avoiding outlier ratings demonstrates honest participation |

**Reputation Level Derivation:**
```
reputationScore >= 81 → 'anchor_contributor'      (label: 'Anchor Contributor')
reputationScore >= 61 → 'established_contributor' (label: 'Established Contributor')
reputationScore >= 41 → 'trusted_contributor'     (label: 'Trusted Contributor')
reputationScore >= 21 → 'emerging_contributor'    (label: 'Emerging Contributor')
reputationScore < 21  → 'new_contributor'         (label: 'New Contributor')
```

---

## 6. SZCI (Safe Zone Cover Index) — New in v3.0

**Computed in `sziEngine.js` → `computeSZCIScore(rawData)`**

### 6.1 Component Scoring
```
Each component uses: score = max(0, 10 - (nearestMeters / scaleFactor))

police:    scaleFactor = 100  // 0m → 10, 1000m → 0
hospital:  scaleFactor = 200  // 0m → 10, 2000m → 0
transport: scaleFactor = 50   // 0m → 10, 500m  → 0
pharmacy:  scaleFactor = 100  // 0m → 10, 1000m → 0
stores:    scaleFactor = 50   // 0m → 10, 500m  → 0

If nearestMeters is null (no POI found): component score = null (excluded from average)
```

**Score examples:**
| Distance | Police Score | Hospital Score | Transport Score |
|----------|-------------|----------------|-----------------|
| 0m | 10.0 | 10.0 | 10.0 |
| 100m | 9.0 | 9.5 | 8.0 |
| 500m | 5.0 | 7.5 | 0.0 |
| 1000m | 0.0 | 5.0 | 0.0 |
| 2000m | 0.0 | 0.0 | 0.0 |

### 6.2 SZCI Composite Score
```
availableScores = [police, hospital, transport, pharmacy, stores].filter(s => s !== null)

if availableScores.length === 0:
  szcScore = null
else:
  szcScore = round(sum(availableScores) / availableScores.length, 1)

dataCompleteness = availableScores.length  // 0 to 5
```

### 6.3 SZCI Interpretation (Infrastructure Readiness Only)
```
szcScore >= 8 → 'High infrastructure support'
szcScore >= 5 → 'Moderate infrastructure support'
szcScore >= 3 → 'Limited infrastructure support'
szcScore >= 0 → 'Minimal infrastructure support'
szcScore null → 'Infrastructure data unavailable'
```

> **CRITICAL:** These labels describe infrastructure/accessibility ONLY. They MUST NOT be interpreted as safety assessments.

---

## 7. Composite Score (SZCI + Community Blend) — New in v3.0

**Computed in `sziEngine.js` → `computeCompositeScore(locationId, timeSlot)`**

```
THRESHOLD = process.env.SZCI_COMMUNITY_THRESHOLD || 10

communityCount = Location.timeSlots[slot].ratingCount
communitySTI   = Location.timeSlots[slot].sti        // null if < 3 ratings
szcScore       = LocationSZCI.szcScore               // null if no data

// Weight calculation
szcWeight       = max(0, 1 - (communityCount / THRESHOLD))
communityWeight = 1 - szcWeight

// Score assembly
Case: communitySTI null AND szcScore null
  → compositeScore = null, category = 'unrated', dataSource = 'none'

Case: communitySTI null AND szcScore not null
  → compositeScore = szcScore, category = null, dataSource = 'szci_only'
  → MUST NOT display safety category label
  → UI must label as 'Infrastructure readiness' only

Case: communitySTI not null AND szcScore null
  → compositeScore = communitySTI, category = slot.category, dataSource = 'community_only'

Case: both not null
  → compositeScore = round(szcWeight * szcScore + communityWeight * communitySTI, 1)
  → category = categorize(compositeScore)
  → dataSource = 'blended'

// Category function:
categorize(score):
  score >= 8.0 → 'safe'
  score >= 5.0 → 'moderate'
  score < 5.0  → 'risky'
```

**Decay curve (szcWeight vs communityCount):**
```
communityCount = 0  → szcWeight = 1.00 (SZCI fully dominant)
communityCount = 1  → szcWeight = 0.90
communityCount = 3  → szcWeight = 0.70
communityCount = 5  → szcWeight = 0.50
communityCount = 7  → szcWeight = 0.30
communityCount = 9  → szcWeight = 0.10
communityCount ≥ 10 → szcWeight = 0.00 (community fully dominant)
```

---

## 8. TRS Impact on STI (Existing Logic, Documented for Clarity)

When a contributor has `isFlagged = true` (TRS < 0.3, totalRatings ≥ 5):
- Rating.isIncluded is set to false
- Rating is excluded from `updateLocationSTI` computation
- This does NOT delete the rating — it is retained for historical audit

When a contributor's TRS increases above 0.3 after being flagged:
- isFlagged set to false
- Previously excluded ratings are NOT retroactively re-included (handled by the `isIncluded` flag — admin can restore)

---

## 9. Haversine Formula (used in SZCI distance computation)

```javascript
function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2)
          + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
          * Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // distance in meters
}
```
