# EduTrio ERP Architecture & System Design

EduTrio is a production-grade, multi-tenant School ERP SaaS application built with **React 18**, **TypeScript (Strict)**, **Tailwind CSS**, **Zustand**, and **TanStack Query**.

## 1. System Overview & Technology Stack

```mermaid
flowchart TD
    subgraph Client Layer
        UI[React 18 + Tailwind CSS + Lucide Icons]
        Router[React Router v6 Data Router]
        ZustandStore[Zustand Client UI Store]
        QueryClient[TanStack Query Server State Cache]
        ExportEngine[Shared Export Service (ExcelJS / jsPDF / CSV)]
    end

    subgraph Data & Sync Layer
        HTTPClient[Axios Interceptor Layer]
        LocalStorageSync[LocalStorageSync & Local State Cache]
        IndexedDB[Dexie / IndexedDB Mock Storage]
    end

    subgraph Backend / Cloud
        REST_API[EduTrio Multi-Tenant REST API]
        Postgres[(Multi-Tenant PostgreSQL)]
        S3[(Document & Receipt Storage)]
    end

    UI --> Router
    UI --> ZustandStore
    UI --> QueryClient
    UI --> ExportEngine
    QueryClient --> HTTPClient
    HTTPClient --> REST_API
    HTTPClient -. Offline Fallback .-> LocalStorageSync
    HTTPClient -. Mock Engine .-> IndexedDB
    REST_API --> Postgres
    REST_API --> S3
```

## 2. Architectural Boundaries & Data Flow

1. **Client State vs Server State Separation:**
   - **TanStack Query** manages server data (Academic sessions, students, staff, attendance records, fee transactions, exam results).
   - **Zustand** is strictly reserved for ephemeral UI preferences (active sidebar collapsed state, command palette modal toggle, search query filters). Server data is never duplicated in Zustand.
2. **Resilience & Per-Widget Error Boundaries:**
   - Each KPI card, chart, and data grid on the admin dashboard is isolated with an independent error boundary and Retry trigger. A failure in one widget (e.g. fees trend) never crashes adjacent widgets (e.g. students attendance).
3. **Single Source of Truth (`api-contract.json`):**
   - The contract defines all 16 modules, 42 granular permission keys, and REST endpoints.
   - Client models and Zod validation schemas strictly enforce the API envelope structure:
     `{ success: boolean, data: T, meta: { total, page, pageSize, totalPages }, requestId: string }`.
4. **Code-Split Export & Bulk Upload Engine:**
   - Heavy export dependencies (`exceljs`, `jspdf`, `jspdf-autotable`) are dynamically bundled to keep initial bundle chunks lightweight (~18 kB).
   - The shared `exportReport()` function powers 1-click exports across all catalog reports and data grids.
   - Bulk Upload processes files atomically in chunks with client-side schema normalization, phone validation, and duplicate detection.

