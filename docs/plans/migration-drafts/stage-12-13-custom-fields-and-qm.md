# Draft migration: Stage 12 custom fields + Stage 13 QM (NOT APPLIED)

Status (2026-12-14): written to `prisma/schema.prisma` and `prisma/migrations/20261214180000_add_custom_fields_and_ems_qm/migration.sql`. The SQL there is identical to the SQL below. **Not applied to any database yet.**

What it does: adds 8 new tables, every row tagged with the department (tenantId). It does not change or drop any existing table, and it does not touch NerisDraft or the NERIS export.

- Stage 12: CustomFieldDefinition (the field), CustomFieldPlacement (which screen, label there, required rule), CustomFieldValue (one shared answer per call so NERIS and EMS show the same value).
- Stage 13: EmsQmReviewType, EmsQmReview, EmsQmFeedback, EmsQmNote, EmsQmMessage.
- The new permission "EMS Quality Management" (ems.qm) is a code key like ems.write, so it needs no table.
- Quick buttons, hidden and required rules for existing fields (12.1/12.2) and QM pick lists (feedback categories, ratings) live in EmsAgencySettings.detailsJson: no table.

Apply order: Neon backup, then staging first, then check, then production later. The Render build does **not** run migrations; the operator runs `node --env-file=.env.server ./node_modules/.bin/prisma migrate deploy` from the repo after confirming `.env.server` points at the staging database. No code reads these tables until 13.3, so merging the migration file to staging before it is applied is safe; 13.3+ code must not reach staging until it is applied.

## Tenant relations added

```prisma
  customFieldDefinitions        CustomFieldDefinition[]
  customFieldPlacements         CustomFieldPlacement[]
  customFieldValues             CustomFieldValue[]
  emsQmReviewTypes              EmsQmReviewType[]
  emsQmReviews                  EmsQmReview[]
  emsQmFeedback                 EmsQmFeedback[]
  emsQmNotes                    EmsQmNote[]
  emsQmMessages                 EmsQmMessage[]
```

## New models

