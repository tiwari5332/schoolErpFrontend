# EduTrio School ERP — Complete API Contract

> **Base Prefix**: `/api/v1` (except `/health/live`, `/health/ready`, `/docs`, `/docs/json`)
> **Source**: Verified directly against all 25 NestJS controllers in `schoolErpBackend/src/modules/` and frontend `httpClient` / `src/api/services/`.

---

## 1. Global Conventions

### Request Headers
| Header | Required | Description |
| :--- | :--- | :--- |
| `Content-Type` | Yes (JSON) | `application/json` (or `multipart/form-data` for file/bulk uploads) |
| `Accept` | Recommended | `application/json` |
| `Authorization` | Protected routes | `Bearer <accessToken>` |
| `X-Session-Id` | Optional | Active Academic Session ID for session-scoped isolation |
| `x-tenant-slug` | Optional | School/Tenant slug for multi-tenant resolution |

### Standard Success Response Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "total": 120,
    "page": 1,
    "pageSize": 20,
    "totalPages": 6
  },
  "requestId": "req_89f2a014e"
}
```

### Standard Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Human-readable error message",
    "details": []
  }
}
```

Common error codes: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `INTERNAL_ERROR` (500).

---

## 2. Health & Onboarding

### Health (`health.controller.ts`)
*(Excluded from `/api/v1` prefix)*

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health/live` | Public | Liveness probe |
| `GET` | `/health/ready` | Public | Readiness probe (DB connectivity check) |

### Onboarding (`onboarding.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/public/plans` | Public | `PLANS_LIST` | List available SaaS subscription plans |
| `POST` | `/api/v1/public/schools/register` | Public | `TENANT_REGISTER` | Register a new school tenant and initial admin |
| `GET` | `/api/v1/onboarding/status` | Protected | `ONBOARDING_STATUS` | Get school onboarding checklist progress |
| `POST` | `/api/v1/onboarding/dismiss` | Protected | `ONBOARDING_DISMISS` | Dismiss onboarding banner/checklist |

---

## 3. Authentication, Profile & 2FA (`auth.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/auth/tenants` | Public | — | List active schools/tenants for login selector (aliases: `/public/tenants`, `/tenants`) |
| `POST` | `/api/v1/auth/login` | Public | `AUTH_LOGIN` | Standard login (returns tokens or 2FA challenge) (alias: `/login`) |
| `POST` | `/api/v1/auth/teacher/login` | Public | — | Teacher/Staff portal login (alias: `/teacher/login`) |
| `POST` | `/api/v1/auth/parent/login` | Public | — | Parent/Student portal login (alias: `/parent/login`) |
| `POST` | `/api/v1/auth/refresh` | Public | `AUTH_REFRESH` | Rotate access & refresh tokens |
| `POST` | `/api/v1/auth/logout` | Protected | `AUTH_LOGOUT` | Revoke current refresh token session |
| `GET` | `/api/v1/auth/me` | Protected | `AUTH_ME` | Get authenticated user profile, role & permissions (alias: `/me` [Public/optional]) |
| `POST` | `/api/v1/auth/forgot-password` | Public | `AUTH_FORGOT_PASSWORD` | Initiate forgot-password reset flow (alias: `/forgot-password`) |
| `POST` | `/api/v1/auth/reset-password` | Public | `AUTH_RESET_PASSWORD` | Complete password reset with token (alias: `/reset-password`) |
| `POST` | `/api/v1/auth/change-password` | Protected | `AUTH_CHANGE_PASSWORD` | Change password for authenticated user |
| `PUT` | `/api/v1/auth/profile` | Protected | `AUTH_UPDATE_PROFILE` | Update authenticated user profile |
| `GET` | `/api/v1/auth/2fa/status` | Protected | — | Get 2FA enrollment & policy status |
| `POST` | `/api/v1/auth/2fa/enroll/start` | Protected | — | Start Google Authenticator TOTP enrollment (QR/secret) |
| `POST` | `/api/v1/auth/2fa/enroll/verify` | Protected | — | Verify TOTP OTP & finalize 2FA setup (returns recovery codes) |
| `POST` | `/api/v1/auth/2fa/disable` | Protected | — | Disable 2FA (Staff only; blocked for mandatory School Admin) |
| `POST` | `/api/v1/auth/2fa/reset` | Protected | — | Reset 2FA secret for authenticated user |
| `POST` | `/api/v1/auth/2fa/recovery-codes/regenerate` | Protected | — | Regenerate one-time 2FA backup recovery codes |
| `POST` | `/api/v1/auth/2fa/challenge/enroll/start` | Public | — | Start mandatory 2FA setup using login challenge token |
| `POST` | `/api/v1/auth/2fa/challenge/enroll/verify` | Public | — | Verify & complete mandatory 2FA setup during login |
| `POST` | `/api/v1/auth/2fa/challenge/verify-otp` | Public | — | Complete login by verifying Authenticator OTP |
| `POST` | `/api/v1/auth/2fa/challenge/verify-recovery` | Public | — | Complete login using a one-time recovery code |
| `POST` | `/api/v1/auth/2fa/recovery-requests` | Public | — | Submit lost-device 2FA recovery request |
| `GET` | `/api/v1/auth/2fa/recovery-requests` | Protected | — | List pending/audited 2FA recovery requests (Admin/Platform Owner) |
| `POST` | `/api/v1/auth/2fa/recovery-requests/:id/decision` | Protected | — | Approve or reject a 2FA recovery request |

---

## 4. Users, Roles & Permissions

### Users (`users.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users` | Protected | `USERS_LIST` | List tenant user accounts |
| `POST` | `/api/v1/users/invite` | Protected | `USER_INVITE` | Invite a new user to the tenant |
| `PUT` | `/api/v1/users/:userId` | Protected | `USER_UPDATE` | Update user details & assigned role |
| `PATCH` | `/api/v1/users/:userId/status` | Protected | `USER_STATUS` | Activate or deactivate user |
| `POST` | `/api/v1/users/:userId/reset-password` | Protected | `USER_RESET_PASSWORD` | Trigger password reset email/token for user |
| `POST` | `/api/v1/auth/accept-invite` | Public | `INVITE_ACCEPT` | Accept user invitation and set password |

### Roles & Permissions (`roles.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/roles` | Protected | `ROLES_LIST` | List roles and their permission sets |
| `POST` | `/api/v1/roles` | Protected | `ROLE_CREATE` | Create a custom role |
| `PUT` | `/api/v1/roles/:roleId` | Protected | `ROLE_UPDATE` | Update role name & permissions |
| `DELETE` | `/api/v1/roles/:roleId` | Protected | `ROLE_DELETE` | Delete custom role |
| `GET` | `/api/v1/permissions` | Protected | `PERMISSIONS_CATALOG` | Get full catalog of RBAC permission keys |

---

## 5. Dashboard, Approvals, Search & Notifications (`dashboard.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/kpis/students` | Protected | `DASH_KPI_STAFF` | Student KPI summary |
| `GET` | `/api/v1/dashboard/kpis/staff` | Protected | `DASH_KPI_FEES_TODAY` | Staff KPI summary |
| `GET` | `/api/v1/dashboard/kpis/fees-today` | Protected | `DASH_KPI_ATTENDANCE` | Today's fee collection KPI |
| `GET` | `/api/v1/dashboard/kpis/attendance` | Protected | — | Today's attendance KPI |
| `GET` | `/api/v1/dashboard/attendance` | Protected | — | Attendance widget overview |
| `GET` | `/api/v1/dashboard/communication-balance` | Protected | — | SMS/Email communication credits balance |
| `GET` | `/api/v1/dashboard/staff-attendance` | Protected | — | Staff attendance overview |
| `GET` | `/api/v1/dashboard/pending-actions` | Protected | — | Pending operational actions summary |
| `GET` | `/api/v1/dashboard/summary` | Protected | — | Consolidated dashboard summary |
| `GET` | `/api/v1/dashboard/quick-actions` | Protected | `DASH_QUICK_ACTIONS` | Role-filtered quick actions (alias: `/me/quick-actions`) |
| `GET` | `/api/v1/dashboard/charts/fee-trend` | Protected | `DASH_FEE_TREND` | Fee collection trend chart data |
| `GET` | `/api/v1/dashboard/charts/attendance-trend` | Protected | `DASH_ATTENDANCE_TREND` | Attendance trend chart data |
| `GET` | `/api/v1/dashboard/pending-approvals` | Protected | `DASH_PENDING_APPROVALS` | Pending approvals preview |
| `GET` | `/api/v1/dashboard/morning-operations` | Protected | `APPROVALS_LIST` | Morning operations briefing |
| `GET` | `/api/v1/approvals` | Protected | `APPROVALS_LIST` | List approval requests |
| `POST` | `/api/v1/approvals/:approvalId/decision` | Protected | `APPROVAL_DECIDE` | Approve or reject a pending request |
| `GET` | `/api/v1/search` | Protected | `GLOBAL_SEARCH` | Global search across students, staff, classes |
| `GET` | `/api/v1/notifications` | Protected | `NOTIFICATIONS_LIST` | List user notifications |
| `PATCH` | `/api/v1/notifications/:notificationId/read` | Protected | `NOTIFICATION_READ` | Mark a notification as read |
| `POST` | `/api/v1/notifications/read-all` | Protected | `NOTIFICATIONS_READ_ALL` | Mark all notifications as read |

---

## 6. Academic Structure (`academic.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/academic/sessions` | Protected | `SESSIONS_LIST` | List academic sessions (alias: `/academic-sessions`) |
| `POST` | `/api/v1/academic/sessions` | Protected | `SESSION_CREATE` | Create academic session (alias: `/academic-sessions`) |
| `POST` | `/api/v1/academic/sessions/:sessionId/activate` | Protected | `SESSION_ACTIVATE` | Activate session (alias: `/academic-sessions/:sessionId/activate`) |
| `POST` | `/api/v1/academic/sessions/:sessionId/set-current` | Protected | — | Set current active session (alias: `/academic-sessions/:sessionId/set-current`) |
| `POST` | `/api/v1/academic/sessions/:sessionId/rollover` | Protected | `SESSION_ROLLOVER` | Roll over classes/students to next session (alias: `/academic-sessions/:sessionId/rollover`) |
| `POST` | `/api/v1/academic/sessions/:sessionId/lock` | Protected | `SESSION_LOCK` | Lock session against edits (alias: `/academic-sessions/:sessionId/lock`) |
| `GET` | `/api/v1/academic/classes` | Protected | `CLASSES_LIST` | List classes with sections |
| `POST` | `/api/v1/academic/classes` | Protected | `CLASS_CREATE` | Create a class |
| `PUT` | `/api/v1/academic/classes/:classId` | Protected | `CLASS_UPDATE` | Update a class |
| `DELETE` | `/api/v1/academic/classes/:classId` | Protected | `CLASS_DELETE` | Delete a class |
| `POST` | `/api/v1/academic/sections` | Protected | — | Create a section |
| `PUT` | `/api/v1/academic/sections/:sectionId` | Protected | — | Update a section |
| `DELETE` | `/api/v1/academic/sections/:sectionId` | Protected | — | Delete a section |
| `POST` | `/api/v1/academic/sections/:sectionId/students/assign` | Protected | — | Bulk assign students to section |
| `POST` | `/api/v1/academic/sections/:sectionId/students/unassign` | Protected | — | Unassign students from section |
| `POST` | `/api/v1/academic/sections/:sectionId/roll-numbers/generate` | Protected | — | Auto-generate exam roll numbers for section |
| `GET` | `/api/v1/academic/subjects` | Protected | `SUBJECTS_LIST` | List subjects |
| `POST` | `/api/v1/academic/subjects` | Protected | `SUBJECT_CREATE` | Create subject |
| `PUT` | `/api/v1/academic/subjects/:subjectId` | Protected | `SUBJECT_UPDATE` | Update subject |
| `DELETE` | `/api/v1/academic/subjects/:subjectId` | Protected | — | Delete subject |
| `PUT` | `/api/v1/academic/classes/:classId/subjects` | Protected | `CLASS_SUBJECTS_ASSIGN` | Assign subjects to a class |
| `GET` | `/api/v1/academic/subject-mappings` | Protected | — | List section-subject-teacher mappings |
| `PUT` | `/api/v1/academic/sections/:sectionId/subject-mappings` | Protected | — | Save section-subject-teacher mappings |
| `GET` | `/api/v1/academic/grade-scales` | Protected | `GRADE_SCALES_LIST` | List grading scales |
| `PUT` | `/api/v1/academic/grade-scales/:gradeScaleId` | Protected | `GRADE_SCALE_UPSERT` | Create/update grading scale |
| `DELETE` | `/api/v1/academic/grade-scales/:gradeScaleId` | Protected | — | Delete grading scale |
| `GET` | `/api/v1/academic/departments` | Protected | — | List departments (aliases: `/departments`, `/staff/departments`) |
| `GET` | `/api/v1/academic/departments/:id` | Protected | — | Get department by ID (alias: `/departments/:id`) |
| `POST` | `/api/v1/academic/departments` | Protected | — | Create department (aliases: `/departments`, `/staff/departments`) |
| `PUT` | `/api/v1/academic/departments/:id` | Protected | — | Update department (aliases: `/departments/:id`, `/staff/departments/:id`) |
| `DELETE` | `/api/v1/academic/departments/:id` | Protected | — | Delete department (aliases: `/departments/:id`, `/staff/departments/:id`) |
| `GET` | `/api/v1/academic/rooms` | Protected | — | List classrooms/rooms |
| `POST` | `/api/v1/academic/rooms` | Protected | — | Create room |
| `DELETE` | `/api/v1/academic/rooms/:roomId` | Protected | — | Delete room |
| `GET` | `/api/v1/academic/houses` | Protected | — | List school houses |
| `POST` | `/api/v1/academic/houses` | Protected | — | Create school house |
| `DELETE` | `/api/v1/academic/houses/:houseId` | Protected | — | Delete school house |

---

## 7. Students & Admissions (`students.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/students` | Protected | `STUDENTS_LIST` | Paginated/filtered list of students |
| `POST` | `/api/v1/students` | Protected | `STUDENT_CREATE` | Create student (auto-generates Student ID `<SCHOOL_SHORT>-<NNNN>`) |
| `GET` | `/api/v1/students/next-admission-no` | Protected | `STUDENT_NEXT_ADMISSION_NO` | Preview next auto-generated Student ID |
| `POST` | `/api/v1/students/promotions` | Protected | `STUDENT_PROMOTE` | Promote students to next class/session |
| `POST` | `/api/v1/students/bulk-status` | Protected | — | Bulk update student statuses |
| `POST` | `/api/v1/students/auto-roll-numbers` | Protected | — | Auto-assign exam roll numbers |
| `POST` | `/api/v1/students/id-cards/pdf` | Protected | — | Generate student ID cards PDF |
| `POST` | `/api/v1/students/id-cards` | Protected | `STUDENT_ID_CARDS` | Queue student ID card batch |
| `GET` | `/api/v1/students/id-cards/:batchId` | Protected | — | Get student ID card batch status |
| `GET` | `/api/v1/students/:studentId` | Protected | `STUDENT_GET` | Get full 360° student profile |
| `PUT` | `/api/v1/students/:studentId` | Protected | `STUDENT_UPDATE` | Update student details |
| `PATCH` | `/api/v1/students/:studentId/status` | Protected | `STUDENT_STATUS` | Update student active/inactive status |
| `DELETE` | `/api/v1/students/:studentId` | Protected | `STUDENT_DELETE` | Delete student |
| `POST` | `/api/v1/students/:studentId/documents` | Protected | `STUDENT_DOCUMENT_UPLOAD` | Upload student document |
| `GET` | `/api/v1/students/:studentId/documents/:docId` | Protected | — | Download/view student document |
| `DELETE` | `/api/v1/students/:studentId/documents/:docId` | Protected | — | Delete student document |
| `GET` | `/api/v1/students/:studentId/incidents` | Protected | — | List student disciplinary/achievement incidents |
| `POST` | `/api/v1/students/:studentId/incidents` | Protected | — | Log student incident |
| `DELETE` | `/api/v1/students/:studentId/incidents/:incidentId` | Protected | — | Delete student incident |
| `PATCH` | `/api/v1/students/:studentId/leaves/:leaveId` | Protected | — | Approve/reject student leave request |
| `POST` | `/api/v1/students/:studentId/transfer-certificate` | Protected | `STUDENT_TC_GENERATE` | Issue Transfer Certificate (checks fee clearance) |
| `GET` | `/api/v1/students/:studentId/clearance` | Protected | — | Check student fee/library clearance status |
| `GET` | `/api/v1/admissions/enquiries` | Protected | — | List admission enquiries |
| `POST` | `/api/v1/admissions/enquiries` | Protected | — | Create admission enquiry |
| `PATCH` | `/api/v1/admissions/enquiries/:enquiryId` | Protected | — | Update enquiry status/notes |
| `POST` | `/api/v1/admissions/enquiries/:enquiryId/convert` | Protected | — | Convert enquiry into enrolled student |

---

## 8. Staff, Leaves & Payroll (`staff.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff` | Protected | `STAFF_LIST` | List staff members |
| `POST` | `/api/v1/staff` | Protected | `STAFF_CREATE` | Create staff & provision portal login |
| `GET` | `/api/v1/staff/:staffId` | Protected | `STAFF_GET` | Get staff 360° profile |
| `PUT` | `/api/v1/staff/:staffId` | Protected | `STAFF_UPDATE` | Update staff profile |
| `PATCH` | `/api/v1/staff/:staffId/status` | Protected | `STAFF_STATUS` | Update staff status |
| `DELETE` | `/api/v1/staff/:staffId` | Protected | `STAFF_DELETE` | Delete staff member |
| `POST` | `/api/v1/staff/:staffId/reset-password` | Protected (School Admin only) | — | Generate temporary password (`mustChangePassword=true`), revoke refresh tokens, email staff |
| `GET` | `/api/v1/staff/me/profile` | Protected | — | Get logged-in staff self-service profile |
| `PUT` | `/api/v1/staff/me/profile` | Protected | — | Update logged-in staff self-service profile |
| `GET` | `/api/v1/staff/me/leaves` | Protected | — | Get logged-in staff leave history & balances |
| `GET` | `/api/v1/staff/me/payslips` | Protected | — | Get logged-in staff payslips |
| `POST` | `/api/v1/staff/me/payroll/verify-pin` | Protected | — | Verify payroll PIN for sensitive payslip view |
| `GET` | `/api/v1/staff/settings` | Protected | — | Get HR/payroll/attendance settings |
| `PUT` | `/api/v1/staff/settings` | Protected | — | Save HR/payroll/attendance settings |
| `GET` | `/api/v1/staff/payroll` | Protected | — | List payroll runs |
| `POST` | `/api/v1/staff/payroll/generate` | Protected | — | Generate monthly payroll |
| `PATCH` | `/api/v1/staff/payroll/:payrollId/pay` | Protected | — | Mark payroll entry as paid |
| `GET` | `/api/v1/staff/payroll/schedule` | Protected | — | Get auto-payroll schedule config |
| `POST` | `/api/v1/staff/payroll/run-due` | Protected | — | Trigger due auto-payroll runs |
| `GET` | `/api/v1/staff/leave-templates` | Protected | — | List leave policy templates |
| `POST` | `/api/v1/staff/leave-templates` | Protected | — | Create leave template |
| `PUT` | `/api/v1/staff/leave-templates/:templateId` | Protected | — | Update leave template |
| `DELETE` | `/api/v1/staff/leave-templates/:templateId` | Protected | — | Delete leave template |
| `POST` | `/api/v1/staff/leave-templates/:templateId/assign` | Protected | — | Assign leave template to staff |
| `GET` | `/api/v1/staff/salary-templates` | Protected | — | List salary structure templates |
| `POST` | `/api/v1/staff/salary-templates` | Protected | — | Create salary template |
| `PUT` | `/api/v1/staff/salary-templates/:templateId` | Protected | — | Update salary template |
| `DELETE` | `/api/v1/staff/salary-templates/:templateId` | Protected | — | Delete salary template |
| `POST` | `/api/v1/staff/salary-templates/:templateId/assign` | Protected | — | Assign salary template to staff |
| `POST` | `/api/v1/leaves` | Protected | `LEAVE_APPLY` | Apply for staff leave |
| `GET` | `/api/v1/leaves` | Protected | `LEAVES_LIST` | List staff leave applications |
| `POST` | `/api/v1/leaves/:leaveId/decision` | Protected | `LEAVE_DECIDE` | Approve/reject staff leave |
| `POST` | `/api/v1/leaves/:leaveId/cancel` | Protected | `LEAVE_CANCEL` | Cancel leave application |

---

## 9. Attendance (`attendance.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/attendance/students` | Protected | `ATT_STUDENT_GET` | Get student attendance register for date/section |
| `POST` | `/api/v1/attendance/students` | Protected | `ATT_STUDENT_MARK` | Mark/save student attendance |
| `GET` | `/api/v1/attendance/students/summary` | Protected | `ATT_STUDENT_SUMMARY` | Get student attendance summary |
| `GET` | `/api/v1/attendance/students/monthly` | Protected | `ATT_STUDENT_MONTHLY` | Get monthly student attendance sheet |
| `GET` | `/api/v1/attendance/staff` | Protected | `ATT_STAFF_GET` | Get staff attendance register for date |
| `POST` | `/api/v1/attendance/staff` | Protected | `ATT_STAFF_MARK` | Mark/save staff attendance |
| `POST` | `/api/v1/attendance/staff/check-in` | Protected | `ATT_STAFF_SELF_CHECKIN` | Staff self check-in/check-out |
| `GET` | `/api/v1/attendance/staff/me` | Protected | — | Get logged-in staff attendance records |
| `GET` | `/api/v1/attendance/staff/monthly` | Protected | `ATT_STAFF_MONTHLY` | Get monthly staff attendance sheet |

---

## 10. Timetable (`timetable.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/timetable/periods` | Protected | `PERIODS_GET` | Get school bell/period schedule |
| `PUT` | `/api/v1/timetable/periods` | Protected | `PERIODS_PUT` | Update bell/period schedule |
| `GET` | `/api/v1/timetable/class` | Protected | `TIMETABLE_BY_CLASS` | Get timetable for a class/section |
| `GET` | `/api/v1/timetable/teacher` | Protected | `TIMETABLE_BY_TEACHER` | Get timetable for a teacher |
| `PUT` | `/api/v1/timetable/entries` | Protected | `TIMETABLE_ENTRY_UPSERT` | Create/update timetable slot |
| `DELETE` | `/api/v1/timetable/entries/:entryId` | Protected | `TIMETABLE_ENTRY_DELETE` | Delete timetable slot |
| `POST` | `/api/v1/timetable/substitutions` | Protected | `TIMETABLE_SUBSTITUTE` | Assign substitute teacher |
| `GET` | `/api/v1/timetable/free-teachers` | Protected | `TIMETABLE_FREE_TEACHERS` | Find available teachers for a period |

---

## 11. Exams & Report Cards (`exams.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/exams` | Protected | `EXAMS_LIST` | List exams |
| `POST` | `/api/v1/exams` | Protected | `EXAM_CREATE` | Create exam |
| `GET` | `/api/v1/exams/:examId` | Protected | `EXAM_GET` | Get exam details |
| `PUT` | `/api/v1/exams/:examId` | Protected | `EXAM_UPDATE` | Update exam |
| `DELETE` | `/api/v1/exams/:examId` | Protected | `EXAM_DELETE` | Delete exam |
| `GET` | `/api/v1/exams/:examId/marks` | Protected | `EXAM_MARKS_GET` | Get exam marksheet |
| `PUT` | `/api/v1/exams/:examId/marks` | Protected | `EXAM_MARKS_SAVE` | Save student marks |
| `POST` | `/api/v1/exams/:examId/marks/lock` | Protected | `EXAM_MARKS_LOCK` | Lock marks against edits |
| `POST` | `/api/v1/exams/:examId/marks/unlock` | Protected | `EXAM_MARKS_UNLOCK` | Unlock marks |
| `POST` | `/api/v1/exams/:examId/marks/import` | Protected | `EXAM_MARKS_IMPORT` | Bulk import exam marks |
| `POST` | `/api/v1/exams/:examId/publish` | Protected | `EXAM_PUBLISH` | Publish exam results |
| `POST` | `/api/v1/exams/:examId/teacher-submit` | Protected | — | Teacher marks submission |
| `POST` | `/api/v1/exams/:examId/unpublish` | Protected | `EXAM_UNPUBLISH` | Unpublish exam results |
| `GET` | `/api/v1/exams/:examId/results` | Protected | `EXAM_RESULTS` | Get compiled exam results |
| `GET` | `/api/v1/students/:studentId/report-card` | Protected | `REPORT_CARD_GET` | Get student report card data |
| `POST` | `/api/v1/exams/:examId/report-cards/pdf` | Protected | `REPORT_CARD_PDF_BULK` | Generate bulk report cards PDF |
| `POST` | `/api/v1/exams/:examId/admit-cards/pdf` | Protected | `ADMIT_CARDS_PDF` | Generate exam admit cards PDF |

---

## 12. Fee Management (`fees.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/fees/categories` | Protected | `FEE_CATEGORIES_LIST` | List fee categories |
| `POST` | `/api/v1/fees/categories` | Protected | `FEE_CATEGORY_CREATE` | Create fee category |
| `PUT` | `/api/v1/fees/categories/:categoryId` | Protected | — | Update fee category |
| `DELETE` | `/api/v1/fees/categories/:categoryId` | Protected | — | Delete fee category |
| `GET` | `/api/v1/fees/structures` | Protected | `FEE_STRUCTURES_LIST` | List class fee structures (due day resolved from School Settings) |
| `POST` | `/api/v1/fees/structures` | Protected | `FEE_STRUCTURE_CREATE` | Create fee structure |
| `PUT` | `/api/v1/fees/structures/:structureId` | Protected | `FEE_STRUCTURE_UPDATE` | Update fee structure |
| `DELETE` | `/api/v1/fees/structures/:structureId` | Protected | — | Delete fee structure |
| `GET` | `/api/v1/fees/students/:studentId/template` | Protected | — | Get student fee template |
| `PUT` | `/api/v1/fees/students/:studentId/template` | Protected | — | Save student fee template |
| `POST` | `/api/v1/fees/students/:studentId/generate-from-template` | Protected | — | Generate fee demands from student template |
| `POST` | `/api/v1/fees/students/:studentId/assign` | Protected | `FEE_ASSIGN_STUDENT` | Assign fee structure to student |
| `GET` | `/api/v1/fees/students/:studentId/ledger` | Protected | `FEE_STUDENT_LEDGER` | Get student fee ledger |
| `POST` | `/api/v1/fees/payments` | Protected | `FEE_COLLECT` | Collect fee payment |
| `GET` | `/api/v1/fees/payments` | Protected | `FEE_PAYMENTS_LIST` | List fee payment history (supports class, paymentMode, status, search, date filters) |
| `GET` | `/api/v1/fees/payments/:paymentId/receipt` | Protected | `FEE_RECEIPT` | Get fee receipt details |
| `POST` | `/api/v1/fees/payments/:paymentId/refund` | Protected | `FEE_PAYMENT_REFUND` | Refund/reverse a fee payment |
| `POST` | `/api/v1/fees/concessions` | Protected | `FEE_CONCESSION` | Apply fee concession/discount |
| `GET` | `/api/v1/fees/dues` | Protected | `FEE_DUES` | List pending student fee dues |
| `POST` | `/api/v1/fees/reminders` | Protected | `FEE_REMINDERS_SEND` | Send fee due reminders |
| `GET` | `/api/v1/fees/summary` | Protected | `FEE_SUMMARY` | Get overall fee collection summary |
| `POST` | `/api/v1/fees/online/initiate` | Protected | `FEE_ONLINE_INITIATE` | Initiate online payment gateway session |
| `POST` | `/api/v1/fees/online/confirm` | Protected | `FEE_ONLINE_CONFIRM` | Confirm online fee payment |

---

## 13. Communication, Calendar, Homework & PTM

### Communication (`communication.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/communication/notices` | Protected | `NOTICES_LIST` | List announcements/notices |
| `POST` | `/api/v1/communication/notices` | Protected | `NOTICE_CREATE` | Publish announcement/notice |
| `GET` | `/api/v1/communication/notices/:noticeId` | Protected | `NOTICE_GET` | Get notice details |
| `DELETE` | `/api/v1/communication/notices/:noticeId` | Protected | `NOTICE_DELETE` | Delete notice |
| `POST` | `/api/v1/communication/notices/recipient-count` | Protected | `NOTICE_RECIPIENT_COUNT` | Preview target recipient count |
| `GET` | `/api/v1/communication/templates` | Protected | `TEMPLATES_LIST` | List message templates |
| `PUT` | `/api/v1/communication/templates/:templateId` | Protected | `TEMPLATE_UPSERT` | Create/update message template |
| `GET` | `/api/v1/communication/threads` | Protected | `THREADS_LIST` | List message threads |
| `POST` | `/api/v1/communication/threads` | Protected | `THREAD_CREATE` | Start new message thread |
| `GET` | `/api/v1/communication/threads/:threadId/messages` | Protected | `THREAD_MESSAGES` | Get messages in thread |
| `POST` | `/api/v1/communication/threads/:threadId/messages` | Protected | `THREAD_SEND` | Send message in thread |
| `POST` | `/api/v1/communication/threads/:threadId/read` | Protected | `THREAD_READ` | Mark thread as read |
| `GET` | `/api/v1/portal/notices` | Protected | `PORTAL_NOTICES` | Get notices visible to Parent/Student portal |

### Calendar (`calendar.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/calendar/events` | Protected | `CALENDAR_EVENTS` | List calendar events & holidays (alias: `/events`) |
| `GET` | `/api/v1/calendar/upcoming` | Protected | `CALENDAR_UPCOMING` | List upcoming events (alias: `/events/upcoming`) |
| `POST` | `/api/v1/calendar/events` | Protected | `CALENDAR_EVENT_CREATE` | Create calendar event |
| `PUT` | `/api/v1/calendar/events/:eventId` | Protected | `CALENDAR_EVENT_UPDATE` | Update calendar event |
| `DELETE` | `/api/v1/calendar/events/:eventId` | Protected | `CALENDAR_EVENT_DELETE` | Delete calendar event |

### Homework (`homework.controller.ts`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/homework` | Protected | List homework assignments |
| `POST` | `/api/v1/homework` | Protected | Assign homework |
| `DELETE` | `/api/v1/homework/:homeworkId` | Protected | Delete homework |
| `GET` | `/api/v1/portal/children/:studentId/homework` | Protected | Get child homework list |
| `POST` | `/api/v1/portal/children/:studentId/homework/:homeworkId/submit` | Protected | Submit homework from portal |

