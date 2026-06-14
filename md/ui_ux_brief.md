# 04 — UI/UX Design Brief
# SheTrust — Visual & Interaction Design Guide

**Version:** 1.0 | **Authority:** Third-tier design authority. Serves prd.md and app_flow.md.
**Cross-references:** prd.md (product principles), app_flow.md (screen flows), trd.md (Mapbox GL, React stack)

---

## Overview

SheTrust is a crowd-verified women's safety intelligence platform for urban India. The UI must communicate **trust, calm, and clarity** — not urgency, alarm, or clinical sterility. Every design decision should reassure a woman navigating an unfamiliar city at night, not stress her further.

The map is the product's heart. Every screen either feeds the map (contribution flow) or surfaces what the map knows (location detail, profiles). Design decisions must make the map feel alive, credible, and immediately usable.

---

## 1. Aesthetic Direction

| Attribute | Direction |
|-----------|-----------|
| Overall tone | Calm, precise, trustworthy — like a thoughtful friend who has done the research |
| Visual style | Minimal dark-mode first. Dense information presented cleanly, not cluttered |
| Personality | Warm but serious. No playful emojis, no aggressive CTAs. No "GET STARTED NOW" energy |
| Inspiration | Linear (precision), Monzo (data legibility), are.na (restraint), Apple Health (clarity on serious data) |
| Anti-inspiration | Bright consumer apps, gamified UI, anything that looks like a ride-sharing or food delivery app |

The UI must feel like it was built **by women, for women** — not like a generic SaaS dashboard that happens to have a pink accent.

---

## 2. Color Palette

### 2.1 Core Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `--bg-primary` | `#0A0A0F` | Main background (near-black with blue tint) |
| `--bg-surface` | `#13131A` | Cards, panels, modals |
| `--bg-elevated` | `#1C1C26` | Hover states, selected states, popovers |
| `--bg-border` | `#2A2A38` | Dividers, input borders, subtle separators |
| `--text-primary` | `#F0EFF6` | Headings, primary body text |
| `--text-secondary` | `#9896AA` | Labels, meta text, placeholders |
| `--text-muted` | `#5C5A6E` | Timestamps, secondary meta, disabled states |
| `--brand-primary` | `#8B5CF6` | Primary brand — violet. Buttons, active nav, key links |
| `--brand-secondary` | `#C084FC` | Lighter violet. Hover states, highlights, selected chips |
| `--brand-subtle` | `#1E1230` | Violet tint backgrounds — active cards, selected rows |

### 2.2 Safety Status Colors

These are the most critical color decisions in the product. They communicate safety levels and must never be used decoratively.

| Token | Hex | Label | STI Range | Usage |
|-------|-----|-------|-----------|-------|
| `--status-safe` | `#22C55E` | Safe | STI ≥ 8 | Map circles, STI badges, score text |
| `--status-safe-bg` | `#052E16` | — | — | Safe badge backgrounds |
| `--status-moderate` | `#F59E0B` | Moderate | STI 5–7.9 | Map circles, STI badges |
| `--status-moderate-bg` | `#2D1F05` | — | — | Moderate badge backgrounds |
| `--status-risky` | `#EF4444` | Risky | STI < 5 | Map circles, STI badges |
| `--status-risky-bg` | `#2D0A0A` | — | — | Risky badge backgrounds |
| `--status-infrastructure` | `#94A3B8` | Infrastructure data | SZCI-only | Grey map circles, SZCI-sourced scores |
| `--status-infrastructure-bg` | `#1A1F2E` | — | — | SZCI badge backgrounds |

**Rules:**
- Safe/Moderate/Risky colors must never appear outside a safety-data context
- SZCI-only locations always render grey — never green/amber/red — regardless of SZCI score value
- All safety status badges must include a text label alongside color (never color-only — accessibility requirement)

### 2.3 Functional Colors

| Token | Hex | Usage |
|-------|-----|-------|
| `--functional-error` | `#F87171` | Validation errors, destructive actions |
| `--functional-warning` | `#FBBF24` | Warnings, expiring sessions |
| `--functional-success` | `#4ADE80` | Form submission success, positive confirmations |
| `--functional-info` | `#60A5FA` | Informational banners, SZCI data source labels |

---

## 3. Typography

### 3.1 Typefaces

