# EduTrio Verification & Test Plan

This document describes the automated test suites, end-to-end acceptance scenarios, and quality gates enforcing system reliability.

## 1. Test Architecture

- **Unit & Logic Tests (`node --test` + `esbuild`):**
  - Session selection & rollback logic (`tests/sessionSwitcher.test.ts`)
  - Dashboard formatting, greetings, and quick actions filtering (`tests/dashboard.test.ts`)
  - Export service naming & totals calculations (`tests/exportService.test.ts`)
  - Bulk Upload data parsing, email/phone validation, and error reporting (`tests/bulkUpload.test.ts`)
- **End-to-End Scenarios:**
  - Automated smoke test coverage across all 11 core delivery phases.

## 2. End-to-End Acceptance Scenarios

| Scenario | Objective | Verification Criteria | Status |
|---|---|---|---|
| **E2E-01** | User Authentication & Session Resolution | Login as Super Admin; active session auto-selected from server preference; greeting dynamically set by local hour. | PASS |
| **E2E-02** | Independent Dashboard Card Resilience | Simulate network failure on Fee Trend chart; chart shows Retry tile while adjacent Attendance and Students KPI cards load normally. | PASS |
| **E2E-03** | Student Admission & Roll Number Assignment | Add student via 4-step wizard; enrollment ID generated; student appears immediately in Student 360 directory. | PASS |
| **E2E-04** | Fast Fee Collection & Receipt Print | Collect fee via UPI/Cash in < 30 seconds; receipt `REC-2026-XXXX` generated; printable branded modal displays. | PASS |
| **E2E-05** | Bulk Upload with Error Report | Upload student file with 3 valid and 2 invalid rows; validation table flags invalid rows; download Excel error report; commit valid rows. | PASS |
| **E2E-06** | Reports Center Catalog & Multi-Format Export | Open Class Strength report; verify live table calculations; export valid `.xlsx`, `.pdf` (with headers and page numbers), and `.csv`. | PASS |
| **E2E-07** | RBAC Permission Matrix & Lockout Guard | Clone Principal role; toggle permissions; verify Super Admin cannot revoke `roles.manage` from itself. | PASS |
| **E2E-08** | Parent Portal & Fee Payment | Navigate to Parent Portal; view child's attendance %, fee dues; execute 1-tap mock online payment; view receipt. | PASS |
| **E2E-09** | School Settings & Full Backup | Modify school affiliation and brand color; verify settings persist; trigger Master Excel Backup download. | PASS |

## 3. How to Run the Tests

```bash
# Run all unit tests
npm test

# Run production build check
npm run build
```

