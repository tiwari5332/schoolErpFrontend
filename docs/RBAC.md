# EduTrio Role-Based Access Control (RBAC) Specification

EduTrio implements granular permission-based access control derived directly from `api-contract.json`. Components and routes are guarded by permission keys rather than hardcoded role names.

## 1. System Roles Matrix

| Role | Scope | Key Capabilities | Lockout Protection |
|---|---|---|---|
| **Platform Owner** | SaaS Global | Manage school tenants, billing tiers, platform health | Cannot be deleted |
| **Super Admin** | School Tenant | Full unrestricted control of all modules, finances, rollovers | `roles.manage` & user cannot be removed |
| **Principal / Director** | Academic & Faculty | Approvals, schedules, examinations, circulars, staff leave | Cannot alter tenant billing |
| **Accountant / Cashier** | Financial Operations | Fee collection, receipts, dues registers, concessions | Restricted from editing exams & grades |
| **Teacher / Faculty** | Classroom & Grades | Take daily attendance, enter marks, chat with linked parents | Scoped strictly to assigned classes/subjects |
| **Receptionist / Front Desk** | Admissions & Inquiries | Enter demographic inquiries, student view, broadcast notices | Read-only fee structures |
| **Parent / Guardian** | Family Portal | View children's attendance, pay fees, view published results | Scoped strictly to linked children |
| **Student** | Student Portal | View personal schedule, assignments, report cards, notices | Scoped strictly to authenticated student |

## 2. Granular Permission Keys

Derived from `api-contract.json`:

- **Dashboard:** `dashboard.view`
- **Students:** `students.view`, `students.create`, `students.update`, `students.delete`, `students.import`, `students.promote`
- **Faculty & Staff:** `staff.view`, `staff.create`, `staff.update`, `staff.delete`, `staff.leave.manage`
- **Attendance:** `attendance.view`, `attendance.mark`, `attendance.reports`
- **Schedule & Timetable:** `timetable.view`, `timetable.manage`
- **Exams & Results:** `exams.view`, `exams.manage`, `marks.entry`, `marks.publish`
- **Fee Management:** `fees.view`, `fees.structure.manage`, `fees.collect`, `fees.concessions.manage`, `fees.reports`
- **Communication Hub:** `notices.view`, `notices.create`, `messages.read`, `messages.send`
- **Security & Administrators:** `users.manage`, `roles.manage`, `audit.view`, `data.export`

## 3. UI Enforcement (`<PermissionGate />`)

Routes and buttons check the authenticated user's permission set:
```tsx
<PermissionGate permission="fees.collect">
  <Button onClick={openFastCollectModal}>Collect Fee</Button>
</PermissionGate>
```
If a user lacks permission, the element is omitted or gracefully disabled with a helpful tooltip.

