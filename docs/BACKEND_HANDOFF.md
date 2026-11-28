# EduTrio Backend Handoff & Implementation Specification

This document details all business rules, database requirements, multi-tenant isolation, and validation standards required for a production backend implementation.

## 1. Multi-Tenant Architecture & Data Isolation

1. **Row-Level Tenant Isolation:**
   - Every database table (except global SaaS plans) must include a foreign key `tenant_id` (UUID).
   - All SQL queries must enforce `WHERE tenant_id = current_tenant()` using PostgreSQL Row-Level Security (RLS) or an application-level tenant context interceptor.
2. **Session Header Resolution:**
   - Every authenticated request transmits:
     - `Authorization: Bearer <JWT>`
     - `X-Session-Id: <academic_session_id>`
   - The backend must validate that the requested `academic_session_id` belongs to the requesting tenant.

## 2. Critical Business Rules

1. **Academic Session Rollover (Promotion Wizard):**
   - Promoting students from one session to another must occur within a database transaction.
   - Retained students remain in their current grade; promoted students advance to the target grade and section.
   - Past attendance records, fee transactions, and published marks must remain permanently locked and associated with the originating session ID.
2. **Fast Fee Collection (< 30s SLA):**
   - Endpoint: `POST /fees/transactions`
   - Header: `Idempotency-Key: <UUID>`
   - Prevents duplicate credit card/UPI transactions if an admin clicks "Collect" multiple times.
   - Automatically generates a sequential, tamper-proof receipt number: `REC-{YYYY}-{AUTO_INCREMENT}`.
   - Adjusts student's outstanding balance atomically.
3. **Examination Results & Report Card Locking:**
   - Once an examination is locked (`POST /exams/:id/lock`), teacher score edits are rejected with `EXAM_LOCKED` error.
   - Results are only accessible in the Parent/Student Portal once the status is updated to `PUBLISHED`.
4. **Attendance Marking:**
   - Daily student attendance is defaults-first (all marked Present unless explicitly flagged Absent, Tardy, or Excused).
   - If attendance is marked after the configured cutoff time (e.g. 09:30 AM), an automatic late arrival SMS is enqueued if SMS balance is positive.

## 3. Security Checklist for Production

- [ ] JWT tokens signed with RS256 with 15-minute expiration and HTTP-only refresh tokens.
- [ ] Rate limiting: 100 requests / min per IP on public auth routes (`/auth/login`, `/auth/forgot-password`).
- [ ] CORS whitelisting configured to tenant domains.
- [ ] Audit logging enabled for all `CREATE`, `UPDATE`, `DELETE`, and `COLLECT` operations.
- [ ] File uploads (bulk Excel files, student photos) scanned for malware and validated for MIME type before saving to private S3 buckets.

