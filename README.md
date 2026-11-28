# EduTrio — Production Multi-Tenant School ERP SaaS

EduTrio is a full-featured, multi-tenant School ERP SaaS portal designed for modern school administrators, teachers, parents, and students. Built with React 18, TypeScript (Strict), Tailwind CSS, TanStack Query, and Zustand.

---

## 1. Quick Start

### Prerequisites
- Node.js 18+ (Node 20+ recommended)
- npm or pnpm

### Installation & Run

```bash
# 1. Install dependencies
npm install

# 2. Run development server
npm run dev

# 3. Run automated test suites
npm test

# 4. Compile production build
npm run build
```

---

## 2. Default Demo Credentials

| Role | Username / Email | Password |
|---|---|---|
| **Super Admin** | `admin@edutrio.edu` | `Admin@123` |
| **Principal** | `principal@edutrio.edu` | `Admin@123` |
| **Teacher** | `sarah.connor@edutrio.edu` | `Teacher@123` |
| **Parent Portal** | `parent@gmail.com` | `Parent@123` |

---

## 3. High-Level Architecture

```mermaid
flowchart TD
    Client[React 18 + Tailwind CSS + Lucide Icons]
    Router[React Router v6 Data Router]
    State[Zustand UI Store + TanStack Server Query Cache]
    Exports[Shared Export Service - ExcelJS / jsPDF / CSV]
    Bulk[Atomic Bulk Upload Engine]
    APIClient[Axios Interceptors + Fallback Cache]
    Storage[(LocalStorageSync & IndexedDB Offline Mock)]

    Client --> Router
    Client --> State
    Client --> Exports
    Client --> Bulk
    State --> APIClient
    APIClient --> Storage
```

---

## 4. Key Modules & Features

- **Auth & SaaS Onboarding:** Login, password reset, school onboarding checklist with progress ring, subscription tiers.
- **Admin Dashboard:** Exact replica of design system screenshot: greeting, time-of-day awareness, 4 KPI cards with per-widget error boundaries, mini calendar, fee collection trend, quick actions, pending approvals.
- **Academic Setup:** Classes, sections, subjects mapping matrix, grade scales, multi-session student promotion rollover wizard.
- **Student 360:** Directory, admission wizard, 7-tab deep profile view, ID cards, transfer certificate generation.
- **Staff & Faculty:** Directory, onboarding wizard, leave approval workflow, subject allocation.
- **Attendance & Timetable:** Daily attendance console with "Mark All Present" smart defaults, master weekly schedule grid with Class View vs Teacher View, 1-click timetable export.
- **Fee Management:** Fast Collect flow (< 30s SLA), printable branded fee receipt modal, overdue defaulters register with 1-tap reminders.
- **Exams & Results:** Examination definitions, subject papers, marks matrix, publish/unpublish workflow, printable PDF report cards.
- **Communication Hub:** Multi-channel broadcast circulars (In-app, SMS, WhatsApp), teacher-parent messaging threads, in-app notification center.
- **Reports Center (`/admin/reports`):** 10 catalog categories, filter panels, server-like live preview tables with totals row, 1-click export to Excel (.xlsx), PDF, and CSV.
- **Bulk Upload Engine (`/admin/bulk-upload`):** 4-step wizard with template downloads, file drag-and-drop, row verification with inline cell editing, downloadable error reports, and atomic commits.
- **Parent & Student Portal (`/portal`, `/portal/student`):** Child switcher, attendance percentage, fee dues with 1-click mock online payment, published report cards, timetable, teacher chat, and leave application.
- **Settings & Security:** Institutional profile & branding, academic preference rules, subscription management, immutable audit log with diff viewer, master school data export.

---

## 5. Roadmap & Out of Scope for MVP (Section 15)

The following items are intentionally out of scope for the core MVP and scheduled for future v2 releases:
- Native mobile app wrappers (iOS App Store & Google Play binaries)
- Hardware Biometric / RFID turnstile hardware integrations
- Library book barcode scanner & physical inventory tracking
- Transport GPS bus fleet tracking
- Hostel & room allocation management
- Complex multi-bracket payroll tax deductions (basic salary register supported)
- Consolidated multi-branch franchise enterprise reporting

