# Roadmap: MentorX

## Overview

Reconstructed brownfield roadmap preserving MentorX's historical development from Phase 1 through Phase 5.15 (tracked via Git branches, `TODO.md`, and `docs/Features.md`) and establishing the stabilization and deployment phases starting at Phase 5.16.

> **Legend (Audit-Verified):**
> - `[x]` **COMPLETE** (code present on active branch; runtime AI/build checks may still be *NEEDS VERIFICATION*)
> - `[~]` **PARTIALLY COMPLETE** (implemented with known defects, uncommitted work, or on an unmerged branch)
> - `[ ]` **NOT STARTED**

## Phases

### Historical Phases (Reconstructed from Git & Docs)

- [~] **Phase 1–3: Core Dashboard, Planner, Analytics, Notes & Settings** (`main`: `875ac52`, `b79e7a0`, `9912ec3`) — PARTIALLY COMPLETE *(UI shell and local features built; Dashboard has hardcoded placeholders and missing dark-mode classes)*
- [~] **Phase 4: Firebase Auth & Firestore Integration** (`phase-4-firebase`: `18032b2`) — PARTIALLY COMPLETE *(implemented on isolated branch `phase-4-firebase`; **not merged** into `main` or `phase-5.x`)*
- [~] **Phase 5: Secure Groq AI Backend Foundation** (`phase-5-features`: `aaad8b4`) — PARTIALLY COMPLETE *(Express + Groq `/api/chat` created; missing `start`/`dev` scripts and hardcodes `json_object` response format)*
- [~] **Phase 5.2: AI Mentor Chat Interface** (`phase-5.2-ai-mentor`: `d6e026a`) — PARTIALLY COMPLETE *(UI built; broken by backend forced `json_object` format)*
- [~] **Phase 5.3: AI Study Recommendations** (`phase-5.3-ai-recommendations`: `40f37ef`) — PARTIALLY COMPLETE *(Dashboard card built; broken by backend forced `json_object` format)*
- [~] **Phase 5.4: AI Daily Mission** (`phase-5.4-ai-daily-mission`: `800b820`) — PARTIALLY COMPLETE *(Dashboard card built; broken by backend forced `json_object` format)*
- [~] **Phase 5.5: AI Weak Topic Detection** (`phase-5.5-weak-topic-detection`: `e5c249a`) — PARTIALLY COMPLETE *(Dashboard card built; broken by backend forced `json_object` format)*
- [x] **Phase 5.6: AI Practice Questions** (`phase-5.6-ai-practice-questions`: `3e757b7`) — COMPLETE *(NEEDS VERIFICATION with live Groq API)*
- [x] **Phase 5.7: AI Weekly Study Strategy** (`phase-5.7-ai-weekly-study-strategy`: `7beb323`) — COMPLETE *(NEEDS VERIFICATION with live Groq API)*
- [x] **Phase 5.8: AI Concept Revision Notes** (`phase-5.8-ai-concept-revision`: `191d95b`) — COMPLETE *(NEEDS VERIFICATION with live Groq API)*
- [x] **Phase 5.9: AI Performance Readiness Analytics** (`phase-5.9-ai-performance-readiness`: `ebf6064`) — COMPLETE *(NEEDS VERIFICATION with live Groq API)*
- [x] **Phase 5.10: Practice History & Revision Routing** (`phase-5.10-ai-practice-history-routing`: `84b45c3`) — COMPLETE
- [x] **Phase 5.11: Adaptive Topic Performance Analytics** (`phase-5.11-adaptive-analytics`: `74d5087`) — COMPLETE *(NEEDS VERIFICATION)*
- [x] **Phase 5.12: Adaptive Weekly Strategy** (`phase-5.12-adaptive-weekly-strategy`: `2f14b0e`) — COMPLETE *(NEEDS VERIFICATION)*
- [x] **Phase 5.13: Adaptive Practice Recommendations** (`phase-5.13-adaptive-practice-recommendations`: `e560b4e`, `5ad99c4`, `0155a6a`) — COMPLETE *(NEEDS VERIFICATION)*
- [x] **Phase 5.14: AI Study Planner** (`phase-5.14-ai-study-planner`: `c478cec`) — COMPLETE *(NEEDS VERIFICATION with live Groq API)*
- [x] **Phase 5.15: Smart Practice Intelligence** (`phase-5.15-smart-practice-intelligence`, `d8a541f`) — COMPLETE *(committed and Jest-tested)*

