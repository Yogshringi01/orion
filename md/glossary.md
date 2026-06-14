# File: glossary.md
# SheTrust — Glossary
**Version:** 3.0 | **Authority:** Supporting reference. Defines terminology used across all documents.
**Cross-references:** All documents. When a term is used in prd.md, algorithms.md, or backend_schema.md, this glossary is the authoritative definition.

> **AGENT INSTRUCTION:** When a term appears undefined in a specification, look it up here before making an assumption. If a term is missing, add it to this file with an `[ASSUMPTION]` marker and the reasoning.

---

## A

**Adjacent Slot**
A time slot that is immediately before or after another slot in the daily sequence. Morning and Afternoon are adjacent. Evening and Night are adjacent. Morning and Night are NOT adjacent (they are opposite slots). Used in ECS `timeScore` computation.
- See also: `timeScore`, `visitTimeSlot`

**Anchor Contributor**
The highest reputation level label. Assigned when `reputationScore ≥ 81`. An anchor contributor's ratings carry the highest TRS weight in STI calculations and represent the most trusted voices in the community.
- See also: Reputation Level, TRS

**Anonymous Contributor**
A user who submits ratings without a registered account. Identified by an anon JWT token (auto-issued by the server). Has a corresponding UserTrust record keyed by their token hash. Can upgrade to a registered account while preserving TRS history.
- Contrast with: Guest User, Registered Contributor

**Area**
A sub-district or neighbourhood identifier attached to a Location document. Example: "Koramangala", "Indiranagar". Used for search indexing and map grouping.

---

## B

**Baseline ECS**
A default ECS value of 0.3 assigned when no PoE data is provided (empty contribution form). Used for backward compatibility with pre-v3.0 ratings and for users who skip all optional PoE fields.
- Formula reference: `algorithms.md §4.2`

**Blended Score**
A composite score computed from both community STI and SZCI data, weighted by `szcWeight` and `communityWeight`. Used when a location has some community ratings (1–9 per slot) but has not yet reached the SZCI threshold.
- See also: Composite Score, szcWeight

---

## C

**Category**
A qualitative classification of a location's STI score. Three valid values:
- `safe` — STI ≥ 8.0
- `moderate` — STI ≥ 5.0, < 8.0
- `risky` — STI < 5.0
- `unrated` — no community data; no category assigned
Note: Category MUST NOT be applied to SZCI-only scores (`dataSource = 'szci_only'`).

**Cold Start Problem**
The problem faced by new or sparse locations that have zero community ratings, making the map empty and the platform useless for first-time users in those areas. Solved in v3.0 by SZCI.

**Comment**
An optional free-text field submitted with a rating (max 500 characters). Analysed by the Gemini NLP engine for sentiment, tags, and incident type. Also contributes a small `narrativeScore` to ECS (max 0.10 weight, max 0.3 score).

**Community Count**
The number of valid (isIncluded=true) community ratings for a specific location+timeSlot combination. Used to compute `szcWeight`. The threshold at which SZCI weight drops to zero is `SZCI_COMMUNITY_THRESHOLD` (default: 10).
- Stored as: `Location.timeSlots[slot].ratingCount`

**Community STI**
The trust-weighted average safety score derived solely from community ratings, as opposed to the composite (blended) score. Published only when `ratingCount ≥ 3`. Stored as `Location.timeSlots[slot].sti`.
- See also: STI, Composite Score

**Composite Score**
The display-time score that blends community STI and SZCI, weighted by the decay curve. Computed at request time by `sziEngine.computeCompositeScore()`. Never stored permanently — always computed from current data.
- Formula reference: `algorithms.md §7`

**Confidence Indicator**
A UI element that tells users how the displayed score was derived (community data only, infrastructure data only, or a blend). Required by FR-SZCI-07 and FR-SZCI-08.

**consensusMatches**
A count in UserTrust tracking how many of a contributor's ratings fell within ±2 STI points of the location consensus at submission time. High consensusMatches → high TRS.

**consensusSTI**
The STI value of a location+slot at the moment a new rating is submitted (i.e., before the new rating is incorporated). Used to determine whether the new rating agrees with or deviates from community consensus.

**ContributionPoE**
A MongoDB document (separate collection) that stores the full PoE metadata for a single rating submission — for audit and analytics. Linked 1:1 to a Rating via `ratingId`. Non-fatal if creation fails.
- Model: `backend/models/ContributionPoE.js`

