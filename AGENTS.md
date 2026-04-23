# AGENTS.md

## Project Snapshot
- `scholr-react` is a Vite + React frontend for a Spring backend that serves APIs under `/api` (see `README.md`, `vite.config.js`, `src/lib/api.js`).
- Auth is role-based (`ADMIN`, `TEACHER`, `STUDENT`, `PARENT`), and UI routing is done client-side in `src/App.jsx` via `PortalRouter`.
- This repo currently has no test runner configured; verification is via build + manual portal flow checks.

## Fast Start / Verification
- Install + dev server:
  - `npm install`
  - `npm run dev`
- Production bundle smoke check:
  - `npm run build`
  - `npm run preview`
- Backend expectation for local development: API reachable at `http://localhost:8080/api` unless env overrides are set.

## Architecture That Matters
- App entry: `src/main.jsx` -> `src/App.jsx` -> `AuthProvider` (`src/context/AuthContext.jsx`).
- Session source of truth is `AuthContext`; it persists to `localStorage` key `scholr-session`.
- Shared shell/layout for logged-in users is `src/components/AppShell.jsx`; role pages render inside it.
- Role portals are separated by file and API client:
  - Admin: `src/pages/AdminPortal.jsx` + `adminApi`
  - Teacher: `src/pages/TeacherPortal.jsx` + `teacherApi`
  - Student: `src/pages/StudentPortal.jsx` + `studentApi`
  - Parent: `src/pages/ParentPortal.jsx` + `parentApi`

## API + Data Flow Conventions
- All HTTP calls go through `request()` in `src/lib/api.js`; keep new endpoints in this file, grouped by role.
- `request()` always sends JSON, adds Bearer token when provided, and throws `Error(payload.message || fallback)` for non-2xx responses.
- UI components generally catch errors and surface them via local `error` state message strips.
- Portals load initial data with `useEffect` + `Promise.all(...)` and a component-local `active` flag to avoid setting state after unmount.
- Numeric IDs from form controls are string-backed in state and converted with `Number(...)` right before API submission.

## Project-Specific UX Patterns
- `AuthScreen` uses admin-assisted signup (not public self-signup): `onboardingApi.createManagedAccount()` logs in as admin and creates teacher/student/parent accounts.
- Section headers intentionally describe backend endpoint mappings (example: "Maps to GET /api/admin/teachers" in `AdminPortal.jsx`); keep this style when adding sections.
- Forms use reusable primitives from `src/components/FormField.jsx`; prefer `FormField`, `SelectField`, `TextAreaField` over ad hoc inputs.
- Tabular data uses `src/components/DataTable.jsx` with `columns` metadata and optional `render` / `renderActions` callbacks.
- Enum/status display should go through `formatEnum()` and `StatusBadge` rather than raw backend enum strings.

## Styling + UI Structure
- Global styles live in `src/styles/global.css`; it defines design tokens (`:root` CSS vars) and shared utility/layout classes.
- Keep component markup aligned to existing class families (`section-card`, `metric-grid`, `form-grid`, `page-nav`, `message-strip`) for consistent behavior and responsive rules.

## Environment + Integration Notes
- Env vars are documented in `.env.example`:
  - `VITE_PROXY_TARGET` for Vite dev proxy target
  - `VITE_API_BASE_URL` for frontend API base path
- Vite proxy (`vite.config.js`) forwards `/api` to backend during development; avoid hardcoding full backend origins in components.

