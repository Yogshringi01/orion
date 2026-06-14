# SheTrust v3.0 Bootstrap Audit

SOURCE:
PRD Sections 1-14
TRD Sections 1-11
Implementation Plan Phase 0
Task Phase 0 Audit

## Documentation Inventory

The repository started as a documentation-only greenfield project. Authoritative source files are in `md/`:

- `prd.md`
- `trd.md`
- `ui_ux_brief.md`
- `backend_schema.md`
- `app_flow.md`
- `implementation_plan.md`
- `tasks.md`
- `testing_strategy.md`
- `migration_strategy.md`
- `risk_register.md`
- `repo_map.md`
- Supporting references: `agent_rules.md`, `algorithms.md`, `api_contracts.md`, `architecture.md`, `decisions.md`, `glossary.md`

## Technology Inventory

Backend:

- Node.js
- Express
- MongoDB
- Mongoose
- JWT
- Socket.io

Frontend:

- React
- Vite
- React Router
- Axios
- Mapbox GL
- Socket.io Client

Constraints:

- JavaScript only (`.js`, `.jsx`)
- No TypeScript
- No Next.js, Prisma, Firebase, Supabase, GraphQL, Redux, Zustand, tRPC, NestJS, Remix, or Nuxt

## Architecture Inventory

The documented system has three tiers:

- Client tier: React/Vite SPA with Mapbox, contribution flow, profile pages, and Socket.io client updates.
- API tier: Express backend with auth, location, rating, SZCI, and profile routes.
- Data tier: MongoDB Atlas through Mongoose models.

Core systems:

- STI: community-derived Safety Trust Index.
- TRS: contributor trust reliability.
- SZCI: infrastructure readiness, never safety.
- PoE/ECS: proof-of-experience flow and server-computed confidence score.
- Pseudonymous identity and reputation systems.

## Required Directories

- `backend/`
- `backend/models/`
- `backend/routes/`
- `backend/services/`
- `backend/utils/`
- `backend/utils/migrations/`
- `backend/tests/`
- `frontend/`
- `frontend/src/`
- `frontend/src/components/`
- `frontend/src/pages/`
- `frontend/src/utils/`
- `frontend/src/context/`
- `docs/`

## Required Files

Phase 1 requires:

- `backend/models/User.js`
- `backend/models/Location.js`
- `backend/models/Rating.js`
- `backend/models/UserTrust.js`
- `backend/models/STIHistory.js`
- `backend/models/LocationSZCI.js`
- `backend/models/ContributionPoE.js`

Phase 1 validation requires a backend package manifest and tests.

## Dependency Graph

- `User.js` is required by later pseudonym, profile, and reputation phases.
- `Rating.js` is required by PoE, STI, TRS, and migration phases.
- `UserTrust.js` is required by TRS and reputation phases.
- `Location.js` is required by SZCI, map, composite scoring, and rating submission phases.
- `LocationSZCI.js` is required by SZCI services and composite scoring.
- `ContributionPoE.js` is required by PoE audit storage.
- `STIHistory.js` is frozen after creation and is required by STI trend snapshots.

## Build Order

1. Phase 1: Backend schema foundation.
2. Phase 2: Pseudonym system.
3. Phase 3: Proof of Experience system.
4. Phase 4: Trust engine integration.
5. Phase 5: SZCI system.
6. Phase 6: API routes.
7. Phase 7: Frontend integration.
8. Phase 8: Migration scripts.
9. Phase 9: Testing and validation.

## Phase 0 Finding

The workspace initially contained only documentation. All application source files are greenfield creations. Files listed as `MODIFY` in `repo_map.md` must be created first, then treated as protected modification targets in later phases.

## Phase 1 Completion Snapshot

Phase 1 backend schema foundation is complete.

- Required model files exist.
- Validation tests pass.
- No unresolved schema warnings remain.
- Private user fields are stripped by `toSafeObject()`.
- Public profile serializer returns only documented public identity fields.
- Rating PoE schema fields and ECS bounds are present.
- UserTrust ECS tracking fields and updated TRS recomputation are present.
- LocationSZCI and ContributionPoE schemas are importable and validate required fields.

## Phase 2 Completion Snapshot

Phase 2 pseudonym generation system is complete.

- `backend/utils/pseudonymWordLists.js` contains documented adjective and noun lists.
- `backend/services/pseudonymGenerator.js` generates unique, alphanumeric pseudonyms with collision retries.
- `backend/middleware/auth.js` supports JWT verification, anonymous token issuance, and SHA-256 token hashing.
- `backend/routes/auth.js` implements signup, login, and `/me` with safe user serialization.
- Phase 2 tests cover pseudonym format, max length, no spaces, uniqueness checks, retry behavior, overflow collision handling, warning logging, and auth response privacy.
- Full backend tests pass.

## Phase 3 Completion Snapshot

Phase 3 Proof of Experience system is complete.

- `backend/services/poeEngine.js` implements ECS component scoring and validation.
- `backend/routes/ratings.js` accepts PoE fields, computes ECS server-side, saves ratings, and writes ContributionPoE audit records.
- Backward compatibility is preserved for minimal rating submissions without PoE fields.
- Future and stale visit dates are rejected.
- Client-provided ECS values are ignored.
- Phase 3 tests cover formula correctness, endpoint validation, ContributionPoE creation, cooldown behavior, anonymous token issuance, and privacy boundaries.
- Full backend tests pass.