```prisma

/// A department's own field (Stage 12). Shown on one or more screens through CustomFieldPlacement.
/// Never exported to NEMSIS or NERIS unless linkedElement names a real element.
model CustomFieldDefinition {
  id            String    @id @default(cuid())
  tenantId      String
  /// Stable key, for example "district". EMS charts store the value as payload["custom.cf.<fieldKey>"].
  fieldKey      String
  label         String
  /// text, number, select, multi, yesno, date or time
  kind          String    @default("text")
  /// [{ value, label }] for select and multi
  optionsJson   Json      @default("[]")
  /// Optional real element this field feeds, for example "eScene.23". Empty means chart only.
  linkedElement String    @default("")
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  createdBy     String    @default("")
  updatedBy     String    @default("")
  deletedAt     DateTime?

  tenant     Tenant                   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  placements CustomFieldPlacement[]
  values     CustomFieldValue[]

  @@unique([tenantId, fieldKey])
  @@index([tenantId])
}

/// Where a custom field shows: which module and screen, its label there, and its required rule.
model CustomFieldPlacement {
  id               String   @id @default(cuid())
  tenantId         String
  definitionId     String
  /// ems or neris
  module           String
  /// Section and group on that screen, for example "incident" / "times".
  sectionId        String
  groupId          String   @default("")
  /// Label on this screen; empty uses the definition's label.
  label            String   @default("")
  required         Boolean  @default(false)
  /// { key, values: [] } — required only when another field has one of these answers.
  requiredWhenJson Json     @default("{}")
  sortOrder        Int      @default(0)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
  updatedBy        String   @default("")

  tenant     Tenant                @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  definition CustomFieldDefinition @relation(fields: [definitionId], references: [id], onDelete: Cascade)

  @@unique([tenantId, definitionId, module, sectionId])
  @@index([tenantId, module, sectionId])
}

/// One shared custom-field answer per call, so NERIS and EMS screens show the same value (12.3).
/// Kept outside NerisDraft so the NERIS export is unchanged.
model CustomFieldValue {
  id           String   @id @default(cuid())
  tenantId     String
  definitionId String
  /// Incident.id. Not a foreign key: incidents are soft-deleted.
  incidentId   String
  value        Json     @default("\"\"")
  updatedAt    DateTime @updatedAt
  updatedBy    String   @default("")

  tenant     Tenant                @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  definition CustomFieldDefinition @relation(fields: [definitionId], references: [id], onDelete: Cascade)

  @@unique([tenantId, definitionId, incidentId])
  @@index([tenantId, incidentId])
}

/// A kind of QM review (Documentation, Clinical, Billing...), set up by the department's admin (13.3).
model EmsQmReviewType {
  id               String    @id @default(cuid())
  tenantId         String
  name             String
  /// [{ name, needsFeedback }] in display order. needsFeedback marks Info Needed.
  statusesJson     Json      @default("[]")
  autoCreateOnLock Boolean   @default(false)
  /// Group.id values whose members review this type. Empty means anyone with EMS Quality Management.
  reviewerGroupIds Json      @default("[]")
  sortOrder        Int       @default(0)
  enabled          Boolean   @default(true)
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
  updatedBy        String    @default("")
  deletedAt        DateTime?

  tenant  Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  reviews EmsQmReview[]

  @@index([tenantId])
}

/// One review of one locked chart. At most one per chart per review type.
model EmsQmReview {
  id             String    @id @default(cuid())
  tenantId       String
  /// EmsReport.id. Not a foreign key: reports are soft-deleted.
  reportId       String
  reportNumber   String    @default("")
  reviewTypeId   String
  /// Numbered per department, shown as "Review #12".
  reviewNumber   Int
  status         String    @default("")
  reviewerUserId String?
  reviewerName   String    @default("")
  rating         String    @default("")
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  createdBy      String    @default("")
  updatedBy      String    @default("")
  closedAt       DateTime?

  tenant     Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  reviewType EmsQmReviewType @relation(fields: [reviewTypeId], references: [id], onDelete: Restrict)
  feedback   EmsQmFeedback[]
  notes      EmsQmNote[]

  @@unique([tenantId, reportId, reviewTypeId])
  @@unique([tenantId, reviewNumber])
  @@index([tenantId, status])
  @@index([tenantId, reviewerUserId])
}

/// Feedback for the crew on a review (category plus text). Add-only.
model EmsQmFeedback {
  id            String    @id @default(cuid())
  tenantId      String
  reviewId      String
  category      String
  text          String
  sentToCrewAt  DateTime?
  createdBy     String    @default("")
  createdAt     DateTime  @default(now())

  tenant Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  review EmsQmReview @relation(fields: [reviewId], references: [id], onDelete: Cascade)

  @@index([tenantId, reviewId])
}

/// A reviewer-only note on a review. The crew never sees notes.
model EmsQmNote {
  id        String   @id @default(cuid())
  tenantId  String
  reviewId  String
  text      String
  createdBy String   @default("")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  tenant Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  review EmsQmReview @relation(fields: [reviewId], references: [id], onDelete: Cascade)

  @@index([tenantId, reviewId])
}

/// The message thread between reviewers and the crew about one chart. Add-only.
model EmsQmMessage {
  id            String   @id @default(cuid())
  tenantId      String
  /// EmsReport.id. Not a foreign key: reports are soft-deleted.
  reportId      String
  authorUserId  String?
  authorName    String
  text          String
  createdAt     DateTime @default(now())

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tenantId, reportId, createdAt])
}
```

## SQL (generated by prisma migrate diff)

