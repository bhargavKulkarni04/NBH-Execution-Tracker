# Proof-of-Execution (PoE) & Campaign Tracking Platform — End-to-End Architecture

## 1. Purpose & Core Design Principles

This document defines the complete, end-to-end system architecture, business logic, data model, anti-fraud pipeline, and UI structure for a **web-based physical campaign tracking & proof-of-execution platform** (built for NBH / Brand / Agency / Executor workflows).

### Core Principles
1. **Zero-Trust Proof Capture:** Never trust client-side timestamps, gallery files, or raw uploads. Every photo must come from a live camera stream bound to a server-issued nonce and live GPS coordinates.
2. **Zero-Friction Field Execution:** Executors use a mobile web browser (Chrome/Safari) via a unique link—no app store download or complex onboarding required.
3. **Layered Anti-Fraud (Cheap → Expensive):** Run fast, deterministic checks (nonce, geofence, perceptual hash) *before* invoking AI Vision models.
4. **Full Traceability:** Every uploaded photo is permanently tied to: `Brand → Campaign → Agency → Executor (Name + Phone + Link) → Site/Asset → Verification Score → Reviewer`.
5. **Support Both Fixed & Moving Assets:** Handle both **Fixed Locations** (Societies, Noticeboards, Gates, Standees) and **Moving/Transit Assets** (Autos, Cabs, Delivery Bikes).

---

## 2. System Actors & 5-Tier Role Hierarchy (RBAC)

```
1. Super Admin (NBH Head / Supervisor of Platform)
    ├── Onboards Brands, sets their Plans/Credits & gives access
    ├── Onboards & manages Agencies / Vendors and Society Master List
    └── Full visibility, Audit Logs, Fraud/Ops Verification Queue (Approve / Reject)
         │
         ▼
2. Brand Portal
    ├── Views remaining Plan/Credits
    ├── Creates Campaigns (within Credits) & uploads Reference Creatives
    ├── Assigns an Agency to the Campaign
    └── Views Campaign Progress, Map & Approved Proof Reports (PDF/CSV)
         │
         ▼
3. Agency Portal
    ├── Views assigned Campaigns & remaining targets
    ├── Creates Supervisor Links & Executor Links
    ├── Shares links via SMS or WhatsApp
    └── Tracks progress & handles Rejected/Retake requests
         │
         ▼
4. Supervisor Portal (Link-Based)
    ├── Opens unique Supervisor Link (no complex onboarding)
    ├── Monitors their field team's submissions & progress
    └── Creates & shares Executor Links for their team
         │
         ▼
5. Executor Portal (Link-Based, Mobile Web — Chrome)
    ├── Opens unique Executor Link
    ├── Live camera starts immediately (Zero-Gallery Policy)
    └── Captures photo(s) + GPS location → uploads to NBH
```

### Permissions Matrix

| Capability | 1. Super Admin | 2. Brand | 3. Agency | 4. Supervisor | 5. Executor |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Onboard Brands & Set Plans/Credits | Yes | No | No | No | No |
| Onboard / Manage Agencies | Yes | Assigns to Campaign | No | No | No |
| Create Campaigns & Reference Creatives | Yes (All) | Yes (Own Plan) | No | No | No |
| Create Supervisor Links | Yes | No | Yes | No | No |
| Create Executor Links | Yes | No | Yes | Yes (Own Team) | No |
| Capture Live Photo + GPS | No | No | No | No | Yes |
| View Uploaded Photos | All | Own Campaigns | Assigned Campaigns | Own Team's | Own Uploads |
| Approve / Reject (Fraud Ops) | Yes | View Status | View Rejection Reason | View Team Retakes | Retake Only |
| Export Proof Reports (PDF/CSV) | Yes | Yes (Own) | Optional | No | No |

---

