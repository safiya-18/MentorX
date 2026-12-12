# Phase 6 Discussion Context: Firebase Auth, Firestore Sync & Backend Security

**Discussed:** 2026-12-05
**Status:** Planned — awaiting user approval before implementation

## Divergence & Integration Findings (`HEAD` vs `phase-4-firebase`)

- **Merge-base:** `c56ce75` (`main`).
- **`phase-4-firebase` (`18032b2`):** 26 files changed (`+1773 / -92`).
- **Overlapping files:** 16 files modified on both branches (`package.json`, `package-lock.json`, `.env.example`, `.gitignore`, `App.jsx`, `useLocalStorage.js`, and 10 UI/Dashboard components).
- **Decision:** Port `phase-4-firebase` modules selectively onto the Phase 5.17 codebase rather than running a raw `git merge`, preserving all Phase 5.15–5.17 fixes (ESLint 0/0, Tailwind v4 dark mode, Jest suite, `/api/chat` stabilization).

## Key Gaps & Risks Identified

1. **Unprotected `/api/chat` & Missing `Authorization` Headers:** Backend lacks `firebase-admin` token verification, `express-rate-limit`, and `CORS_ORIGIN` restriction; none of the 9 frontend AI callers send a Firebase ID token yet.
2. **Phase 5.x Data Not in Firestore:** `practiceHistory`, `aiAnalyticsReport`, `weeklyStrategy`, `revisionNotes`, `aiStudyPlan`, and `dashboardTasks` are only in `localStorage`.
3. **`setDoc(..., { merge: true })` Array Constraint:** `useFirestoreSingleton` merges objects; arrays (`practiceHistory`, `dashboardTasks`) must be wrapped (e.g., `{ items: [...] }`) when persisted to Firestore.
4. **Logout Cache Leakage:** `localStorage` keys should be cleared (or scoped by `uid`) on logout so one user's cached study/practice data does not leak to another user on the same browser.
5. **Jest & ESLint Compatibility:** `Login.jsx`, `Signup.jsx`, `ProtectedRoute.jsx`, and `AuthContext.jsx` must be cleaned for 0-error ESLint and `dark:` styling; `firebase` / `useAuth` must be cleanly mockable in Jest.
