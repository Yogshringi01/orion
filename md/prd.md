# File: prd.md
# SheTrust — Product Requirements Document
**Version:** 3.0 | **Authority:** Highest product authority. All other documents serve this one.
**Cross-references:** trd.md, backend_schema.md, app_flow.md, implementation_plan.md

---

## 1. Vision

SheTrust is a crowd-verified women's safety intelligence platform that transforms lived experience into actionable, location-specific safety data for women navigating urban India.

It is not a threat-detection system. It is not a replacement for emergency services. It is a community memory — a record of what women actually experienced, at real places, at real times.

---

## 2. Problem Statement

### 2.1 Primary Problem
Women in urban India lack access to granular, time-aware, community-verified safety intelligence about the specific locations they navigate daily — metro stations, markets, parks, roads, commercial areas. Existing solutions are either too broad (city-level crime stats), too official (police records, heavily underreported), or too informal (WhatsApp forwards, unverifiable).

### 2.2 Cold Start Problem (Improvement 1 Target)
New or sparse locations have zero community ratings, making the map empty and the platform useless for first-time users in those areas. Maps with empty/grey zones discourage both browsing and contributing.

### 2.3 Credibility Problem (Improvement 2 Target)
Any user can submit any rating without any evidence of having visited the location. This creates a manipulation surface: coordinated brigading, competitor sabotage, or uninformed guesses masquerading as experience. The current TRS system catches some outliers but does not estimate experience origin.

---

## 3. Product Goals

| Goal | Priority | Metric |
|------|----------|--------|
| Provide time-slot-specific safety intelligence for Bengaluru locations | P0 | Locations with ≥1 rating in each time slot |
| Eliminate map empty zones (cold start) | P0 | 0 "no data" locations on Bengaluru map |
| Reduce unverifiable contributions | P0 | ECS average ≥ 0.55 across all submissions |
| Preserve contributor anonymity | P0 | Zero PII exposed in any public API response |
| Build contributor reputation system without gamification | P1 | Reputation score correlated with ECS and consistency |
| Enable platform expansion beyond Bengaluru | P2 | Parameterised city support in all queries |

---

## 4. Non-Goals (This Version)

- No mobile app (web only)
- No real-time incident alerts (push notifications exist but not expanded)
- No multi-city rollout (Bengaluru only for v3.0)
- No moderator tools beyond existing admin routes
- No direct messaging between users
- No integration with law enforcement systems
- No payment or subscription features
- No social login (Google OAuth, etc.) — email+password only

---

## 5. Personas

### 5.1 Sanya — The Daily Commuter (Primary)
28 years old, software engineer in Koramangala. Uses the metro and autos daily. Wants to know which routes are safer at 9 PM before she leaves office. Does not trust generic crime statistics — wants to know what women like her actually experienced. Willing to contribute 2–3 ratings a week if it takes under 90 seconds.

### 5.2 Priya — The New Resident (Secondary)
23 years old, recently moved to Bengaluru for work. Has no local network to ask about safe areas. Uses SheTrust before exploring new parts of the city. More likely to browse than contribute initially.

### 5.3 Meera — The Consistent Contributor (Trust Anchor)
35 years old, works in women's safety NGO. Rates 10–15 locations per month, always with specific visit context. Over time builds high reputation score. Her contributions carry more weight algorithmically.

---

## 6. Functional Requirements

### 6.1 Core (Existing — Must Preserve)

| ID | Requirement | Status |
|----|-------------|--------|
| FR-01 | Safety rating submission (anonymous or registered) | ✅ Existing |
| FR-02 | STI (Safety Trust Index) calculation per location per time slot | ✅ Existing |
| FR-03 | TRS (Trust Reliability Score) per contributor | ✅ Existing |
| FR-04 | Interactive map with safety heatmap | ✅ Existing |
| FR-05 | Time-slot filtering (morning, afternoon, evening, night) | ✅ Existing |
| FR-06 | Location search and detail pages | ✅ Existing |
| FR-07 | Real-time map updates via WebSocket | ✅ Existing |
| FR-08 | NLP comment analysis via Gemini | ✅ Existing |
| FR-09 | Anonymous JWT token system | ✅ Existing |
| FR-10 | Registered user accounts (email + password) | ✅ Existing |
| FR-11 | STI history snapshots for trend charts | ✅ Existing |
| FR-12 | Network availability as safety factor | ✅ Existing |
| FR-13 | Dynamic regression-based STI weights | ✅ Existing |