## 3. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client_Layer ["Client Layer (Web / PWA)"]
        SA["Super Admin Portal"]
        AG["Agency Portal"]
        BR["Brand Portal (View-Only)"]
        EX["Executor Mobile Web (Chrome Live Camera + GPS)"]
    end

    subgraph Edge_Gateway ["API & Security Gateway (HTTPS)"]
        AUTH["Auth & RBAC (JWT / OTP / Magic Link)"]
        NONCE["Capture Nonce & Rate Limiter"]
    end

    subgraph Core_Services ["Core Application Services"]
        CAMP["Campaign & Allocation Service"]
        LINK["Executor Link & Quota Manager"]
        INGEST["Media Ingestion & EXIF Stripper"]
        GEO["Geofence & Spatial Validator"]
        DEDUP["pHash / dHash Deduplication Engine"]
        VISION["AI Vision & Spoof Detection Worker"]
        SCORE["Risk Scoring & Routing Engine"]
        REPORT["Report Generator (PDF / CSV)"]
    end

    subgraph Data_Layer ["Data & Storage Layer"]
        DB[("PostgreSQL + PostGIS")]
        REDIS[("Redis (Nonces, Queues, Cache)")]
        OBJ[("Object Storage (S3 / R2)")]
    end

    SA & AG & BR --> AUTH
    EX --> NONCE
    AUTH & NONCE --> CAMP & LINK & INGEST

    INGEST --> OBJ
    INGEST --> GEO --> DEDUP --> VISION --> SCORE
    SCORE --> DB
    CAMP & LINK & REPORT --> DB
    NONCE --> REDIS
