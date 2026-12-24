# NoBrokerHood (NBH) OOH Execution Tracker — End-to-End Workflow Design

**Live Production URL:** `https://nbh-execution-tracker.vercel.app`  
**Hosting & Database:** Vercel (`bom1` Mumbai) + Supabase PostgreSQL (`ap-south-1` Mumbai) + Gemini 2.5 Flash Vision AI

---

## 1. System Architecture & Portals

```mermaid
flowchart TB
    NBH["NBH Super Admin (/admin)"]
    BRAND["Brand Portal (/brand-login -> /brand)"]
    AGENCY["Agency Portal (/agency-login -> /agency)"]
    SUP["Supervisor Portal (/s/[token])"]
    EXEC["Executor Live Camera (/e/[token])"]
    API["Next.js API + Gemini 2.5 Flash (after())"]
    DB["Supabase PostgreSQL (Mumbai ap-south-1)"]

    NBH -->|"Onboards Brand + Credits"| BRAND
    NBH -->|"Onboards Agency + Asset Credits"| AGENCY
    BRAND -->|"Assigns Campaign Units (Existing Agency Reused)"| AGENCY
    AGENCY -->|"NBH-Direct Tasks Only -> View-Only Client Brand"| BRAND
    AGENCY -->|"Creates Field Links"| SUP
    AGENCY -->|"Creates Direct Executor Links"| EXEC
    BRAND -->|"Creates Field Links (if enabled)"| SUP
    SUP -->|"Creates / Manages Executor Links"| EXEC
    EXEC -->|"GPS-Locked Photo + Watermark"| API
    API -->|"Saves Submission + Runs AI Audit"| DB
    DB -->|"Live Proof Feed, GPS Map, AI Score & Reason"| NBH
    DB -->|"Live Proof Feed & Reports"| BRAND
    DB -->|"Live Proof Feed & Alerts"| AGENCY
```

---

## 2. Two Core Commercial Workflows

### Flow A: Brand-Led Execution (`NBH → Brand → Agency`)
1. **NBH Super Admin** creates OOH **Asset Types** (`/admin/assets`) and onboards a **Brand** (`/admin/brands`) with credits and permissions:
   - `accessLevel`: `EDIT` or `VIEW_ONLY`
   - `canAssignAgencies`: Allow Brand to assign units to Agencies
   - `canCreateFieldLinks`: Allow Brand to generate Supervisor/Executor links directly
2. **Brand** (`/brand`) generates unique **Creative Codes** (optional) and assigns campaign units to an **Agency** (reusing existing Agency accounts if the email/phone already exists so one Agency login handles multiple Brands).
3. **Agency** (`/agency`) sees the Brand's campaign under **Your OOH Campaigns**:
   - **Locked Rule:** Because this campaign came from a Brand (`brandId` is set), the Agency **cannot** change, steal, or reassign the Brand. The Agency can only execute (create Supervisor/Executor links and monitor proofs).

### Flow B: Agency-Led Execution (`NBH → Agency → View-Only Client Brands`)
1. **NBH Super Admin** onboards an **Agency** (`/admin/brands`) with **Asset-Wise Credits** (e.g., `50 Auto hood`, `50 Bus`) and sets permissions:
   - `accessLevel`: `EDIT` or `VIEW_ONLY`
   - `canWorkWithBrands`: Allow onboarding View-Only Client Brands
   - `canSubAssignAgencies`: Allow sub-assigning units to partner agencies
   - `canCreateFieldLinks`: Allow creating Supervisor/Executor links
2. **Agency** (`/agency/brands`) onboards **Client Brands** (e.g., `Swiggy`, `Zomato`) and allocates full or partial asset units (e.g., `10 / 100`) from **unassigned NBH-direct tasks only**.
3. **Client Brand** (`/brand-login`) logs in with **`VIEW_ONLY`** access to monitor live proof photos, GPS pins, and AI verification status for their assigned campaigns only.

---

## 3. Role & Permission Matrix

| Role | Portal Route | Can Onboard Brands | Can Assign Agencies | Can Create Field Links | Can Review / Accept / Reject Proofs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NBH Super Admin** | `/admin` | Yes | Yes | Yes | Yes |
| **Brand (`EDIT`)** | `/brand` | No | If `canAssignAgencies` | If `canCreateFieldLinks` | Yes (own campaigns) |
| **Brand (`VIEW_ONLY`)** | `/brand` | No | No | No | View only |
| **Agency (`EDIT`)** | `/agency` | Only on NBH-direct tasks (`canWorkWithBrands`) | Sub-assign (`canSubAssignAgencies`) | If `canCreateFieldLinks` | View & monitor alerts |
| **Supervisor** | `/s/[token]` | No | No | Creates Executor links | View team uploads |
| **Executor** | `/e/[token]` | No | No | No | Upload only (status hidden) |

---

## 4. Field Capture & Background AI Audit Workflow

```mermaid
sequenceDiagram
    participant E as Executor Phone (/e/[token])
    participant API as /api/capture
    participant DB as Supabase Postgres
    participant AI as Gemini 2.5 Flash (after())

    E->>E: GPS Lock Check (watchPosition + 4s heartbeat)
    Note over E: Location OFF -> Camera immediately locked
    E->>E: Capture frame -> Resize <=1024px + Vector GPS Watermark
    E->>E: 150ms shutter flash
    E->>API: POST imageDataUrl + GPS lat/lng/accuracy
    API->>DB: Verify link & _count < targetUnits
    API->>DB: Save Submission (status: FLAGGED, "AI running...")
    API-->>E: 201 OK { id } -> 1.2s floating "Captured (X/Y)" pill
    Note over E: Executor never sees Accepted/Rejected
    API->>AI: Background audit via Next.js after()
    AI-->>API: Code OCR, Asset Match, Screen Fraud, Indoor Check, Plate OCR, Confidence (0-100)
    API->>DB: Atomic claimCreativeCode() + Update status (AUTO_APPROVED / FLAGGED / REJECTED)
```

### AI Decision Tiers (`/api/capture`)
- **`AUTO_APPROVED`:** Real physical installation matching assigned asset type, ad clearly visible, unique code verified & claimed atomically, `confidence >= 80`, GPS accuracy `<= 250m`.
- **`FLAGGED` (Needs Ops Review):** Real ad or partial evidence, but low confidence (`< 80`), blurry/obstructed, unreadable code, indoor warning alone, or low GPS accuracy (`> 250m`).
- **`REJECTED` (Auto-Rejected):**
  - Screen/monitor fraud (`isScreenFraud: true`)
  - Asset mismatch + indoor environment together (e.g., ceiling/office photo for an outdoor Billboard/Auto)
  - Duplicate photo hash (`phash`)
  - Duplicate vehicle number plate OCR
  - Unique Creative Code already `USED`

---

## 5. Database Schema Overview (`prisma/schema.prisma`)

- **Core Entities:** `Brand`, `Agency`, `AssetType`, `Site`, `CreditLedger`
- **Execution & Tracking:** `Campaign`, `AgencyAllocation`, `CreativeCode`, `SupervisorLink`, `ExecutorLink`
- **Verification & Governance:** `Submission`, `AuditLog`