### 6.2 Improvement 1 — Safe Zone Cover Index (SZCI)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-SZCI-01 | Compute SZCI for every location using infrastructure proximity data | P0 |
| FR-SZCI-02 | SZCI must explicitly NOT be labelled as a "safety score" in any UI | P0 |
| FR-SZCI-03 | SZCI inputs: police station proximity, hospital proximity, transport proximity, pharmacy availability, 24×7 store availability | P0 |
| FR-SZCI-04 | SZCI influence on displayed score MUST decay to 0 as community experience count grows | P0 |
| FR-SZCI-05 | At ≥ 10 community contributions per time slot, SZCI has zero influence on that slot's display | P0 |
| FR-SZCI-06 | SZCI data must be refreshable independently of community ratings | P1 |
| FR-SZCI-07 | UI must label SZCI-influenced scores clearly (e.g. "Based on infrastructure data — 3 community ratings so far") | P0 |
| FR-SZCI-08 | SZCI must not be used to display "safe" or "unsafe" labels before community data exists | P0 |
| FR-SZCI-09 | SZCI scores must be cacheable and not recomputed on every request | P1 |

#### SZCI Language Rules (Mandatory)
- SZCI may say: "Infrastructure support level", "Emergency readiness", "Area accessibility"
- SZCI must NOT say: "Safety score", "How safe this area is", "Risk level"
- UI must show confidence indicator when SZCI is the primary data source

### 6.3 Improvement 2 — Proof of Experience (PoE)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-POE-01 | Contribution flow must collect: visit date, visit time, recall questions | P0 |
| FR-POE-02 | System must compute an Experience Confidence Score (ECS) 0.0–1.0 per contribution | P0 |
| FR-POE-03 | ECS must factor: date specificity, time specificity, recall completeness, narrative quality | P0 |
| FR-POE-04 | ECS must never claim to verify physical presence | P0 |
| FR-POE-05 | ECS feeds into trust calculation alongside existing TRS | P0 |
| FR-POE-06 | All users (anon + registered) must pass through PoE flow to contribute | P0 |
| FR-POE-07 | Guest users (no account, no anon token) may browse but NOT contribute | P0 |
| FR-POE-08 | Recall questions must be time-slot-appropriate | P1 |

#### Recall Question Examples (time-slot appropriate)
- Crowd level (low/medium/high)
- Lighting conditions (well-lit/dim/dark)
- Open businesses nearby (yes/no/some)
- Activity observed (normal foot traffic / unusual crowd / very deserted)
- Environmental details (any specific observations — open-ended)

### 6.4 Improvement 2 — Pseudonymous Identity System

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-ID-01 | System auto-generates unique pseudonymous username on account creation | P0 |
| FR-ID-02 | Username format: [Adjective][Animal/Nature][2-digit-number] — e.g. SafeFox21, AmberTrail88 | P0 |
| FR-ID-03 | Username is the ONLY public identifier | P0 |
| FR-ID-04 | Email is never exposed in any public API response | P0 |
| FR-ID-05 | Public profile shows: username, trust level, reputation score, contribution count | P0 |
| FR-ID-06 | User may NOT choose their own username | P0 |
| FR-ID-07 | Usernames must be unique across the platform | P0 |

### 6.5 Improvement 2 — Reputation System

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-REP-01 | Reputation score (0–100) is computed per contributor | P0 |
| FR-REP-02 | Reputation inputs: ECS consistency, contribution frequency (capped), community agreement rate, long-term behavior | P0 |
| FR-REP-03 | Reputation is NOT gamified — no points, coins, badges, streaks, referrals, or rewards | P0 |
| FR-REP-04 | Reputation exists solely to improve trust estimation accuracy | P0 |
| FR-REP-05 | Higher reputation → greater weight in STI calculation (via TRS update pathway) | P1 |
| FR-REP-06 | Reputation is visible on public profile as a level label (not raw number) | P1 |

#### Reputation Level Labels
- 0–20: New Contributor
- 21–40: Emerging Contributor
- 41–60: Trusted Contributor
- 61–80: Established Contributor
- 81–100: Anchor Contributor

---

## 7. Non-Functional Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-01 | API response time (P95) | < 300ms |
| NFR-02 | Map heatmap load time | < 2s |
| NFR-03 | Rating submission response | < 500ms (async STI update) |
| NFR-04 | Uptime | 99.5% |
| NFR-05 | Concurrent users | 500 (current scale) |
| NFR-06 | Mobile-responsive frontend | All pages |
| NFR-07 | SZCI data refresh rate | Once per 48 hours per location |
| NFR-08 | ECS computation time | < 50ms (synchronous, in-process) |

---

## 8. Privacy Requirements

| ID | Requirement |
|----|-------------|
| PR-01 | Email address is never returned in any public-facing API response |
| PR-02 | Real name (if provided) is never returned in any public-facing API response |
| PR-03 | Anonymous tokens are stored as SHA-256 hashes — raw tokens never persisted |
| PR-04 | Location data submitted with ratings is never exposed at user level — only aggregated |
| PR-05 | PoE recall answers are stored per contribution but never shown publicly |
| PR-06 | Public profile shows ONLY: pseudonym, trust level label, reputation level label, contribution count |
| PR-07 | Contribution page must not require location permission from browser |

---

## 9. Trust Requirements