```

---

## 4. End-to-End Business Logic & Workflows

### 4.1 Onboarding & Master Data Setup (1. Super Admin)
1. **Onboard Brand & Set Plan/Credits:**
   - Fields: `Brand Name`, `Logo`, `Contact Name`, `Email/Phone`, `Plan Name`, `Total Credits/Units`, `Portal Access (Active/Inactive)`.
2. **Onboard Agency / Vendor:**
   - Fields: `Agency Name`, `POC Name`, `Phone`, `Email`, `Operating Cities/Zones`, `Status`.
3. **Society / Site Master List (For Fixed Campaigns):**
   - Imported via CSV/Excel or added via Map Pin.
   - Fields: `Site ID`, `Society/Location Name`, `Address`, `City/Zone`, `Latitude`, `Longitude`, `Default Geofence Radius (e.g., 150m)`.
   - *Geocoding Fallback:* If lat/lng is missing for an address, batch-geocode via Google Maps / OpenStreetMap API, or allow "First-Capture Lock" (first approved upload sets the site's reference coordinates).

### 4.2 Campaign Creation & Agency Assignment (2. Brand)
1. **Campaign Creation Inputs (Deducted from Brand's Plan Credits):**
   - `Campaign Name` (e.g., *Royaloak — Oct Auto Drive*)
   - `Activity / Asset Type` (`Auto Branding`, `Standee`, `Noticeboard`, `Gate Banner`, `Lift Poster`, `Custom`)
   - `Tracking Mode`:
     - **Mode A — Fixed Site Mode:** Tied to specific societies/locations with geofence validation.
     - **Mode B — Moving/Transit Asset Mode:** City/Zone-level geofence + unique asset identifier (e.g., **Auto Registration / Number Plate** or QR sticker) to prevent clicking the same vehicle repeatedly.
   - `Total Target / Credits` (e.g., `1,000 units`, validated against Brand's remaining plan credits)
   - `Start Date` & `End Date`
   - `Reference Creative Image(s)` (Used both as visual guide for Executors and as comparison baseline for AI Vision)
   - `Capture Rules`:
     - Number of photos per unit (`1` full shot, or `2`: close-up of creative + wide environmental shot)
     - Max allowed GPS distance (e.g., `150m` for outdoor, `300m` for indoor/basement)
     - Auto-approve threshold (e.g., Score >= `85` auto-approves; `50–84` goes to Ops Queue; `< 50` auto-rejects)
2. **Assign Agency:**
   - Brand assigns an Agency (or splits slices across Agencies, e.g., `Agency A → 500 Auto`, `Agency B → 500 Auto`).
   - System enforces: `Sum(Agency Allocations) <= Campaign Total Target`.

### 4.3 Link Generation & Team Supervision (3. Agency → 4. Supervisor)
1. **Agency Portal:**
   - Agency logs in → selects an assigned Campaign → creates **Supervisor Links** (and/or **Executor Links**) by entering `Name`, `Phone`, and optional `Sub-target`.
   - Agency gets a 1-click **"Share via WhatsApp / SMS"** button.
2. **Supervisor Portal (`/s/[token]`):**
   - Supervisor opens their link in a browser (no password setup needed; optional Phone OTP).
   - Watches live submission progress for their assigned team and sees any rejected photos needing retakes.
   - Can directly create and share **Executor Links** (`Name + Phone + optional sub-target`) for their on-ground team.
3. **Link Controls:**
   - Both Agency and Super Admin can **Revoke/Pause** any Supervisor or Executor link immediately.
   - **Quota Cap:** Automatically stops accepting uploads once the allocated target is reached (with optional soft-buffer for rejected retakes).

### 4.4 Executor Live Capture Flow (Mobile Web — Chrome)
1. **Link Open & Gate:**
   - Executor opens link in mobile Chrome.
   - *(Optional Security)* Quick **Phone OTP** or **4-digit PIN** bound to the Executor's registered phone number so forwarded links can't be abused by strangers.
   - Browser checks HTTPS and requests **Camera** (`video: { facingMode: "environment" }`) and **Geolocation** (`enableHighAccuracy: true`).
   - If permissions are denied, display clear instructions to enable them; **do not** fall back to `<input type="file">`.
2. **Task & Reference View:**
   - Shows Campaign Name, Reference Creative thumbnail, remaining target (`12 / 50 done`), and any **Rejected** items needing retake.
   - In Fixed Mode: Executor selects the Society from their assigned list (sorted by nearest GPS distance).
   - In Moving Mode: Executor taps **"Capture New Unit"** (and optionally enters/scans the Auto Number Plate).
3. **Server Nonce Issuance (Anti-Replay):**
   - The moment the Executor taps "Open Camera", the client requests a **Capture Nonce** from the server (`POST /api/capture/nonce`).
   - Server stores `nonce` in Redis with `TTL = 120 seconds`, bound to `executor_link_id` and `campaign_id`.
4. **Live Frame Snapshot (Zero-Gallery Policy):**
   - Video stream renders inside an HTML5 `<video>` element.
   - When Executor taps **Capture**, the app draws the current video frame onto an offscreen `<canvas>`, exports it as JPEG/WebP, and immediately attaches:
     - `nonce`
     - `gps_lat`, `gps_lng`, `gps_accuracy_meters`
     - `client_capture_timestamp`
     - `device_info` (User-Agent, screen dimensions)
5. **Upload & Offline/Poor-Network Handling:**
   - Image uploads via pre-signed URL or multipart API along with the `nonce`.
   - If the network drops (common in basements/lifts), keep the captured blob + GPS in **IndexedDB** with its capture metadata and auto-retry with exponential backoff (allowing a grace window on the nonce if captured while online/pre-fetched).

---

## 5. Automated Verification & Anti-Fraud Pipeline (Backend)

Every submission passes through a 6-stage pipeline. If a hard check fails early, it can short-circuit to save AI costs.

### Stage 1: Nonce & Replay Validation
- Verify `nonce` exists in Redis, matches `executor_link_id`, and has not been used before.
- Mark `nonce` as consumed immediately (prevents double-submit or replay attacks).
- Record **Server Timestamp** as the source of truth.

### Stage 2: Quota & Link Validation
- Confirm `ExecutorLink` is `ACTIVE`, `Campaign` is within `start_date..end_date`, and `Agency` has not exceeded `allocated_units` (excluding rejected submissions).

### Stage 3: Spatial / Geofence Validation
- **Fixed Site Mode:**
  - Compute Haversine distance between `(gps_lat, gps_lng)` and `(site.lat, site.lng)`.
  - Check `gps_accuracy_meters` (if accuracy > 500m, flag as low-confidence GPS rather than hard-rejecting).
  - Pass if `distance <= campaign.geofence_radius`.
- **Moving Asset Mode:**
  - Check if `(gps_lat, gps_lng)` falls inside the allowed City/Zone polygon/bounding box.
  - **Velocity / Teleportation Check:** If the same Executor submits two photos 30 seconds apart from locations 15 km apart, flag as **Impossible Travel / GPS Spoof**.

### Stage 4: Image Integrity & Deduplication
- **Perceptual Hashing (pHash / dHash):**
  - Compute a 64-bit perceptual hash of the uploaded image.
  - Query database for any existing image in the same campaign (or across all campaigns in the last 90 days) with `Hamming Distance <= 5`.
  - Catches: identical re-uploads, slight crops, brightness tweaks, or WhatsApp-compressed copies.
- **Dimension & Aspect Sanity:** Ensure resolution matches a real camera frame (not a tiny thumbnail or weird screenshot aspect ratio).

### Stage 5: AI Vision & Spoof Verification
Send **Reference Creative** + **Captured Proof Photo** to a Vision-Language Model (VLM) / Classifier requesting structured JSON output:
1. `creative_match_score` (0–100): Does the photo contain the brand/creative shown in the reference image?
2. `asset_type_match` (boolean): Does it match the expected medium (e.g., Auto rear/side branding, Standee, Noticeboard)?
3. `is_screen_or_print_spoof` (boolean): Detects moiré patterns, monitor bezels, phone edges, or glare indicating a photo of a screen/printout.
4. `is_installed_in_real_environment` (boolean): Distinguishes an installed ad in the real world from unmounted posters stacked in a room/car trunk.
5. `extracted_text_or_plate` (string, optional): Extracts vehicle number plate (for Auto campaigns) or society board text.
   - If Moving Asset Mode: check if `extracted_text_or_plate` was already submitted in this campaign → flag duplicate vehicle!

### Stage 6: Risk Scoring & Routing
Combine all signals into a `0–100` confidence score:
- **Auto-Approve (e.g., Score >= 85):** Valid nonce + within geofence + no pHash match + AI creative match high + no spoof detected.
- **Ops Review Queue (e.g., Score 50–84):** Poor GPS accuracy (indoor), slightly blurry/low-light image, or borderline AI score.
- **Auto-Reject (e.g., Score < 50):** Duplicate pHash match, screen-of-a-screen spoof detected, wrong creative/random object, or impossible GPS travel.

---

## 6. All Possible Design Variants & Trade-offs

| Decision Area | Option A (Simpler / MVP) | Option B (Stricter / Scale) | Recommendation |
| :--- | :--- | :--- | :--- |
| **Executor Auth** | Unguessable Magic Link only | Magic Link + Phone OTP (1-time per device) | **Start with Magic Link + optional OTP toggle** per campaign |
| **Camera Capture** | `<input type="file" capture="environment">` | `getUserMedia()` live `<video>` + `<canvas>` | **Always use `getUserMedia()`** — `<input>` can still be bypassed on some Android OEMs |
| **Moving Asset Uniqueness** | Visual pHash only | pHash + AI Number Plate OCR + QR sticker | **pHash + AI Plate OCR** for Auto campaigns |
| **Image Storage** | Local server disk | Cloud Object Storage (S3 / Cloudflare R2) | **S3 / R2** with pre-signed URLs & CDN |
| **AI Verification** | Synchronous (user waits 3–5s) | Async background queue (Redis + Worker) | **Async Worker** — instant upload confirmation for Executor, results appear in 2–5s |
| **Geofence Tolerance** | Strict 100m hard reject | Soft flag >150m, hard reject >1km | **Soft flag >150m** so indoor/basement GPS drift doesn't block genuine workers |

---

## 7. Logical Data Model (Core Entities)

```
Brand (id, name, logo_url, contact_email, status)
  │
  └──< Campaign (id, brand_id, name, asset_type, tracking_mode [FIXED|MOVING],
                 total_target, start_date, end_date, reference_image_url,
                 geofence_radius_m, photos_per_unit, auto_approve_threshold, status)
         │
         ├──< CampaignSite (id, campaign_id, site_id) ──> Site (id, name, address, city, lat, lng)
         │
         └──< AgencyAllocation (id, campaign_id, agency_id, allocated_units, status)
                │                                  │
                │                                  └──> Agency (id, name, poc_name, phone, city)
                │
                └──< ExecutorLink (id, allocation_id, executor_name, executor_phone,
                                   token, target_units, is_active, expires_at)
                       │
                       └──< Submission (id, executor_link_id, campaign_id, site_id [nullable],
                                        asset_identifier [e.g. plate], image_url, phash,
                                        gps_lat, gps_lng, gps_accuracy, distance_m,
                                        server_captured_at, ai_result_json, risk_score,
                                        status [PENDING_AI|AUTO_APPROVED|FLAGGED|APPROVED|REJECTED],
                                        rejection_reason, reviewed_by, reviewed_at)