### PTM & Teacher Remarks (`ptm.controller.ts`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/teacher/remarks` | Protected | List teacher student remarks |
| `POST` | `/api/v1/teacher/remarks/:studentId/notify` | Protected | Send remark notification to parent |
| `GET` | `/api/v1/portal/children/:studentId/ptm` | Protected | Get available PTM slots |
| `POST` | `/api/v1/portal/children/:studentId/ptm/book` | Protected | Book PTM slot |

---

## 14. Documents, Reports & Bulk Operations

### Documents & PDF/Email Dispatch (`documents.controller.ts`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/documents/templates` | Protected | List document templates |
| `POST` | `/api/v1/documents/templates` | Protected | Create document template |
| `PUT` | `/api/v1/documents/templates/:templateId` | Protected | Update document template |
| `POST` | `/api/v1/documents/templates/:templateId/activate` | Protected | Set active template |
| `DELETE` | `/api/v1/documents/templates/:templateId` | Protected | Delete document template |
| `GET` | `/api/v1/documents/pdf/fee-receipt/:studentId` | Protected | Generate Fee Receipt PDF |
| `GET` | `/api/v1/documents/pdf/tc/:studentId` | Protected | Generate Transfer Certificate PDF |
| `GET` | `/api/v1/documents/pdf/report-card/:studentId` | Protected | Generate Report Card PDF |
| `GET` | `/api/v1/documents/pdf/id-card/:studentId` | Protected | Generate Student ID Card PDF |
| `GET` | `/api/v1/documents/pdf/staff-id-card/:staffId` | Protected | Generate Staff ID Card PDF |
| `POST` | `/api/v1/documents/email/fee-receipt/:studentId` | Protected | Email Fee Receipt PDF |
| `POST` | `/api/v1/documents/email/tc/:studentId` | Protected | Email Transfer Certificate PDF |
| `POST` | `/api/v1/documents/email/report-card/:studentId` | Protected | Email Report Card PDF |
| `POST` | `/api/v1/documents/email/id-card/:studentId` | Protected | Email Student ID Card PDF |
| `POST` | `/api/v1/documents/email/staff-id-card/:staffId` | Protected | Email Staff ID Card PDF |