**contributionCount**
A denormalized field on the User document tracking how many ratings the user has submitted. Incremented by `reputationEngine.updateUserReputation()` on each submission.

**crowdBehavior**
A required rating factor (1–10) assessing the behaviour of people present at the location. Higher = better (more normal/safe-feeling behaviour). Contributes 30% to rawSTI.

**crowdLevel**
A recall question answer (low/medium/high) assessing crowd density at the time of visit. Contributes to `recallScore` in ECS.

---

## D

**dataCompleteness**
An integer (0–5) on the LocationSZCI document indicating how many of the 5 SZCI components had valid data. Used in the UI to indicate data quality.

**dataSource**
A field returned in composite score responses indicating how the displayed score was derived:
- `'none'` — no community data, no SZCI data
- `'szci_only'` — SZCI data only; no community ratings
- `'community_only'` — community STI only; no SZCI data
- `'blended'` — weighted combination of both

**dateScore**
An ECS component score (0–1) reflecting how recently the user visited the location. Fresher visits score higher. Weight: 0.35 in the ECS formula.
- Formula reference: `algorithms.md §4.1`

**Decay Curve**
The relationship between community count and SZCI weight. At 0 community ratings, SZCI weight = 1.0. At 10 community ratings, SZCI weight = 0.0. Linear decay: `szcWeight = max(0, 1 - count/THRESHOLD)`.

---

## E

**ECS (Experience Confidence Score)**
A numeric score (0.0–1.0) that estimates the likelihood that a rating contribution originates from a genuine, recent personal experience. Computed server-side by `poeEngine.js`. Not a verification of physical presence.
- Formula reference: `algorithms.md §4`
- Stored: `Rating.ecs`, `ContributionPoE.ecs`

**ecsBonus**
An additive bonus applied to TRS when a contributor's `avgECS > 0.6`. Maximum bonus: 0.10. Formula: `(avgECS - 0.6) * 0.25`.
- Formula reference: `algorithms.md §3`

**ecsBreakdown**
A sub-document on the Rating record storing the individual component scores (dateScore, timeScore, recallScore, narrativeScore) that composed the final ECS. For transparency and future auditing.

**Emerging Contributor**
A reputation level label for users with `reputationScore` 21–40. Second lowest level.

**Emergency Readiness**
Permitted SZCI UI language. Refers to how accessible emergency services are from a location, based on proximity to police stations and hospitals.

**Established Contributor**
A reputation level label for users with `reputationScore` 61–80. Second highest level.

---

## F

**flaggedRatings**
A count in UserTrust of ratings where `|rawSTI - consensusSTI| > 2` (the contribution deviated significantly from community consensus). High flaggedRatings → lower TRS.

**isFlagged**
A Boolean on UserTrust. Set to `true` when `trs < 0.3 AND totalRatings ≥ 5`. When flagged, all future ratings by this contributor have `isIncluded = false` and are excluded from STI computation. Does not delete historical ratings.

**incidentWeight**
A required rating factor (0–10). Higher values indicate more incidents witnessed. Inverted in STI formula: `0.20 * (10 - incidentWeight)`. Higher incidents → lower STI.

**Infrastructure Readiness**
Permitted SZCI UI language. Describes how well an area is supported by essential services (police, hospitals, transport, pharmacies, 24h stores), not how safe it is.

**isIncluded**
A Boolean flag on the Rating document. Default: `true`. Set to `false` when the contributor's UserTrust is flagged (TRS < 0.3, totalRatings ≥ 5). Excluded ratings are retained for historical audit but not used in STI computation.

---

## L

**lighting**
A required rating factor (1–10) assessing how well-lit the location was during the visit. Higher = better lighting. Contributes 30% to rawSTI.

**lightingCondition**
A recall question answer (well_lit/dim/dark) about ambient lighting during the visit. Contributes to `recallScore` in ECS.

**Location**
A specific geographic point of interest in Bengaluru that can be rated. Has a type (metro station, park, road, etc.), GeoJSON coordinates, and four TimeSlotSTI sub-documents (one per time slot).

**LocationSZCI**
A MongoDB document (one per Location) storing the SZCI scores, component proximity data, and refresh metadata. Linked to Location via `locationId`.
- Model: `backend/models/LocationSZCI.js`

---

## M

**memberSince**
A field in the public profile response formatted as `YYYY-MM` (e.g., "2024-01"). Derived from `User.createdAt.toISOString().slice(0, 7)`. Never exposes the full timestamp.

