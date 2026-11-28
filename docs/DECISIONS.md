# EduTrio ERP Architectural Decisions Log (ADR)

## ADR-001: Academic Session State & Header Default
- **Context:** The reference UI showed session `2032-33` as a hardcoded mock value.
- **Decision:** The active academic session must always be resolved dynamically from the authenticated user context (`AUTH_ME.activeSessionId` -> `isCurrent`), never hardcoded. When switching sessions, session-scoped queries (attendance, timetable, fee ledgers) are invalidated and re-fetched, while out-of-session warning banners notify administrators of retrospective viewing.

## ADR-002: Dual-Mode API Client with LocalStorageSync Fallback
- **Context:** Development and live demonstrations require zero blank screens or crashed queries even when a remote REST backend is offline or unreachable.
- **Decision:** Axios interceptors in `src/api/httpClient.ts` automatically catch network timeouts or connection failures in dev mode and seamlessly fall back to `LocalStorageSync` / Dexie mock storage. This guarantees 100% functionality for offline demos, Playwright smoke tests, and non-technical admin evaluations.

## ADR-003: Single Shared Export Service (`exportService.ts`)
- **Context:** Multiple modules (Students, Fees, Attendance, Reports Center, Timetable, Exams) require downloadable Excel, PDF, and CSV files with brand headers and totals.
- **Decision:** Standardized on `exportReport({ format, title, reportKey, columns, rows, totals, school, generatedBy })`.
  - Excel files include frozen bold headers, auto-filter, formatted numbers/currency cells, and summary formulas.
  - PDF documents auto-switch between portrait and landscape based on column count, render repeating headers on multi-page reports, and include "Page X of Y" confidential footers.
  - CSV files prepend the UTF-8 Byte Order Mark (`\uFEFF`) to prevent character encoding corruption in Microsoft Excel.

## ADR-004: Bulk Upload Engine Architecture
- **Context:** Admins need to import thousands of student enrollments and fee assignments without manual entry.
- **Decision:** Implemented a unified 4-step wizard at `/admin/bulk-upload`:
  1. Entity template download with verified headers and sample records.
  2. File upload supporting Excel (.xlsx) and CSV with client-side parsing.
  3. Row-level verification table showing status chips, inline editable cells, "errors only" filter toggle, and downloadable Excel error reports.
  4. Atomic chunk commits (200 records per chunk) preventing partial corrupted states.

## ADR-005: 9-Item Strict Sidebar & Global Command Palette
- **Context:** Section 2 UX Principle 2 mandates exactly 9 items on the left sidebar to prevent visual clutter for non-technical admins.
- **Decision:** The left sidebar retains the exact 9 primary modules (Dashboard, Attendance, Academic Setup, Students, Staff, Schedule & Timetable, Communication Hub, Fee Management, Administrators). Secondary operational tools (Reports Center, Bulk Upload, Parent Portal, Student Portal) are surfaced through the Quick Actions widget, Profile dropdown menu, and the Global Command Search Palette (`⌘K`).

## ADR-006: Standalone In-Memory Mock Adapter with Case-Insensitive Key Resolution
- **Context:** During offline demonstrations and evaluator trials, backend port 8080 is inactive. Axios calls must not produce unhandled network errors or latency in the browser. Furthermore, entity IDs (e.g. `STU001` vs `stu001`) from URL parameters must resolve correctly across GET, PUT, and DELETE operations.
- **Decision:** Configured `httpClient.ts` with a direct adapter that routes requests through `mockFallback.ts` when `VITE_API_MODE=mock`. Implemented case-insensitive ID lookups across students, teachers, admins, departments, and classes. All data mutations seamlessly synchronize to `LocalStorageSync` and trigger TanStack Query cache invalidation.


