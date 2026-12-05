# MentorX

## What This Is

MentorX is an AI-powered personal study mentor and preparation tracker for GATE (CS) aspirants. It combines a React 19 + Vite + Tailwind CSS v4 frontend with an Express 5 + Groq SDK backend to provide study planning, AI mentor chat, adaptive MCQ practice, revision notes, readiness analytics, and weekly strategy generation.

## Core Value

Remove planning friction for GATE aspirants by turning real study sessions and practice history into reliable, actionable AI-guided next steps.

## Requirements

### Validated (Implemented on Active Branch — Runtime Verification Pending Unless Noted)

- [x] **CORE-01**: 9-route SPA navigation, Pomodoro timer, rich notes, local session planner, and theme hook (`phase-1` to `phase-3`, `main`)
- [x] **AI-05**: AI Practice MCQ generator (`Practice.jsx`)
- [x] **AI-06**: AI 7-Day Weekly Study Strategy (`Strategy.jsx`)
- [x] **AI-07**: AI High-Yield Revision Notes & `/revision?topic=...` routing (`Revision.jsx`)
- [x] **AI-08**: AI Performance & Exam Readiness Analytics (`Analytics.jsx`)
- [x] **AI-09**: Adaptive analytics, strategy, and practice recommendations (`phase-5.11` to `phase-5.13`)
- [x] **AI-10**: AI Study Planner (`AIStudyPlanner.jsx`, `phase-5.14`)

### Active (Stabilization & Remaining MVP/V2 Scope)

- [x] **STAB-01**: Fix `backend/server.js` forced `json_object` response format so both JSON and plain-text/Markdown AI callers work safely (`Phase 5.16` — verified)
- [x] **STAB-02**: Review and adjust the 2000-character prompt limit in `backend/server.js`, add `start`/`dev` scripts, and remove redundant `GROQ_API_KEY` from `frontend/.env` (`Phase 5.16` — verified)
- [x] **STAB-03**: Commit/verify uncommitted Phase 5.15 Smart Practice Intelligence (`practiceIntelligence.js`, `SmartPracticePanel.jsx`, `PostSessionFeedback.jsx`) — committed (`d8a541f`) and Jest-tested
- [x] **STAB-04**: Fix frontend ESLint errors (30 errors, 1 warning), Tailwind v4 dark mode (`@custom-variant dark`), and hardcoded Dashboard placeholders (`Safiya`, `14 Days`, `187` days, static subjects) — (`Phase 5.17` — verified; visual browser check pending)
- [ ] **AUTH-01**: Reconcile and merge `phase-4-firebase` (Firebase Auth + Firestore sync) with `phase-5.x` data models and protect backend `/api/chat`
- [ ] **TEST-01**: Add automated tests for backend API and frontend intelligence utilities

### Out of Scope (Deferred to Post-Stabilization)

- Official PYQ Bank, Weekly/Subject Mock Tests, Spaced Repetition Reminders, Calendar View, Streak Calendar (`TODO.md` / `docs/Features.md` V2)

## Context

- Brownfield project initialized into GSD after Phase 5.15 audit (`2026-12-05`).
- Historical phases `1` through `5.15` were tracked via Git branches (`main`, `phase-4-firebase`, `phase-5-features` .. `phase-5.15-smart-practice-intelligence`), `TODO.md`, and `docs/Features.md`.
- `phase-4-firebase` (`18032b2`) diverged from `main` and was never merged into `phase-5-features`..`phase-5.15`.

## Constraints

- **Tech Stack**: React 19, Vite 8, Tailwind CSS v4, Express 5, Groq SDK (`GROQ_MODEL` default `openai/gpt-oss-20b`).
- **Stabilization First**: Do not add new product features, fix UI dark-mode styling, or merge Firebase during Phase 5.16.
- **Security**: Never expose `GROQ_API_KEY` to frontend bundles or logs.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Preserve `GROQ_MODEL` (`openai/gpt-oss-20b` default) | Existing model configuration tuned for current prompts | — Active |
| Reconstruct GSD `.planning/` around existing Git branches | Avoid treating brownfield repo as greenfield | ✓ Applied |
| Stabilize `/api/chat` before Firebase merge or UI refactor | Unblocks Mentor Chat and Dashboard AI cards cleanly | — Pending (Phase 5.16) |

---
*Last updated: 2026-12-05 after brownfield GSD initialization*