**Morning / Afternoon / Evening / Night**
The four time slots used throughout SheTrust:
- Morning: 06:00–12:00
- Afternoon: 12:00–17:00
- Evening: 17:00–21:00
- Night: 21:00–06:00
Used in: Rating.timeSlot, Rating.visitTimeSlot, Location.timeSlots, heatmap endpoint queries.

---

## N

**narrativeScore**
An ECS component score (0–0.3 max) reflecting comment length and quality. Intentionally capped low — text is easy to fabricate. Weight: 0.10 in ECS formula.
- Formula reference: `algorithms.md §4.1`

**networkAvailability**
An optional rating factor (0–10) assessing mobile network strength at the location. Stored on Rating but not currently included in rawSTI formula. Reserved for future regression analysis.

**New Contributor**
The lowest reputation level label. Assigned when `reputationScore < 21`. Also the default for all new accounts.

**NLP Analysis**
Automated analysis of rating comments by Gemini 2.5 Flash. Extracts: incidentType, severity, sentiment, tags. Stored as `Rating.nlpAnalysis`. Non-fatal — rating saves even if NLP fails.

---

## O

**Overpass API**
The default data source for SZCI infrastructure proximity data. Uses OpenStreetMap (OSM) data. Free, no API key required. Query endpoint: `https://overpass-api.de/api/interpreter`. 
- See also: `sziDataFetcher.js`, ADR-007

**overallSTI**
A denormalized field on the Location document representing the average STI across all rated time slots. Recomputed after each `updateLocationSTI()` call.

---

## P

**Persona**
A representative user archetype used to inform design decisions. SheTrust v3.0 personas: Sanya (daily commuter), Priya (new resident), Meera (consistent contributor).

**PII (Personally Identifiable Information)**
In SheTrust's context: email, real name, raw anon tokens, GPS coordinates at user level. None of these may appear in any public API response.

**PoE (Proof of Experience)**
A flow and scoring system that estimates the likelihood that a contribution originates from a genuine experience. Consists of: visit date capture, visit time capture, recall questions, ECS computation.
- See also: ECS, poeEngine

**poeEngine**
The backend service (`backend/services/poeEngine.js`) responsible for computing ECS from PoE input data. Runs synchronously on the rating submission path.

**policeVisibility**
A required rating factor (1–10) assessing observed police or security presence at the location. Higher = more visible police. Contributes 20% to rawSTI.

**Pseudonym**
A system-generated unique username assigned to registered users at account creation. Format: `{Adjective}{Noun}{NN}` (e.g., SafeFox21, AmberTrail88). Maximum 20 alphanumeric characters. The only public identifier for registered users.

---

## R

**rawSTI**
The per-rating STI value computed from a single submission using the weighted formula:  
`rawSTI = 0.30*lighting + 0.30*crowdBehavior + 0.20*policeVisibility + 0.20*(10-incidentWeight)`  
Computed in a Mongoose pre-save hook on the Rating model. Range: 0–10.

**Recall Questions**
A set of standardised questions in the PoE flow that ask contributors to recall observable environmental conditions at the time of their visit. Examples: crowd level, lighting, open businesses, observed activity. Answers contribute to `recallScore`.

**recallAnswers**
A sub-document on the Rating document storing recall question responses: crowdLevel, lightingCondition, businessesOpen, activityObserved, additionalDetail.

**recallScore**
An ECS component score (0–1) reflecting how many of the 4 standard recall questions were answered. Bonus of 0.15 for `additionalDetail ≥ 20 characters`. Weight: 0.30 in ECS formula.
- Formula reference: `algorithms.md §4.1`

**Registered Contributor**
A user with a full account (email + password). Has a pseudonym, reputationScore, and UserTrust record linked via userId. Can accumulate reputation over time.
- Contrast with: Anonymous Contributor, Guest User

**Reputation Score**
An integer (0–100) per registered contributor computed from four components: ECS quality (max 25), consensus rate (max 40), contribution volume capped at 20 (max 20 pts), and low flag rate (max 15). Stored on User.reputationScore. Not publicly displayed as a number — only as a level label.
- Formula reference: `algorithms.md §5`

**Reputation Level**
A qualitative label derived from `reputationScore`. Five levels: New Contributor (0–20), Emerging Contributor (21–40), Trusted Contributor (41–60), Established Contributor (61–80), Anchor Contributor (81–100).
- Stored as enum on User.reputationLevel
- Displayed on public profile via `reputationLevelLabel`