| Role | Font | Weight | Import |
|------|------|--------|--------|
| UI / Interface | Inter | 400, 500, 600, 700 | Google Fonts |
| Monospaced / Code | Geist Mono | 400, 500 | Google Fonts or local |
| Map labels | Mapbox default (DIN Pro) | — | Mapbox GL built-in |

### 3.2 Type Scale

| Token | Size | Weight | Line Height | Usage |
|-------|------|--------|-------------|-------|
| `--text-xs` | 11px | 400 | 1.4 | Timestamps, map labels, fine print |
| `--text-sm` | 13px | 400 / 500 | 1.5 | Meta text, secondary labels, chip text |
| `--text-base` | 15px | 400 | 1.6 | Body text, form inputs, descriptions |
| `--text-md` | 17px | 500 | 1.5 | Card headings, sub-section labels |
| `--text-lg` | 20px | 600 | 1.4 | Section headings, location name on detail page |
| `--text-xl` | 24px | 700 | 1.3 | Page headings, hero title |
| `--text-2xl` | 32px | 700 | 1.2 | Home hero, large STI score display |
| `--text-mono` | 12px | 400 | 1.4 | Contributor IDs, token references, ECS values |

### 3.3 Typography Rules

- Never use font weight below 400 in dark mode (renders too light on dark backgrounds)
- Score numbers (STI, ECS confidence visual) use `--text-2xl` or `--text-xl` in bold
- Location names on map tooltips: 13px / 500 weight — must be readable at a glance
- All form labels: 13px / 500 / `--text-secondary`
- Pseudonymous usernames (SafeFox21, AmberTrail88): `font-family: Geist Mono` — distinguishes system-generated names from human-written text

---

## 4. Mapbox Integration Design

The map is the primary screen of SheTrust. Mapbox GL (`mapbox-gl` + `react-map-gl`) is the confirmed mapping library.

### 4.1 Map Style

| Property | Value |
|----------|-------|
| Base style | `mapbox://styles/mapbox/dark-v11` — Mapbox Dark style |
| Default center | `[77.5946, 12.9716]` — Bengaluru |
| Default zoom | `12` |
| Min zoom | `10` (no broader than city level) |
| Max zoom | `18` (street level, for precise pin placement) |

### 4.2 Safety Circle Markers (Heatmap Layer)

Each location is rendered as a filled circle on the map. Do **not** use Mapbox's heatmap layer type — use `circle` layers for precision and click interaction.

| Property | Specification |
|----------|---------------|
| Circle radius | `16px` at zoom 12, scale with zoom (use `interpolate` expression) |
| Circle opacity | `0.85` default, `1.0` on hover |
| Circle stroke | `2px`, same hue lightened by 30% |
| Stroke opacity | `0.6` default, `1.0` on hover |
| Color mapping | `--status-safe` / `--status-moderate` / `--status-risky` / `--status-infrastructure` |
| Cursor | `pointer` on hover |
| Transition | `circle-color` animates on time-slot filter change (`300ms ease`) |

**SZCI-only locations (no community data):**
- Render as `--status-infrastructure` grey circles
- Slightly smaller radius (12px at zoom 12) to visually differentiate
- On hover: tooltip must state "Based on infrastructure data only — be the first to rate this location"

### 4.3 Map Tooltip / Popup

Triggered on click (not hover — hover popups are frustrating on touch screens).

```
┌─────────────────────────────────────────┐
│  Koramangala 5th Block Market           │
│  ● SAFE   8.3 / 10                      │
│  Evening slot  ·  23 community ratings  │
│                                         │
│  [View full profile →]                  │
└─────────────────────────────────────────┘
```

- Background: `--bg-surface` with `1px` border in `--bg-border`
- Border radius: `12px`
- Shadow: `0 8px 32px rgba(0,0,0,0.6)`
- Close on: outside click, ESC key, map drag
- "View full profile" link navigates to `/location/:id`
- SZCI-only tooltip replaces score with: `"Infrastructure readiness: High · 0 community ratings"`

### 4.4 Time Slot Filter

Displayed as a segmented control anchored to the top of the map canvas (not in the navbar).

```
[ Morning ]  [ Afternoon ]  [ Evening ★ ]  [ Night ]
```