### Stabilization & Pre-Deployment Phases

- [x] **Phase 5.16: AI Backend Stabilization** (INSERTED) — COMPLETE *(API, Vite build, and all 9 Chrome UAT checks passed 2026-12-05; pre-existing ESLint issues preserved for Phase 5.17)*.
- [x] **Phase 5.17: Frontend Lint, Dark Mode & Dashboard State Cleanup** — COMPLETE *(0 lint errors/warnings, 32/32 Jest tests pass, Vite build passes; live Chrome visual check pending)*.
- [~] **Phase 6: Firebase Auth & Firestore Merge + Backend Security** — PARTIALLY COMPLETE (`06-01-PLAN.md`; backend 17/17, frontend 7/7 suites / 26/26 tests, lint, build, coverage, and live backend `401` checks pass; **live Chrome Firebase ID token E2E blocked** on missing `DevToolsActivePort`).
- [ ] **Phase 7: Testing, Build Verification & Deployment Prep** — Add backend/frontend tests, verify `vite build`, configure deployment env vars.

---

## Phase Details

### Phase 5.16: AI Backend Stabilization (INSERTED)
**Goal**: Stabilize `backend/server.js` and AI caller contracts so both plain-text/Markdown AI features (Mentor Chat, Dashboard AI cards) and structured JSON AI features (Practice, Strategy, Analytics, Revision, AI Study Planner) work reliably without breaking backward compatibility.
**Depends on**: Phase 5.15
**Requirements**: [STAB-01, STAB-02]
**Success Criteria** (what must be TRUE):
  1. `POST /api/chat` supports plain-text/Markdown responses by default (or `responseFormat: "text"`) and strict JSON responses when `responseFormat: "json"` is requested, preserving `Practice.jsx` and all JSON-based AI pages.
  2. `Mentor.jsx`, `AIRecommendationCard.jsx`, `AIDailyMissionCard.jsx`, and `AIWeakTopicCard.jsx` receive usable Markdown/text responses without Groq `json_object` errors or raw JSON strings.
  3. Structured prompts exceeding 2000 characters (up to the new safe limit) are accepted without spurious HTTP 400 rejections.
  4. `frontend/.env` no longer contains `GROQ_API_KEY`.
  5. `backend/package.json` provides working `start` and `dev` scripts while preserving the `GROQ_MODEL` configuration (`openai/gpt-oss-20b` default).
**Plans**: 1 plan

Plans:
- [x] 05.16-01: Stabilize `backend/server.js` response format handling, prompt length limit, backend scripts, JSON caller `responseFormat` flags, and `frontend/.env` cleanup.

## Progress

| Phase | Plans Complete | Status | Notes |
|-------|----------------|--------|-------|
| 1–3. Core App | - | Partially Complete | Pre-GSD (`main`); UI placeholders & lint issues remain |
| 4. Firebase Auth & Firestore | - | Partially Complete | Isolated on `phase-4-firebase` (unmerged) |
| 5–5.5. Backend & Text AI Cards | - | Partially Complete | Affected by forced `json_object` bug |
| 5.6–5.14. JSON AI Features | - | Complete (Unverified) | Needs live Groq API verification |
| 5.15. Smart Practice Intelligence | - | Complete | `d8a541f` |
| 5.16. AI Backend Stabilization | 1/1 | Complete | 2026-12-05 (`bf8b839`) |
| 5.17. Frontend Lint & Dark Mode | 1/1 | Complete | 2026-12-05 |
| 6. Firebase Merge & Security | 0/1 | Partially Complete | Automated tests/lint/build/live-401 pass; live Chrome E2E blocked (`DevToolsActivePort` ENOENT) |
| 7. Testing & Deployment | 0/TBD | Not started | Final pre-deploy phase |