### Reports (`reports.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/reports` | Protected | `REPORTS_CATALOG` | List available report definitions |
| `POST` | `/api/v1/reports/:reportKey/data` | Protected | `REPORT_DATA` | Fetch report dataset |
| `POST` | `/api/v1/reports/:reportKey/export` | Protected | `REPORT_EXPORT_JOB` | Queue report export job (CSV/XLSX/PDF) |
| `GET` | `/api/v1/reports/jobs/:jobId` | Protected | `REPORT_EXPORT_STATUS` | Poll report export job status |

### Bulk Imports (`bulk.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/bulk/templates/:entity` | Protected | `BULK_TEMPLATE` | Download CSV/XLSX import template |
| `POST` | `/api/v1/bulk/imports` | Protected | `BULK_UPLOAD` | Upload bulk import file |
| `GET` | `/api/v1/bulk/imports/:importId` | Protected | `BULK_GET` | Get import job summary |
| `GET` | `/api/v1/bulk/imports/:importId/rows` | Protected | `BULK_ROWS` | Inspect parsed rows & validation errors |
| `POST` | `/api/v1/bulk/imports/:importId/commit` | Protected | `BULK_COMMIT` | Commit validated import rows |
| `GET` | `/api/v1/bulk/imports/:importId/error-report` | Protected | `BULK_ERROR_REPORT` | Download error report |
| `POST` | `/api/v1/bulk/imports/:importId/cancel` | Protected | `BULK_CANCEL` | Cancel import job |
| `GET` | `/api/v1/bulk/imports` | Protected | `BULK_HISTORY` | List past bulk import jobs |