```

- **AuditLog:** Immutable log of every status change, link revocation, allocation edit, and manual Ops override (`actor_id`, `action`, `entity_type`, `entity_id`, `timestamp`, `metadata`).

---

## 8. Screen-by-Screen UI Structure

### A. Super Admin Portal (NBH — `/admin`)
1. **Overview Dashboard:** KPI cards (`Active Campaigns`, `Total Units`, `Pending Review`, `Flagged`), live all-campaign progress table.
2. **Brands & Plans:** Onboard Brands, set Plan/Credits, toggle Portal Access.
3. **Agencies & Sites:** Manage Agencies (with rejection/fraud rates) and import Society CSVs with lat/lng.
4. **Ops Verification Queue:** Side-by-side view (*Reference Creative* vs. *Captured Photo* + GPS distance + AI flags) with **Approve (`A`) / Reject (`R`)** hotkeys.

### B. Brand Portal (`/brand`)
1. **Dashboard:** Remaining Plan Credits + live Campaign progress.
2. **Create Campaign & Assign Agency:** Campaign Wizard + Agency assignment.
3. **Campaign Detail & Export:** Completion %, interactive map of verified executions, approved photo gallery, and **PDF / CSV** export.

### C. Agency Portal (`/agency`)
1. **Assigned Campaigns:** Progress bars (`Submitted / Approved / Rejected / Remaining`).
2. **Links & Teams:** Create Supervisor Links and Executor Links (Name + Phone + sub-target), share via **SMS / WhatsApp**, and revoke links.
3. **Retake / Rejected List:** Filterable list of rejected submissions so Agency can follow up.

### D. Supervisor Portal (Link-Based — `/s/[token]`)
1. **Team Progress View:** Live counts and submissions from their team's Executors.
2. **Quick Executor Link Generator:** Add Executor (Name + Phone) and share link via SMS/WhatsApp.

### E. Executor Mobile Web Portal (Link-Based — `/e/[token]`)
1. **Task Screen:** Campaign header + Reference Creative preview + Progress counter + Society list (if Fixed) or "New Capture" button (if Moving).
2. **Live Camera Screen:** Fullscreen rear camera (`getUserMedia`), small reference creative overlay, live GPS lock indicator, single large Capture button.
3. **Status / History Screen:** Shows submitted photos and whether any need a retake.

---

## 9. Edge Cases & Failure Handling

1. **Camera Permission Denied / Unsupported Browser:** Show a clear visual guide to enable Chrome Camera & Location permissions (never offer a gallery fallback).
2. **In-App Browsers (WhatsApp / Instagram WebView):** WhatsApp's built-in browser sometimes restricts `getUserMedia` or GPS. Detect `WhatsApp` User-Agent and prompt *"Tap ⋮ → Open in Chrome"* for reliable camera/GPS access.
3. **Indoor / Basement GPS Drift:** If `gps_accuracy > 200m`, let the user submit but route to **Ops Review** with a `"Low GPS Accuracy"` tag rather than blocking them on-site.
4. **Network Drop Mid-Upload:** Save captured image + GPS + timestamp locally in browser `IndexedDB` and retry automatically when connection returns.
5. **Executor Link Shared with Others:** Optional Phone OTP / device fingerprint binding locks a link to one phone; Agency can revoke and reissue in 1 click.
6. **Same Auto Clicked Twice by Different Executors:** Cross-executor `pHash` + AI `Number Plate OCR` catches duplicates across the entire campaign, regardless of which Agency or Executor uploaded it.

---

## 10. Updated OOH & Unique-Coded Creative Workflow (Aligned Scope)

### 10.1 Pure OOH Focus (No Societies)
- The platform is focused 100% on **Out-of-Home (OOH) Brands** across 3 core asset categories:
  - **Transit Media:** Auto hood, Cab headrest, Bus, Train
  - **Outdoor:** Billboard / Hoarding, No parking board, Pole kiosk
  - **Retail & POSM:** Shop board, Counter display
- **Super Admin (`/admin`):** Manages the OOH Asset Types catalog, onboards Brands (with Login ID + Password + 1-click WhatsApp Share), grants initial OOH campaigns/units in one step, and has **full view-only visibility** across all tiers (no manual Approve/Reject needed).

### 10.2 Unique-Coded Creative Generator (Brand → Printer → Executor)
1. **Brand Uploads 1 Artwork:** Brand logs into `/brand` and uploads **1 visual creative** (poster/banner design) for their granted units (e.g., `60 Autos`).
2. **System Stamps Unique Codes:** The system generates `N` uniquely coded copies (`ZIP-001` to `ZIP-060`) with configurable code placement, size, and box style, and exports a **ZIP** for printing.
3. **Field Installation & Live Capture:**
   - Agency shares **1 link** per Executor (`/e/[token]`).
   - Executor installs the printed poster at the auto stand/site, opens their link in Chrome (live camera only, no gallery), and clicks **1 clear photo** showing the ad + unique code.
4. **Automatic Code Matching & Anti-Fraud:**
   - The server captures **Photo + GPS + Timestamp**, reads the unique code (`ZIP-001`) from the image, checks `pHash` & GPS, and **marks that exact code as Completed** so it can never be reused.
