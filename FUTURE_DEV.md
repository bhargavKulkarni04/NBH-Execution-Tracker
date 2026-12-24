# Future Development Roadmap — NoBrokerHood OOH Execution Tracker

Items discussed for future iterations once the current production flow scales or expands:

---

## 1. Sub-Agency Brand Onboarding & Parent Hierarchy Visibility
- **Current behavior:** Sub-Agencies created via `/agency/sub-assign` are execute-only (`canCreateFieldLinks: true`, `canWorkWithBrands: false`, `canSubAssignAgencies: false`), so they work on the Parent Agency’s campaign and all proofs appear automatically for the Parent Agency and NBH Admin.
- **Future upgrade:**
  - Add a `parentAgencyId` reference on `AgencyAllocation` (and/or `Agency`) in `prisma/schema.prisma`.
  - When NBH Admin enables `canWorkWithBrands` for a Sub-Agency and the Sub-Agency splits units into its own `VIEW_ONLY` Client Brand campaigns, the **Parent Agency** will also see all rolled-up metrics, proof photos, and status alerts from those Sub-Agency Client Brands.

---

## 2. Pencil Edit for Agency → Client Brands & Sub-Assign
- **Current behavior:** NBH Admin (`/admin/brands`) and Brand (`/brand/agencies`) both have full Pencil Edit (credentials + campaign/unit adjustments).
- **Future upgrade:**
  - **`/agency/brands`:** Add Pencil Edit to update Client Brand details, Email/Password, and add/deduct assigned asset units.
  - **`/agency/sub-assign`:** Add Pencil Edit to update Sub-Agency details and add/deduct/reclaim forwarded units.

---

## 3. Object Storage for Proof Photos (Supabase Storage / S3)
- **Current behavior:** Captured photos are resized (`<= 1024px`, `0.72` JPEG) and stored as base64 data URLs in PostgreSQL (`Submission.imageUrl`).
- **Future upgrade:** Once daily capture volume grows into thousands of photos, upload JPEG files to **Supabase Storage** (or AWS S3) and store only the signed/CDN URL in `Submission.imageUrl` to keep PostgreSQL fast and lightweight.

---

## 4. Super Admin Login Audit Trail
- **Current behavior:** `AuditLog` records onboarding, credit changes, campaign creation, and proof reviews.
- **Future upgrade:** Log NBH Super Admin sign-ins (`ADMIN_LOGIN`) in `AuditLog` with timestamp for compliance tracking.