---

## S

**scheduleRefresh**
A non-blocking wrapper function in `sziEngine.js` that invokes `refreshSZCI()` via `setImmediate`. Must be called instead of `await refreshSZCI()` in any request handler context. (ADR-005)

**STI (Safety Trust Index)**
The primary community-derived safety score (0–10) for a location per time slot. Trust-weighted average of all included ratings. Published only when ≥ 3 valid ratings exist for that slot. Categories: safe (≥8), moderate (≥5), risky (<5).

**STIHistory**
A time-series collection of STI snapshots per location+slot. Used for trend charts. Appended after each `updateLocationSTI()` call. Frozen in v3.0 — no schema changes.

**stiEngine**
The backend utility (`backend/utils/stiEngine.js`) responsible for: computing trust-weighted STI per location+slot, updating UserTrust (TRS), and triggering reputation updates. Modified in v3.0 to pass ECS into the TRS update pathway.

**SZCI (Safe Zone Cover Index)**
An infrastructure proximity score (0–10) per location derived from distances to police stations, hospitals, transport nodes, pharmacies, and 24h stores. SZCI is NOT a safety score — it measures infrastructure readiness/accessibility.
- Formula reference: `algorithms.md §6`

**SZCI_COMMUNITY_THRESHOLD**
An environment variable (default: 10) controlling the community rating count at which SZCI weight drops to 0. Set via `.env`: `SZCI_COMMUNITY_THRESHOLD=10`.

**szcScore**
The composite SZCI score (0–10 or null) stored on LocationSZCI, representing the average of available component scores.

**szcWeight**
The weight applied to the SZCI component in the composite display score. Formula: `max(0, 1 - communityCount / THRESHOLD)`. Ranges from 1.0 (no community data) to 0.0 (≥ threshold community ratings).

---

## T

**Time Slot**
One of four daily periods used to categorise ratings: morning, afternoon, evening, night. Each location has four TimeSlotSTI sub-documents, one per slot.

**timeScore**
An ECS component score (0–1) reflecting whether the user's reported visit time matches the rating's time slot. Exact match = 1.0; adjacent slot = 0.5; non-adjacent = 0.25; no visit time = 0.
- Formula reference: `algorithms.md §4.1`

**tokenHash**
The SHA-256 hash of a raw JWT token (anon or user). The only form in which tokens are stored in the database. Never the raw token. Used as the primary key in UserTrust and as `userToken` in Rating.

**TRS (Trust Reliability Score)**
A per-contributor score (0.1–0.98) estimating the reliability and integrity of their contributions. Computed from consensus rate and ECS average. High TRS → higher weight in STI computation.
- Formula reference: `algorithms.md §3`

**Trusted Contributor**
A reputation level label for users with `reputationScore` 41–60. Middle level.

---

## U

**UserTrust**
A MongoDB document per contributor (keyed by tokenHash) tracking: TRS, total ratings, consensus matches, flagged ratings, avgECS, and (for registered users) userId. The trust backbone of the platform.
- Model: `backend/models/UserTrust.js`

---

## V

**visitDate**
An optional field submitted with a rating indicating when the user visited the location. Must not be in the future. Must be within the past year (older visits are blocked at the route level). Feeds into `dateScore`.

**visitTimeSlot**
An optional field submitted with a rating indicating the time of day during the visit (morning/afternoon/evening/night). Compared to the rating's timeSlot to compute `timeScore`. A mismatch reduces ECS but does not block submission.

---

## X–Z

**X-Auth-Token**
An HTTP response header set by the auth middleware when a new anon JWT is issued. The frontend intercepts this header in `api.js` and stores the token in localStorage as `shetrust_anon_token`.

---

## Forbidden Terms Reference

The following terms are explicitly banned in SZCI-related UI code and API responses:

| Banned Term | Why | Use Instead |
|-------------|-----|-------------|
| "safe" | Implies personal safety guarantee | "infrastructure support", "readiness" |
| "unsafe" | Implies danger assessment | "limited infrastructure", "low readiness" |
| "safety score" | Conflates SZCI with STI | "infrastructure score", "readiness score" |
| "risk level" | Risk assessment from infrastructure alone | "accessibility level" |
| "dangerous" | Harm language not derivable from POI proximity | N/A — do not describe areas |
| "security" (personal) | Implies personal protection | "emergency service access" |

Reference: `agent_rules.md RULE A-02`, `decisions.md ADR-001`