```sql
-- CreateTable
CREATE TABLE "CustomFieldDefinition" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'text',
    "optionsJson" JSONB NOT NULL DEFAULT '[]',
    "linkedElement" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CustomFieldDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomFieldPlacement" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL DEFAULT '',
    "label" TEXT NOT NULL DEFAULT '',
    "required" BOOLEAN NOT NULL DEFAULT false,
    "requiredWhenJson" JSONB NOT NULL DEFAULT '{}',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "CustomFieldPlacement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomFieldValue" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "value" JSONB NOT NULL DEFAULT '""',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "CustomFieldValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmReviewType" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "statusesJson" JSONB NOT NULL DEFAULT '[]',
    "autoCreateOnLock" BOOLEAN NOT NULL DEFAULT false,
    "reviewerGroupIds" JSONB NOT NULL DEFAULT '[]',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EmsQmReviewType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmReview" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "reportNumber" TEXT NOT NULL DEFAULT '',
    "reviewTypeId" TEXT NOT NULL,
    "reviewNumber" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT '',
    "reviewerUserId" TEXT,
    "reviewerName" TEXT NOT NULL DEFAULT '',
    "rating" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "EmsQmReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmFeedback" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "sentToCrewAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmsQmFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmNote" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsQmNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmMessage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "authorUserId" TEXT,
    "authorName" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmsQmMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomFieldDefinition_tenantId_idx" ON "CustomFieldDefinition"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomFieldDefinition_tenantId_fieldKey_key" ON "CustomFieldDefinition"("tenantId", "fieldKey");

-- CreateIndex
CREATE INDEX "CustomFieldPlacement_tenantId_module_sectionId_idx" ON "CustomFieldPlacement"("tenantId", "module", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomFieldPlacement_tenantId_definitionId_module_sectionId_key" ON "CustomFieldPlacement"("tenantId", "definitionId", "module", "sectionId");

-- CreateIndex
CREATE INDEX "CustomFieldValue_tenantId_incidentId_idx" ON "CustomFieldValue"("tenantId", "incidentId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomFieldValue_tenantId_definitionId_incidentId_key" ON "CustomFieldValue"("tenantId", "definitionId", "incidentId");

-- CreateIndex
CREATE INDEX "EmsQmReviewType_tenantId_idx" ON "EmsQmReviewType"("tenantId");

-- CreateIndex
CREATE INDEX "EmsQmReview_tenantId_status_idx" ON "EmsQmReview"("tenantId", "status");

-- CreateIndex
CREATE INDEX "EmsQmReview_tenantId_reviewerUserId_idx" ON "EmsQmReview"("tenantId", "reviewerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "EmsQmReview_tenantId_reportId_reviewTypeId_key" ON "EmsQmReview"("tenantId", "reportId", "reviewTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "EmsQmReview_tenantId_reviewNumber_key" ON "EmsQmReview"("tenantId", "reviewNumber");

-- CreateIndex
CREATE INDEX "EmsQmFeedback_tenantId_reviewId_idx" ON "EmsQmFeedback"("tenantId", "reviewId");

-- CreateIndex
CREATE INDEX "EmsQmNote_tenantId_reviewId_idx" ON "EmsQmNote"("tenantId", "reviewId");

-- CreateIndex
CREATE INDEX "EmsQmMessage_tenantId_reportId_createdAt_idx" ON "EmsQmMessage"("tenantId", "reportId", "createdAt");

-- AddForeignKey
ALTER TABLE "CustomFieldDefinition" ADD CONSTRAINT "CustomFieldDefinition_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldPlacement" ADD CONSTRAINT "CustomFieldPlacement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldPlacement" ADD CONSTRAINT "CustomFieldPlacement_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "CustomFieldDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldValue" ADD CONSTRAINT "CustomFieldValue_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldValue" ADD CONSTRAINT "CustomFieldValue_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "CustomFieldDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmReviewType" ADD CONSTRAINT "EmsQmReviewType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmReview" ADD CONSTRAINT "EmsQmReview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmReview" ADD CONSTRAINT "EmsQmReview_reviewTypeId_fkey" FOREIGN KEY ("reviewTypeId") REFERENCES "EmsQmReviewType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmFeedback" ADD CONSTRAINT "EmsQmFeedback_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmFeedback" ADD CONSTRAINT "EmsQmFeedback_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "EmsQmReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmNote" ADD CONSTRAINT "EmsQmNote_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmNote" ADD CONSTRAINT "EmsQmNote_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "EmsQmReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmMessage" ADD CONSTRAINT "EmsQmMessage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

```