- `★` indicates current time slot (computed from user's local time)
- Active slot: `--brand-primary` background, white text
- Inactive: `--bg-elevated` background, `--text-secondary` text
- On slot change: re-fetch `/api/locations/heatmap?slot=<slot>`, animate circle color transition
- Mobile: horizontal scroll if needed, or 2×2 grid

### 4.5 Map Controls

| Control | Position | Notes |
|---------|----------|-------|
| Zoom +/− | Bottom-right | Mapbox default, styled to match dark theme |
| Compass / bearing reset | Bottom-right below zoom | Show only when map is rotated |
| Location search | Top-left, below navbar | Full-width on mobile, 320px on desktop |
| Time slot filter | Top-center | Above map canvas, not overlapping |
| City selector | Top-right | Currently only "Bengaluru" — dropdown for future expansion |

### 4.6 Location Search on Map

- Debounced input (300ms) → `GET /api/locations?search=<query>`
- Dropdown results show: location name + current STI badge for active slot
- On selection: fly-to animation (`map.flyTo`) to location coordinates, open popup
- Empty state: "No locations found — you could be the first to rate it"

### 4.7 Real-Time Updates (WebSocket)

When a new rating is submitted, the map circle for that location must update color without a page reload.

- Socket event: `sti_updated` → `{ locationId, slot, newSTI }`
- Update only the affected circle's paint property (`map.setPaintProperty`)
- No flash or full-layer re-render — surgical update only
- Show a subtle pulse animation on the updated circle (2s, then settle)

---

## 5. Component System

### 5.1 Buttons

| Variant | Background | Text | Border | Usage |
|---------|-----------|------|--------|-------|
| Primary | `--brand-primary` | White | None | Main CTA — "Submit Rating", "View on Map" |
| Secondary | Transparent | `--brand-secondary` | `1px --brand-primary` | Secondary actions — "Rate another location" |
| Ghost | Transparent | `--text-secondary` | `1px --bg-border` | Tertiary — "Cancel", "Skip" |
| Destructive | `#3D0A0A` | `--functional-error` | `1px #7A1515` | Delete account, destructive confirm |

- Border radius: `8px` for standard buttons, `6px` for small/icon buttons
- Height: `40px` standard, `32px` compact, `48px` for primary mobile CTAs
- Disabled state: `opacity: 0.4`, `cursor: not-allowed`
- Loading state: spinner replaces text, width locked to prevent layout shift

### 5.2 Form Inputs

```
Label (13px / 500 / --text-secondary)
┌──────────────────────────────────────┐
│  Placeholder text                    │
└──────────────────────────────────────┘
Helper text or error message (12px)
```

- Background: `--bg-elevated`
- Border: `1px solid --bg-border` default, `1px solid --brand-primary` on focus
- Border radius: `8px`
- Height: `44px` (comfortable touch target)
- Error state: border `--functional-error`, helper text in `--functional-error`
- All inputs must have visible focus rings (`outline: 2px --brand-secondary`, `outline-offset: 2px`) — accessibility requirement

### 5.3 STI Score Badge

The most-used component across the product. Appears on: map popups, location cards, location detail header, search results.

```
● SAFE   8.3
```

- Dot color: status color token
- Label: ALL CAPS, 11px / 600 / same hue lighter
- Score: 18px / 700 / `--text-primary`
- Background: corresponding `--status-*-bg` token
- Padding: `4px 10px`, border radius: `6px`
- Never show score without dot + label — always the full badge

**SZCI-only variant:**
```
◌ Infrastructure data only   —
```
- Grey dot (unfilled circle `◌`)
- No numeric score rendered
- Label: "Infrastructure data only"

### 5.4 Time Slot Chips

Used in: contribution form step 2, location detail time-slot breakdown, map filter.

```
[ 🌅 Morning ]  [ ☀ Afternoon ]  [ 🌆 Evening ]  [ 🌙 Night ]
```

- Use minimal emoji or custom SVG icons — no text-only, icons aid quick scanning
- Selected: `--brand-primary` background
- Unselected: `--bg-elevated` background, `--text-secondary` text

### 5.5 Cards

Used for: location list results, profile contribution list, stat blocks on Home.

- Background: `--bg-surface`
- Border: `1px solid --bg-border`
- Border radius: `12px`
- Padding: `16px`
- Hover: border color transitions to `--bg-elevated` elevated, `box-shadow: 0 4px 16px rgba(0,0,0,0.3)`
- No heavy drop shadows — one layer of depth, not multiple

### 5.6 Progress Stepper (Contribution Flow)

The 4-step contribution flow uses a horizontal stepper at the top of `/contribute`.

```
① Location  ──  ② Visit Context  ──  ③ Recall  ──  ④ Rating
```

- Completed steps: `--brand-primary` fill, checkmark icon
- Current step: `--brand-primary` stroke, number inside
- Future steps: `--bg-border` stroke, `--text-muted` number
- Step labels visible on desktop, icon-only on mobile (< 480px)

### 5.7 ECS Confidence Meter

Shown post-submission only. Never shows a raw decimal number publicly.

```
Your experience confidence
━━━━━━━━━━━━━━━━━━━━━━━ ◉ ────────  (visual bar, 70% filled)
  Low            Medium           High
```

- Bar fill color: gradient from `--status-moderate` to `--status-safe`
- Labels: Low / Medium / High (no numbers)
- Include tooltip on hover: "This reflects how specifically you described your visit. It helps us weight contributions fairly."

### 5.8 Reputation Level Label

Used on public profile pages.

| Level | Color | Icon |
|-------|-------|------|
| New Contributor | `--text-muted` | ○ |
| Emerging Contributor | `--status-infrastructure` | ◑ |
| Trusted Contributor | `--status-moderate` | ◕ |
| Established Contributor | `--status-safe` | ● |
| Anchor Contributor | `--brand-secondary` | ★ |

- Never show raw reputation number (0–100) — label only
- Tooltip on hover: brief description of what the level means

---

## 6. Page-by-Page Design Specifications

### 6.1 Home Page (`/`)

**Layout:** Full-width hero → stats row → how-it-works → CTA to map

**Hero:**
- Headline (32px / 700): "Know before you go." or "Safety intelligence, by women."
- Sub-headline (17px / 400 / `--text-secondary`): 2-line platform description
- Primary CTA: "Explore the map →" → `/map`
- Secondary CTA: "Rate a location" → `/contribute`
- Background: subtle gradient overlay or abstract map visualization (Mapbox static tiles blurred, not interactive)

**Stat cards row (4 cards):**
- 35+ Rated Locations
- 4 Time Slots
- 0 Personal Data Shared
- Community-Verified Trust

Each card: `--bg-surface`, `12px` radius, `--brand-primary` colored number, `--text-secondary` label.

**How it works (3 steps):**
- Browse → Rate → Trust
- Icon + heading + 2-line description per step
- No numbered badges — visual step icons only (avoid gamification aesthetic)

### 6.2 Map Page (`/map`)

**Layout:** Full-viewport Mapbox map. All controls float over the map.

- Navbar: transparent over map, `backdrop-filter: blur(8px)` for legibility
- Time slot filter: top-center, pill-style segmented control
- Location search: top-left, expands on focus
- No sidebar by default — map uses full width
- Location detail: opens as a **bottom sheet** on mobile, **right-panel drawer** on desktop (slides in from right, 360px wide, map recenters)

**Mobile-specific:**
- Bottom sheet for location popup (not full-screen modal)
- Minimum 44px touch targets on all map controls
- Pinch-to-zoom must remain native Mapbox behavior

### 6.3 Location Detail Page (`/location/:id`)

**Layout:** Two-column on desktop (map left, detail right). Single column on mobile (map at top, fixed 200px height).

**Detail panel sections:**
1. Location name + STI badge for active slot
2. Time-slot breakdown: 4 slot cards showing STI per slot
3. SZCI panel (if applicable): labelled "Infrastructure readiness" — separate visual treatment from STI, `--functional-info` accent
4. Trend sparkline (STI history)
5. Community observations: tag chips aggregated from recent contributions (well_lit, crowded, etc.)
6. "Rate this location" CTA — anchored at bottom of panel (sticky on desktop)

**SZCI panel language:**
- Header: "Area Infrastructure" (never "Safety Score")
- Sub-label: "Based on proximity to emergency services, transport, and 24hr facilities"
- When SZCI influences the displayed score: show `"Estimated from 3 community ratings + infrastructure data"` in `--functional-info` color

### 6.4 Contribution Flow (`/contribute`)

**Layout:** Centered single-column form, max-width 540px, vertically centered on desktop.

- Progress stepper at top (see 5.6)
- One step per screen — no scrolling through multiple steps on same page
- Back button: top-left, ghost style
- Next/Submit: bottom-right, primary style
- Step transition: slide animation (left out, new step slides in from right)

**Step-specific notes:**

**Step 1 — Location Search:**
- Autofocus search input on load
- Keyboard navigable dropdown
- If navigated from `/location/:id`, location pre-filled — skip search, show confirmation chip instead

**Step 2 — Visit Context:**
- Date picker: native `<input type="date">` — don't build custom date picker
- Max date: today. Min date: 1 year ago
- Time slot: large radio cards (not small radios) — each card shows slot name + icon + time range

**Step 3 — Recall Questions:**
- Each question: card with 3–4 answer options as button chips
- Active answer: `--brand-primary` background
- Required fields indicated by `*`, not color alone
- Optional text area for observations: character counter (200 max), monospace font

**Step 4 — Rating:**
- Sliders: custom styled range inputs, `--brand-primary` thumb
- Each slider: label + current value badge (e.g. "7 / 10") updating live
- Optional comment: 500 char max
- Tags: horizontal scrolling chip row on mobile

**Success screen (post-submission):**
- Centered confirmation message
- ECS confidence meter (5.7)
- Two CTAs side by side: "Rate another" | "View this location"
- No confetti, no celebration animation — calm acknowledgment

### 6.5 Auth Pages (`/login`, `/signup`)

**Layout:** Single centered card, max-width 400px.

- Background: `--bg-primary` with subtle radial gradient
- Card: `--bg-surface`, `16px` radius, `32px` padding
- No social login buttons — email + password only (per prd.md FR-ID)
- Signup: show "Your username will be auto-generated — you won't be identified by name" below email field

### 6.6 Public Profile Page (`/profile/:username`)

**Layout:** Single column, max-width 640px, centered.

**Profile header:**
- Pseudonymous username in Geist Mono (24px / 700)
- Reputation level label with icon (see 5.8)
- Trust level label (from TRS)
- Contribution count: "47 contributions"
- No avatar, no profile picture, no real name — intentional

**Contribution list:**
- Location name + time slot + STI badge + date (month/year only — no exact date)
- No recall answers, no raw ECS, no personal details shown

---

## 7. Navigation

### 7.1 Desktop Navbar

```
SheTrust ●                   Map    Contribute    [Login / SafeFox21 ▾]
```

- Left: Logo + wordmark
- Center: primary nav links (Map, Contribute)
- Right: auth state — guest shows "Login / Sign up", authenticated shows pseudonym + dropdown
- Background: `--bg-primary` with `1px` bottom border `--bg-border`
- On `/map` page: transparent with blur backdrop
- Height: `56px`

### 7.2 Mobile Navigation

- Bottom navigation bar (4 tabs): Home · Map · Contribute · Profile
- Tab icons: outline default, filled active
- Active: `--brand-primary` icon + label color
- Height: `56px` + safe area inset
- No hamburger menu — all primary routes in bottom bar

---

## 8. Spacing & Layout

| Token | Value | Usage |
|-------|-------|-------|
| `--space-1` | `4px` | Micro gaps, icon-to-text spacing |
| `--space-2` | `8px` | Tight component internal padding |
| `--space-3` | `12px` | Default internal padding for chips, badges |
| `--space-4` | `16px` | Card padding, form element gap |
| `--space-6` | `24px` | Section spacing within a page |
| `--space-8` | `32px` | Between major page sections |
| `--space-12` | `48px` | Page top padding, large section breaks |

- Max content width: `1200px`, centered
- Form max-width: `540px`
- Profile max-width: `640px`
- Grid: 12-column, `24px` gutter on desktop, `16px` on mobile

---

## 9. Dark / Light Mode

**Dark mode is the primary and only supported mode for v3.0.**

- All color tokens defined above are dark-mode values
- Light mode: deferred to post-v3.0 (per prd.md non-goals)
- System `prefers-color-scheme` is not respected in v3.0 — always render dark
- Mapbox map always uses `dark-v11` style

---

## 10. Motion & Animation

**Principle: Purposeful only. No decorative animation.**

| Interaction | Animation |
|-------------|-----------|
| Map circle color change (slot filter) | `300ms ease` color transition via Mapbox paint property |
| Real-time STI update (WebSocket) | 2s radial pulse on affected circle, then settle |
| Map fly-to (location selected from search) | Mapbox `flyTo`, `speed: 1.5`, `curve: 1.4` |
| Bottom sheet (mobile) | Slide up from bottom, `250ms ease-out` |
| Right drawer (desktop) | Slide in from right, `250ms ease-out`, map recenters |
| Contribution step transition | Horizontal slide, `200ms ease-in-out` |
| Form submission loading | Button spinner, no page skeleton |
| Toast / notification | Slide in from top-right, `150ms`, auto-dismiss `3s` |

- Respect `prefers-reduced-motion`: all animations off, instant transitions
- No entrance animations on page load (avoid FOUC / layout shift)

---

## 11. Accessibility

| Requirement | Implementation |
|-------------|----------------|
| Color contrast | All text ≥ 4.5:1 against background (WCAG AA). Safety status colors always paired with text label — never color alone |
| Focus management | Visible focus rings on all interactive elements (`outline: 2px --brand-secondary`) |
| Map accessibility | All map markers must have accessible labels; tooltip information available via keyboard navigation |
| Form labels | All inputs have `<label>` elements or `aria-label` — no label-less placeholders |
| Touch targets | Minimum `44×44px` for all interactive elements on mobile |
| Screen readers | Stepper uses `aria-current="step"`, badges use `aria-label` (e.g. `aria-label="Safety score: 8.3 out of 10, rated Safe"`) |
| Error messages | Associated with inputs via `aria-describedby` |
| Language | All UI copy in English; RTL not required for v3.0 |

---

## 12. Copy & Tone Guidelines

SheTrust's copy voice is: **calm, direct, respectful of the user's intelligence.**

| Do | Don't |
|----|-------|
| "23 community ratings in this time slot" | "23 people have weighed in!" |
| "Infrastructure readiness" | "Safety level" (for SZCI) |
| "Based on infrastructure data — 3 community ratings so far" | "Not enough data" |
| "Your experience confidence" | "Verification score" or "Trust level" |
| "Submit your rating" | "Share your experience now!" |
| "View full profile" | "See more →→→" |

**Critical language rules from prd.md:**
- SZCI must never use the words "safe", "unsafe", or "risk level"
- ECS must never be described as "verifying" physical presence
- Reputation labels are descriptive, not competitive: "Trusted Contributor" not "Level 3"
- Pseudonymous usernames displayed as-is, no "You are: SafeFox21" — just show the username

---

## 13. Reference Applications

| App | What to borrow |
|-----|---------------|
| **Linear** | Information density, dark palette precision, keyboard-first interactions |
| **Monzo** | Data legibility, trust-communicating typography, clear status colors |
| **Apple Maps (dark)** | Map popup brevity, card layering over map canvas |
| **Are.na** | Restraint, whitespace, nothing decorative that doesn't earn its place |
| **Vercel Dashboard** | Status indicator patterns, clean form design |

---

## 14. Responsive Breakpoints

| Breakpoint | Width | Layout changes |
|------------|-------|----------------|
| Mobile | < 480px | Single column, bottom nav, bottom sheet map popups, 2×2 slot grid |
| Tablet | 480–768px | Single column, bottom nav retained, wider cards |
| Desktop | 768–1200px | Two-column (map + detail), top navbar, right drawer for location detail |
| Wide | > 1200px | Max-width container centered, no layout changes beyond Desktop |

---

## 15. Design Checklist for Developers

Before shipping any screen, verify:

- [ ] All safety status colors (green/amber/red) are paired with text labels — no color-only status
- [ ] SZCI data is visually and textually separated from STI — different color, different label, different section
- [ ] No UI element uses the words "safe", "unsafe", or "risk" in the context of SZCI
- [ ] Pseudonymous usernames render in Geist Mono
- [ ] All map markers have accessible `aria-label` attributes
- [ ] ECS meter shows Low/Medium/High only — no raw decimal
- [ ] Reputation level shows label only — no raw number
- [ ] Touch targets on mobile ≥ 44×44px
- [ ] Form inputs have visible focus rings
- [ ] `prefers-reduced-motion` disables all transitions
- [ ] Mapbox style is `dark-v11` — not the default street style
- [ ] SZCI-influenced scores display the confidence label ("Based on infrastructure data + X community ratings")
- [ ] Success states are calm — no confetti, no celebration animations