---

## 15. Portal & AI Insights

### Parent/Student Portal (`portal.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/portal/children` | Protected | `PORTAL_CHILDREN` | List linked children for parent/student |
| `GET` | `/api/v1/portal/children/:studentId/overview` | Protected | `PORTAL_OVERVIEW` | Child overview summary |
| `GET` | `/api/v1/portal/children/:studentId/attendance` | Protected | `PORTAL_ATTENDANCE` | Child attendance calendar/summary |
| `GET` | `/api/v1/portal/children/:studentId/fees` | Protected | `PORTAL_FEES` | Child fee ledger & receipts |
| `GET` | `/api/v1/portal/children/:studentId/results` | Protected | `PORTAL_RESULTS` | Child exam results & report cards |
| `POST` | `/api/v1/portal/children/:studentId/leave` | Protected | `PORTAL_LEAVE_APPLY` | Submit leave request for child |
| `GET` | `/api/v1/portal/children/:studentId/leaves` | Protected | — | List child leave requests |
| `GET` | `/api/v1/portal/children/:studentId/profile` | Protected | — | Get child profile details |

### AI Analytics & Assistant (`ai.controller.ts`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/ai/teacher/insights` | Protected | Get AI teaching & class performance insights |
| `POST` | `/api/v1/ai/teacher/remedial` | Protected | Generate AI remedial plan |
| `POST` | `/api/v1/ai/teacher/worksheet` | Protected | Generate AI practice worksheet |
| `GET` | `/api/v1/portal/children/:studentId/ai-analytics` | Protected | Get child AI learning analytics |
| `POST` | `/api/v1/portal/children/:studentId/study-plan/sync` | Protected | Sync/generate personalized AI study plan |