| ID | Requirement |
|----|-------------|
| TR-01 | Trust-weighted STI: higher TRS contributors have proportionally more influence |
| TR-02 | Contributions from flagged users (TRS < 0.3, ≥5 ratings) are excluded from STI calculation |
| TR-03 | ECS must feed into TRS update pathway — high ECS contributions should improve TRS trajectory |
| TR-04 | Coordinated rating clusters must be detectable (same IP range, same time window, opposing scores) |
| TR-05 | SZCI must not inflate STI beyond the range achievable by community data alone |
| TR-06 | STI computation requires minimum 3 valid community contributions per time slot before publishing a community score |

---

## 10. Product Principles (Mandatory)

1. **Women-first safety intelligence** — Every design decision optimizes for the information needs of women navigating urban India.
2. **Community-generated knowledge** — Infrastructure data supplements but never replaces human experience.
3. **Privacy-preserving participation** — Contributing must never require exposing real identity.
4. **Trust-weighted contributions** — Not all contributions are equal. Credibility is earned, not assumed.
5. **Evidence-informed scoring** — ECS, TRS, and SZCI must all have explicit, inspectable formulas.
6. **Infrastructure is not safety** — SZCI (infrastructure) and STI (experience) must always be visually and semantically separated.
7. **Experience is the ultimate source of truth** — Community STI overrides SZCI when sufficient data exists.
8. **Transparency of score generation** — Users must be able to understand why a location has the score it does.
9. **Resistance to manipulation** — TRS, ECS, and flagging systems must make coordinated abuse costly and detectable.
10. **Low-friction contribution** — End-to-end contribution flow must complete in ≤ 90 seconds.

---

## 11. User Stories

### Guest (no account, no token)
- As a guest, I want to browse the safety map so that I can get an overview before deciding to contribute.
- As a guest, I want to search for a specific location so that I can see its safety rating.
- As a guest, I want to view location details and time-slot breakdown so that I can plan my route.

### Anonymous Contributor (has anon token, no account)
- As an anonymous contributor, I want to submit a rating without creating an account so that my identity is never tied to my safety experience.
- As an anonymous contributor, I want my past ratings to be linked to my account if I later sign up so that my TRS history carries over.

### Registered Contributor
- As a registered contributor, I want to create an account with just email and password so that I have a persistent identity without exposing personal details.
- As a registered contributor, I want a system-generated username so that I am never identified by my real name.
- As a registered contributor, I want to see my reputation level so that I understand my standing in the community.
- As a registered contributor, I want my email to never be shown anywhere so that my privacy is guaranteed.

### All Contributors (PoE Flow)
- As a contributor, I want to enter when I visited a location so that my experience is time-stamped with context.
- As a contributor, I want to answer recall questions about what I observed so that my contribution credibility is fairly assessed.
- As a contributor, I want to optionally add a comment so that I can describe my experience in my own words.

### Map User
- As a map user, I want to see why a location shows a score even with few ratings so that I understand if it's based on infrastructure or community experience.
- As a map user, I want to filter safety data by time of day so that I can make time-specific route decisions.

---

## 12. Success Metrics

| Metric | Target (3 months post-launch) |
|--------|-------------------------------|
| Locations with SZCI data | 100% of Bengaluru locations |
| Locations with ≥1 community rating | > 60% |
| Average ECS across all submissions | ≥ 0.55 |
| Contribution flow completion rate | ≥ 70% |
| User-reported trust in scores (survey) | ≥ 65% "trustworthy" |
| New contributor retention (week 2) | ≥ 30% |
| Map empty-zone complaints | < 5% of feedback |

---

## 13. Acceptance Criteria

### SZCI
- [ ] Every Bengaluru location in the DB has a SZCI score
- [ ] SZCI-based display never uses the word "safe" or "unsafe"
- [ ] SZCI influence is 0% when time slot has ≥10 community contributions
- [ ] SZCI UI component clearly states data source and community rating count

### PoE
- [ ] Contribution form requires visit date and visit time slot
- [ ] At least 3 recall questions are presented before score submission
- [ ] ECS is computed and stored with every Rating document
- [ ] ECS value is between 0.0 and 1.0 inclusive
- [ ] ECS is surfaced in TRS update logic

### Pseudonymous Identity
- [ ] Every new account receives a unique pseudonymous username on creation
- [ ] No API response with `role: 'public'` scope contains email or real name
- [ ] Public profile endpoint returns only: username, trust_level, reputation_level, contribution_count

### Anti-gamification
- [ ] No points, coins, badges, streaks, or leaderboards exist in any code path
- [ ] Reputation score level labels are descriptive only, not competitive

---

## 14. Out of Scope

- Mobile app (iOS/Android)
- Multi-city support
- Government or law enforcement data integration
- Verified incident reporting (photographs, FIR numbers)
- Direct user-to-user communication
- Social login (OAuth)
- Paid tiers or subscriptions
- Moderator tooling expansion
- Export/download of safety reports