---

## 16. Settings, Subscription & Platform Administration

### Settings & Audit (`settings.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/settings/school` | Protected | `SCHOOL_PROFILE_GET` | Get school profile (includes `feeDueDay`, short code, etc.) |
| `PUT` | `/api/v1/settings/school` | Protected | `SCHOOL_PROFILE_UPDATE` | Update school profile & global settings |
| `GET` | `/api/v1/settings/preferences` | Protected | `PREFERENCES_GET` | Get user/tenant preferences |
| `PUT` | `/api/v1/settings/preferences` | Protected | `PREFERENCES_UPDATE` | Update user/tenant preferences (e.g., `selectedSessionId`) |
| `POST` | `/api/v1/settings/test-email` | Protected | — | Send test SMTP email |
| `POST` | `/api/v1/files` | Protected | `FILE_UPLOAD` | Upload file asset |
| `GET` | `/api/v1/audit-logs` | Protected | `AUDIT_LOGS` | Query tenant audit logs |

### Subscription (`subscription.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/subscription` | Protected | `SUBSCRIPTION_GET` | Get current school subscription & plan limits |
| `POST` | `/api/v1/subscription/checkout` | Protected | `SUBSCRIPTION_CHECKOUT` | Create subscription checkout session |
| `POST` | `/api/v1/subscription/confirm` | Protected | `SUBSCRIPTION_CONFIRM` | Confirm subscription payment |
| `POST` | `/api/v1/subscription/change-plan` | Protected | `SUBSCRIPTION_CHANGE_PLAN` | Upgrade/downgrade plan |
| `POST` | `/api/v1/subscription/cancel` | Protected | `SUBSCRIPTION_CANCEL` | Cancel subscription |
| `GET` | `/api/v1/subscription/invoices` | Protected | `SUBSCRIPTION_INVOICES` | List SaaS billing invoices |

### Platform Owner (`platform.controller.ts`)

| Method | Path | Auth | Contract Key | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/platform/metrics` | Protected (Platform Owner) | `PLATFORM_METRICS` | Platform-wide SaaS metrics |
| `GET` | `/api/v1/platform/tenants` | Protected (Platform Owner) | `PLATFORM_TENANTS_LIST` | List all registered schools/tenants |
| `PATCH` | `/api/v1/platform/tenants/:tenantId/status` | Protected (Platform Owner) | `PLATFORM_TENANT_STATUS` | Suspend or activate a tenant |
| `POST` | `/api/v1/platform/plans` | Protected (Platform Owner) | `PLATFORM_PLAN_CREATE` | Create SaaS subscription plan |
| `PUT` | `/api/v1/platform/plans/:planId` | Protected (Platform Owner) | `PLATFORM_PLAN_UPDATE` | Update SaaS subscription plan |
