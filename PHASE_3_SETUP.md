# PHASE 3 — Receipt Intake, File Upload Pipeline, and Verification Queue

**Status**: Implementation Complete  
**Date**: 2024  
**Architecture**: NestJS Backend + Next.js Admin Frontend  

---

## Goal

Phase 3 implements the **receipt intake foundation** that allows the platform to:
- Accept receipt files (images/PDFs) via admin upload
- Store files safely with metadata tracking
- Create workflow records (InboundMessage, ReceiptFile, VerificationCase)
- Provide a usable receipt review queue
- Initialize verification case lifecycle
- Enable manual linking of students and fee records

**This phase does NOT implement**:
- OCR extraction or text parsing
- WhatsApp webhook integration or provider APIs
- Payment reconciliation matching
- Manual review engine or advanced workflows
- Reports, campaigns, or white-label features

---

## Assumptions

1. **PostgreSQL is running** with the fee receipt verification database and Prisma schema
2. **Phase 2 is complete** with auth, users, roles, students, and fee-records modules
3. **Node.js 18+** and **pnpm 8.0+** are installed
4. **Admin user is seeded** with email `admin@feesplatform.local` and password `AdminPassword123!`
5. **Ports 3000 (API) and 3001 (Admin)** are available
6. **Uploads directory** will be created automatically in the project root if missing

---

## Phase 3 Scope

### Active Modules (Fully Implemented)

| Module | Purpose | Endpoints |
|--------|---------|-----------|
| **files** | Local file storage abstraction | Internal service |
| **receipts** | Receipt intake and queue | POST/GET /receipts, PATCH linking |
| **verification** | Verification case lifecycle | Internal service |

### Modules Updated

- **auth**: No changes (JWT guards already in place)
- **students**: No changes (fully supported)
- **fee-records**: No changes (fully supported)

### Modules Scaffolded (Deferred)

- **whatsapp** - Future webhook ingestion
- **providers** - Future provider API integration
- **reconciliation** - Future CSV matching
- **reports** - Future report generation
- **audit** - Basic event hooks only
- **campaigns** - Future multi-channel campaigns
- **ocr-service** - Future text extraction worker

---

## Folder Structure & File Impact

### Backend Files Created

```
apps/api/src/
├── config/
│   └── upload.config.ts                 (NEW - upload settings)
├── utils/
│   ├── phone-normalizer.ts              (NEW - phone formatting)
│   └── file-validator.ts                (NEW - file validation)
├── modules/
│   ├── files/
│   │   ├── file-storage.service.ts      (NEW - local storage)
│   │   ├── files.service.ts             (NEW - wrapper service)
│   │   └── files.module.ts              (NEW - module)
│   ├── receipts/
│   │   ├── dto/
│   │   │   ├── upload-receipt.dto.ts    (NEW - input validation)
│   │   │   └── receipt-response.dto.ts  (NEW - response types)
│   │   ├── receipts.service.ts          (NEW - business logic)
│   │   ├── receipts.controller.ts       (NEW - HTTP endpoints)
│   │   └── receipts.module.ts           (NEW - module)
│   ├── verification/
│   │   ├── verification.service.ts      (NEW - case management)
│   │   └── verification.module.ts       (NEW - module)
│   └── [others]/
│       └── (no changes)
├── main.ts                              (MODIFIED - request size limits)
└── app.module.ts                        (MODIFIED - new imports)
```

### Frontend Files Created

```
apps/admin/
├── pages/
│   └── receipts/
│       ├── index.tsx                    (NEW - receipt queue/list)
│       ├── new.tsx                      (NEW - upload form)
│       └── [id].tsx                     (NEW - receipt details)
├── src/lib/
│   ├── api.ts                           (MODIFIED - receipts endpoints + multipart)
│   └── types.ts                         (MODIFIED - Receipt types)
└── pages/
    └── dashboard.tsx                    (MODIFIED - receipts link)
```

### Configuration Files Updated

```
.env                                     (MODIFIED - upload settings)
```

---

## Full Backend Implementation

### 1. Upload Configuration (`apps/api/src/config/upload.config.ts`)

```typescript
import { registerAs } from '@nestjs/config';
import * as path from 'path';

export const uploadConfig = registerAs('upload', () => {
  const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
  const maxUploadSizeMb = parseInt(process.env.MAX_UPLOAD_SIZE_MB || '10', 10);
  const allowedMimeTypes = (process.env.ALLOWED_RECEIPT_MIME_TYPES || 'image/jpeg,image/png,image/webp,application/pdf').split(',');

  return {
    uploadDir,
    maxUploadSizeBytes: maxUploadSizeMb * 1024 * 1024,
    maxUploadSizeMb,
    allowedMimeTypes,
  };
});
```

### 2. Phone Normalizer Utility (`apps/api/src/utils/phone-normalizer.ts`)

```typescript
export function normalizePhoneNumber(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }

  const normalized = phone.replace(/[^\d+]/g, '');

  if (!normalized) {
    return null;
  }

  if (normalized.replace(/\D/g, '').length < 7) {
    return null;
  }

  return normalized;
}

export function isValidPhoneNumber(phone: string | null | undefined): boolean {
  const normalized = normalizePhoneNumber(phone);
  return normalized !== null && normalized.length >= 7;
}
```

### 3. File Validator Utility (`apps/api/src/utils/file-validator.ts`)

```typescript
import * as crypto from 'crypto';
import { BadRequestException } from '@nestjs/common';

export function validateMimeType(
  mimeType: string,
  allowedTypes: string[],
): boolean {
  return allowedTypes.includes(mimeType);
}

export function validateFileSize(
  fileSize: number,
  maxSizeBytes: number,
): boolean {
  return fileSize <= maxSizeBytes;
}

export function generateSafeFileName(
  originalFileName: string,
  mimeType: string,
): string {
  const originalExt = originalFileName.split('.').pop() || '';
  
  let extension = originalExt;
  if (!extension || extension.length > 10) {
    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    };
    extension = extMap[mimeType] || 'bin';
  }

  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  
  return `receipt_${timestamp}_${random}.${extension}`;
}

export function calculateChecksum(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function throwValidationError(message: string, details?: any): never {
  const error = new BadRequestException(message);
  if (details) {
    (error as any).details = details;
  }
  throw error;
}
```

### 4. File Storage Service (`apps/api/src/modules/files/file-storage.service.ts`)

(See full implementation in created files above)

**Key Methods**:
- `storeFile(buffer, originalFileName, mimeType)` - Save file and return metadata
- `getFile(storageKey)` - Retrieve file buffer by storage key
- `deleteFile(storageKey)` - Safely delete file from storage
- `fileExists(storageKey)` - Check file presence
- `getUploadDir()` - Return upload directory path

### 5. Files Service (`apps/api/src/modules/files/files.service.ts`)

(See full implementation in created files above)

**Wrapper around FileStorageService**:
- `storeReceiptFile()` - Delegate to storage
- `getReceiptFile()` - Retrieve receipt file
- `deleteReceiptFile()` - Delete receipt file

### 6. Verification Service (`apps/api/src/modules/verification/verification.service.ts`)

(See full implementation in created files above)

**Key Methods**:
- `createCase(dto)` - Create verification case with status flow (RECEIVED → STORED → EXTRACTION_PENDING)
- `getCase(id)` - Fetch case with all relations
- `listCases(skip, take, filter)` - Queue listing with optional filtering
- `updateStatus(id, newStatus)` - Transition status with validation rules
- `linkStudent(caseId, studentId)` - Link student to case
- `linkFeeRecord(caseId, feeRecordId)` - Link fee record to case

**Status Transitions** (enforced):
```
RECEIVED → STORED → EXTRACTION_PENDING
                  → EXTRACTION_COMPLETE → RECONCILIATION_PENDING → AUTO_VERIFIED
                  → EXTRACTION_FAILED → MANUAL_REVIEW_REQUIRED
EXTRACTION_COMPLETE → MANUAL_REVIEW_REQUIRED
RECONCILIATION_PENDING → AUTO_VERIFIED or MANUAL_REVIEW_REQUIRED
MANUAL_REVIEW_REQUIRED → MANUALLY_VERIFIED or REJECTED or DUPLICATE
```

### 7. Receipts Service (`apps/api/src/modules/receipts/receipts.service.ts`)

(See full implementation in created files above)

**Key Methods**:
- `uploadReceipt()` - Main upload flow with validation and record creation
- `getReceipt()` - Fetch receipt with verification case data
- `listReceipts()` - Queue listing with student/status filtering
- `getFile()` - Retrieve file for preview/download

**Upload Flow**:
1. Validate file (mime type, size)
2. Validate linked references (student, fee record)
3. Store file using FileStorageService
4. Create InboundMessage record (simulated manual source)
5. Create ReceiptFile record with checksum
6. Create VerificationCase with status progression
7. Return response with receipt and case IDs

### 8. Receipts Controller (`apps/api/src/modules/receipts/receipts.controller.ts`)

(See full implementation in created files above)

**Endpoints**:

```
POST /api/receipts/upload
  - Multipart file upload
  - @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  - Query params: file, studentId?, feeRecordId?, senderPhone?, senderName?, note?
  - Response: { receipt, verificationCase, message }

GET /api/receipts
  - List receipts/verification cases
  - @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  - Query params: skip?, take?, status?, studentId?
  - Response: { data, total, skip, take }

GET /api/receipts/:id
  - Get receipt details with verification case
  - @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  - Response: { receipt, message, student?, feeRecord?, status }

GET /api/receipts/:id/file
  - Stream file for preview/download
  - @UseGuards(JwtAuthGuard)
  - Response: File buffer with MIME type

PATCH /api/receipts/:id/link-student
  - Link student to verification case
  - @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  - Body: { studentId }
  - Response: Updated verification case

PATCH /api/receipts/:id/link-fee-record
  - Link fee record to verification case
  - @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  - Body: { feeRecordId }
  - Response: Updated verification case

PATCH /api/receipts/:id/status
  - Update verification case status
  - @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  - Body: { status: VerificationStatus }
  - Response: Updated verification case
```

### 9. Updated App Module (`apps/api/src/app.module.ts`)

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import * as path from 'path';
import { PrismaModule } from './common/prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { StudentsModule } from './modules/students/students.module';
import { FeeRecordsModule } from './modules/fee-records/fee-records.module';
import { SettingsModule } from './modules/settings/settings.module';
import { FilesModule } from './modules/files/files.module';
import { ReceiptsModule } from './modules/receipts/receipts.module';
import { VerificationModule } from './modules/verification/verification.module';
import { uploadConfig } from './config/upload.config';

const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env',
      load: [uploadConfig],
    }),
    ServeStaticModule.forRoot({
      rootPath: uploadDir,
      serveRoot: '/uploads',
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    StudentsModule,
    FeeRecordsModule,
    SettingsModule,
    FilesModule,
    ReceiptsModule,
    VerificationModule,
  ],
})
export class AppModule {}
```

### 10. Updated Main Bootstrap (`apps/api/src/main.ts`)

Key additions for file upload support:

```typescript
import * as express from 'express';

// Inside bootstrap():
// Increase request size limits for file uploads
const maxUploadSizeMb = parseInt(configService.get<string>('MAX_UPLOAD_SIZE_MB', '10'), 10);
app.use(express.json({ limit: `${maxUploadSizeMb + 5}mb` }));
app.use(express.urlencoded({ limit: `${maxUploadSizeMb + 5}mb` }));
```

(ServeStaticModule already configured in app.module for `/uploads` route)

---

## Full Frontend Implementation

### 1. Updated API Client (`apps/admin/src/lib/api.ts`)

**New Methods**:

```typescript
// Multipart form support
async postForm<T = any>(endpoint: string, formData: FormData): Promise<T> {
  return this.request<T>(endpoint, {
    method: 'POST',
    body: formData,
  });
}

// Receipts API
export const receiptsApi = {
  upload: (file: File, data: any) => {
    const formData = new FormData();
    formData.append('file', file);
    
    if (data.studentId) formData.append('studentId', data.studentId);
    if (data.feeRecordId) formData.append('feeRecordId', data.feeRecordId);
    if (data.senderPhone) formData.append('senderPhone', data.senderPhone);
    if (data.senderName) formData.append('senderName', data.senderName);
    if (data.note) formData.append('note', data.note);

    return apiClient.postForm('/receipts/upload', formData);
  },

  list: (skip = 0, take = 20, status?: string, studentId?: string) => {
    let url = `/receipts?skip=${skip}&take=${take}`;
    if (status) url += `&status=${status}`;
    if (studentId) url += `&studentId=${studentId}`;
    return apiClient.get(url);
  },

  get: (id: string) =>
    apiClient.get(`/receipts/${id}`),

  getFile: (storageKey: string) => {
    const url = `${API_BASE_URL}/receipts/${storageKey}/file`;
    return url;
  },

  linkStudent: (id: string, studentId: string) =>
    apiClient.patch(`/receipts/${id}/link-student`, { studentId }),

  linkFeeRecord: (id: string, feeRecordId: string) =>
    apiClient.patch(`/receipts/${id}/link-fee-record`, { feeRecordId }),

  updateStatus: (id: string, status: string) =>
    apiClient.patch(`/receipts/${id}/status`, { status }),
};
```

### 2. Updated Types (`apps/admin/src/lib/types.ts`)

New interfaces added:

```typescript
export interface ReceiptFile {
  id: string;
  storageKey: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  status: string;
  uploadedAt: string;
}

export interface InboundMessage {
  id: string;
  channel: string;
  direction: string;
  senderPhone?: string;
  senderName?: string;
  messageType: string;
  receivedAt: string;
}

export interface Receipt {
  id: string;
  receiptFileId: string;
  receiptFileName: string;
  receiptMimeType: string;
  uploadedAt: string;
  senderPhone?: string;
  senderName?: string;
  linkedStudentName?: string;
  linkedFeeRecordRef?: string;
  verificationStatus: string;
  createdAt: string;
}

export interface ReceiptDetail {
  id: string;
  receiptFile: ReceiptFile;
  inboundMessage: InboundMessage;
  verificationStatus: string;
  student?: Student;
  feeRecord?: FeeRecord;
  verificationCaseId?: string;
  createdAt: string;
  updatedAt: string;
  fileAccessUrl?: string;
}

export interface UploadReceiptResponse {
  receipt: ReceiptFile;
  verificationCase: {
    id: string;
    studentId?: string;
    feeRecordId?: string;
    verificationStatus: string;
    createdAt: string;
    updatedAt: string;
  };
  message: string;
}
```

### 3. Receipt Queue Page (`apps/admin/pages/receipts/index.tsx`)

**Features**:
- List all receipts with pagination
- Show file name, sender, linked student, status
- View details button → receipt detail page
- Remove button → mark as INVALID_RECEIPT
- Filter by status (future enhancement)

**UI**:
- Table display with columns: File, Type, Sender, Student, Status, Uploaded, Actions
- Pagination controls (Previous/Next)
- New button → /receipts/new
- Status badges (color-coded)

### 4. Upload Receipt Form (`apps/admin/pages/receipts/new.tsx`)

**Features**:
- File picker with mime type validation (JPEG, PNG, WebP, PDF)
- Student dropdown (optional)
- Fee record dropdown (optional, filtered by selected student)
- Sender phone input (optional)
- Sender name input (optional)
- Note textarea (optional)

**Behavior**:
- Loading state during upload
- Error display
- Success message → redirect to receipt detail
- Cancel button → back to receipts list

### 5. Receipt Detail Page (`apps/admin/pages/receipts/[id].tsx`)

**Sections**:

1. **File Information**
   - Name, type, size, upload date
   - Preview/Download button → streams file from API

2. **Inbound Message**
   - Channel, received date
   - Sender phone/name if provided

3. **Verification Status**
   - Current status badge
   - Status flow explanation

4. **Linked Information**
   - Student linking (if not linked, dropdown to link)
   - Fee record linking (if not linked, dropdown to link)

5. **Metadata**
   - Verification case ID
   - File checksum (preview)
   - Created/updated timestamps

**Actions**:
- Back button → receipts list
- Link student button (if not linked)
- Link fee record button (if not linked)

### 6. Updated Dashboard (`apps/admin/pages/dashboard.tsx`)

Added link to Receipt Queue:

```jsx
<Link href="/receipts">
  <div style={{...}}>
    <h3>Receipt Queue</h3>
    <p>Upload and verify receipts</p>
  </div>
</Link>
```

---

## Configuration & Environment

### Updated .env File

```
# Database (existing)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fee_receipt_verification

# API (existing)
API_PORT=3000
API_PREFIX=api
CORS_ORIGIN=http://localhost:3001

# JWT (existing)
JWT_SECRET=dev_jwt_secret_change_in_production_min_32_chars
JWT_EXPIRES_IN=3600

# Admin Seed (existing)
ADMIN_SEED_EMAIL=admin@feesplatform.local
ADMIN_SEED_PASSWORD=AdminPassword123!
ADMIN_SEED_NAME=Admin User

# Redis (existing)
REDIS_URL=redis://localhost:6379

# Admin (existing)
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api

# File Upload (NEW)
UPLOAD_DIR=./uploads
MAX_UPLOAD_SIZE_MB=10
ALLOWED_RECEIPT_MIME_TYPES=image/jpeg,image/png,image/webp,application/pdf

# Environment (existing)
NODE_ENV=development
```

### Package Dependencies

**Backend** (`apps/api/package.json`):
- `@nestjs/serve-static` (for static file serving)
- `@nestjs/platform-express` (for file upload handling)
- `multer` (already installed, used for memory storage)
- `express` (already installed)

**Frontend** (`apps/admin/package.json`):
- No new dependencies (FormData is built-in)

---

## Setup Commands

### Step 1: Install Dependencies

```bash
# From project root
cd apps/api
pnpm install @nestjs/serve-static @nestjs/platform-express
pnpm install

cd ../admin
pnpm install
cd ../..
```

### Step 2: Ensure Database is Ready

```powershell
# Verify PostgreSQL service is running
Get-Service PostgreSQL*

# Verify database exists
$env:PGPASSWORD='postgres'
psql -U postgres -h localhost -c "\l" | Select-String "fee_receipt_verification"

# If needed, run migrations
pnpm prisma migrate dev --name phase3_ready
pnpm prisma:generate
```

### Step 3: Create Uploads Directory

```powershell
# Will be created automatically by the API on startup, but you can pre-create it:
New-Item -ItemType Directory -Path "uploads" -Force
```

### Step 4: Generate Prisma Client

```bash
cd prisma
pnpm prisma:generate
cd ..
```

---

## Run Commands

### Terminal 1: Start API Server

```bash
cd apps/api
pnpm dev
# or
npm run dev

# Expected output:
# ✨ API Server started on http://localhost:3000
# 📍 API Endpoint: http://localhost:3000/api
# 🏥 Health Check: http://localhost:3000/api/health
# 📁 Uploads served at: http://localhost:3000/uploads/
```

### Terminal 2: Start Admin Dashboard

```bash
cd apps/admin
pnpm dev
# or
npm run dev

# Expected output:
# ▲ Next.js [...] started server on [...], url: http://localhost:3001
```

### Verify Both Are Running

```powershell
# Check API health
iwr http://localhost:3000/api/health -UseBasicParsing | ConvertFrom-Json

# Check Admin is responding
iwr http://localhost:3001 -UseBasicParsing | Select-Object StatusCode, @{Name='URL';Expression={$_.RequestUri}}
```

---

## Exact Verification Steps

### Step 0: Login to Admin

1. Open `http://localhost:3001`
2. Login with `admin@feesplatform.local` / `AdminPassword123!`
3. Should see Dashboard with "Receipt Queue" option

### Step 1: Upload a Test Receipt

1. Click "Receipt Queue" from dashboard or go to `http://localhost:3001/receipts`
2. Click "+ Upload Receipt" button
3. Upload a test image or PDF (create a simple test file):
   ```bash
   # Create a minimal PDF as test
   echo "This is a test receipt" > test.txt
   # Or use any image file from your computer
   ```
4. Fill in optional fields:
   - Select a student (optional)
   - Select a fee record (optional)
   - Enter sender phone: `+923001234567`
   - Enter sender name: `Test Sender`
5. Click "Upload Receipt"
6. Should show success message and redirect to receipt detail page

### Step 2: Verify Receipt File Storage

1. Check that file is stored:
   ```powershell
   Get-ChildItem "uploads" | Select-Object Name, Length, LastWriteTime
   ```
2. File should start with `receipt_` prefix
3. File size should match upload

### Step 3: Verify Receipt Details Page

1. Receipt detail page should show:
   - ✓ File name, type, size, upload date
   - ✓ Inbound message with channel (WHATSAPP), sender phone, received date
   - ✓ Verification status: `EXTRACTION_PENDING` (after automatic progression)
   - ✓ Linked student field (if selected)
   - ✓ Metadata with case ID and checksum
2. Click "Preview / Download File" button
3. Should open/download the file with correct mime type

### Step 4: Link Student After Upload

1. If you didn't link a student during upload, do it now:
2. Click student dropdown on detail page
3. Select a student
4. Click "Link Student" button
5. Page should refresh and show linked student

### Step 5: Link Fee Record

1. Click fee record dropdown
2. Select a fee record
3. Click "Link Fee Record" button
4. Page should refresh and show linked fee record

### Step 6: View Receipt Queue

1. Go back to `/receipts` (receipts list)
2. Should show the uploaded receipt in the table:
   - File name
   - File type (Image or PDF)
   - Sender phone (if provided)
   - Student name (if linked)
   - Verification status: `EXTRACTION_PENDING`
   - Uploaded date
3. Click "View" button → should go to detail page
4. Click "Remove" button → should change status to INVALID_RECEIPT

### Step 7: Test API Directly (Optional)

```powershell
# Get auth token
$loginResponse = iwr http://localhost:3000/api/auth/login -Method POST `
  -Body '{"email":"admin@feesplatform.local","password":"AdminPassword123!"}' `
  -ContentType 'application/json' -UseBasicParsing | ConvertFrom-Json

$token = $loginResponse.access_token

# List receipts
iwr http://localhost:3000/api/receipts -Headers @{Authorization="Bearer $token"} -UseBasicParsing | ConvertFrom-Json

# Get receipt detail
iwr http://localhost:3000/api/receipts/<receipt-id> -Headers @{Authorization="Bearer $token"} -UseBasicParsing | ConvertFrom-Json

# Get file for preview
iwr http://localhost:3000/api/receipts/<receipt-file-id>/file -Headers @{Authorization="Bearer $token"} -OutFile "downloaded_receipt.pdf"
```

### Step 8: Upload Multiple Receipts

1. Upload 3-5 more receipts (with/without student links)
2. View receipts list → should show all in reverse chronological order
3. Try pagination if more than 20 items
4. Verify each detail page loads correctly

### Step 9: Test Error Cases

1. **No file selected**: Try uploading with no file → should show error
2. **File too large**: Modify .env `MAX_UPLOAD_SIZE_MB=1`, try 5MB file → should show size error
3. **Invalid mime type**: Try uploading an `.exe` or `.txt` file → should show type error
4. **Link non-matching fee record**: Upload unlinked, try linking to fee record from different student → should error
5. **Unauthorized access**: Try accessing `/receipts/upload` without token → should 401

### Step 10: Verify Database Records

```sql
-- Connect to PostgreSQL
psql -U postgres -h localhost -d fee_receipt_verification

-- Check ReceiptFile records
SELECT id, original_file_name, status, uploaded_at FROM receipt_files ORDER BY uploaded_at DESC LIMIT 5;

-- Check InboundMessage records
SELECT id, channel, sender_phone, received_at FROM inbound_messages ORDER BY received_at DESC LIMIT 5;

-- Check VerificationCase records
SELECT id, verification_status, created_at FROM verification_cases ORDER BY created_at DESC LIMIT 5;

-- Check relationships
SELECT rc.id, rf.original_file_name, rc.verification_status, s.full_name, fr.reference_code
FROM verification_cases rc
JOIN receipt_files rf ON rc.receipt_file_id = rf.id
LEFT JOIN students s ON rc.student_id = s.id
LEFT JOIN fee_records fr ON rc.fee_record_id = fr.id
ORDER BY rc.created_at DESC LIMIT 5;
```

Expected results:
- ✓ Multiple ReceiptFile rows with UPLOADED or PROCESSING status
- ✓ Multiple InboundMessage rows with WHATSAPP channel
- ✓ Multiple VerificationCase rows with EXTRACTION_PENDING status
- ✓ Linked students and fee records are properly associated

---

## Deferred Items for Phase 4 & Beyond

### Phase 4: Receipt Extraction & Initial Matching

1. **OCR Text Extraction**
   - Integrate OCR service (Tesseract or cloud API)
   - Extract transaction ID, amount, date, payer details
   - Store in ReceiptExtraction model
   - Update verification status → EXTRACTION_COMPLETE

2. **CSV Reconciliation**
   - Payment statement import endpoint
   - CSV parser for provider formats (EasyPaisa, JazzCash, Bank)
   - PaymentStatementRow creation
   - Scoring algorithm for transaction matching
   - VerificationMatch creation

3. **Automatic Matching**
   - Match extracted amount + transaction ID + date
   - Confidence scoring (HIGH, MEDIUM, LOW)
   - Auto-verify high-confidence matches
   - Flag medium/low for manual review

### Phase 5: WhatsApp & Provider Integration

1. **WhatsApp Webhook**
   - Implement `/webhooks/whatsapp` endpoint
   - Parse incoming messages with media
   - Download media from WhatsApp
   - Create InboundMessage + ReceiptFile automatically
   - Send confirmation messages back

2. **Provider APIs**
   - EasyPaisa account balance & transaction lookup
   - JazzCash transaction verification
   - Bank statement import (CSVs)
   - Provider account management

3. **Inbound Campaign Flow**
   - Store campaign metadata
   - Track receipt sources back to campaigns
   - Multi-language WhatsApp messages
   - Automated follow-ups

### Phase 6: Manual Review Engine

1. **Review Queue**
   - List verification cases requiring manual review
   - Advanced filtering (status, date range, confidence)
   - Quick-link to student profile

2. **Review Actions**
   - Approve verification
   - Reject with reason
   - Mark as duplicate
   - Request additional information

3. **Audit Trail**
   - Log all manual decisions
   - Track decision time
   - Store reviewer notes
   - Audit log querying

### Phase 7: Reporting & Analytics

1. **Dashboard Metrics**
   - Total receipts processed
   - Verification rate (auto vs manual)
   - Average processing time
   - Provider breakdown

2. **Reconciliation Reports**
   - Daily/weekly/monthly summaries
   - Student-level reconciliation status
   - Outstanding payment list
   - Provider payout reconciliation

3. **Export Functionality**
   - Excel report generation
   - CSV bulk export
   - Email delivery scheduling

---

## Engineering Notes

### Architecture Decisions

1. **Local File Storage for Phase 3**
   - Rationale: Simplicity in dev environment
   - Future: Easily replaceable with S3/MinIO via storage abstraction
   - Security: Path traversal prevention via resolved path validation

2. **Multipart FormData Upload**
   - Browser-native form submission for admin
   - No custom streaming needed yet
   - NestJS FileInterceptor handles parsing

3. **Status Progression in Verification Service**
   - Automatic state machine → enforced transitions
   - Future: Complex workflows can extend this
   - Manual status updates still allowed for admin overrides

4. **Phone Normalization**
   - Lenient validation (min 7 digits)
   - Preserves international format (+91, +92, etc.)
   - Null-safe throughout pipeline

5. **Checksum Storage**
   - SHA256 for integrity checking
   - Prevents duplicate exact-match uploads
   - Can be used for forensic matching later

### Security Considerations

1. **File Upload Validation**
   - Mime type whitelist (not extension-based)
   - File size enforced server-side
   - Safe file naming (timestamp + random)
   - Path traversal prevented via resolved path checks

2. **Access Control**
   - All receipt endpoints require JWT + admin role
   - File access also checks JWT (no public anon access)
   - Verification case operations admin-only

3. **Error Handling**
   - No stack traces in API responses
   - Validation errors provide hints without internals
   - File errors logged but not exposed

4. **Default Credentials**
   - Seed user is development-only
   - Should be changed immediately in production
   - JWT_SECRET must be rotated before release

### Performance Considerations

1. **File Storage**
   - No virus scanning in Phase 3 (deferred)
   - Memory upload (max 10MB default) is acceptable now
   - Disk operations are async/await

2. **Database Queries**
   - Includes relations to avoid N+1
   - Pagination supported (skip/take)
   - Indexes on receipt_files (status, uploadedAt)

3. **Caching**
   - Not implemented yet
   - Frontend loads fresh data on each page view
   - Backend stateless (can scale horizontally)

### Testing & Quality

1. **Manual Test Checklist** (in verification steps above)
   - 10 verification steps cover happy path + error cases
   - Database queries verify data integrity
   - API direct calls test authentication/authorization

2. **Automated Testing** (deferred to Phase 4)
   - Unit tests for services
   - Integration tests for upload flow
   - E2E tests for admin UI

3. **Code Documentation**
   - Service methods have JSDoc comments
   - DTOs use class-validator decorators
   - Config via registerAs() for testability

### Deployment Notes

1. **Directory Permissions**
   - Uploads directory must be writable by API process
   - Backup uploads directory regularly
   - Clear old uploads periodically (Phase 4 cleanup job)

2. **Environment Variables**
   - Before production, rotate JWT_SECRET (min 32 chars)
   - Before production, rotate ADMIN_SEED_PASSWORD
   - MAX_UPLOAD_SIZE_MB should match infra limits
   - UPLOAD_DIR should be on high-capacity, backed-up volume

3. **Scaling Consideration**
   - Local file storage won't work for multi-instance deployment
   - Will require S3/MinIO switchover in Phase 4
   - API abstraction already in place

---

## Troubleshooting

### API Fails to Start

**Error**: `EADDRINUSE: address already in use :::3000`

```powershell
# Kill process on port 3000
Get-Process | Where-Object { $_.ProcessName -like "*node*" } | Stop-Process
# Or change API_PORT in .env
```

**Error**: `Could not locate the bindings file. Tried: bcrypt_lib.node`

```bash
# Rebuild native modules
pnpm rebuild
```

### File Upload Fails

**Error**: `File too large. Maximum size: 10MB`

```bash
# Increase limit in .env
MAX_UPLOAD_SIZE_MB=50
# And update in NestJS main.ts (automatic)
```

**Error**: `Unsupported file type`

```bash
# Add mime type to .env
ALLOWED_RECEIPT_MIME_TYPES=image/jpeg,image/png,image/webp,application/pdf,image/gif
```

### Receipt Not Showing in Queue

1. Check JWT token is valid (refresh login)
2. Verify user has admin role
3. Check PostgreSQL connection via health endpoint
4. Verify verification_cases table has rows:
   ```sql
   SELECT COUNT(*) FROM verification_cases;
   ```

### File Not Found on Disk

1. Check UPLOAD_DIR exists:
   ```powershell
   Test-Path "uploads"
   ```
2. Check file storage key matches directory:
   ```powershell
   Get-ChildItem "uploads" | Select-Object Name
   # Compare with receipt_files.storage_key in DB
   ```
3. Verify API has write permissions to directory

---

## Next Steps

1. **Complete all 10 verification steps** and confirm each passes
2. **Test with multiple files** (different formats, sizes)
3. **Verify database integrity** via SQL queries
4. **Plan Phase 4 kickoff** with OCR service integration
5. **Document any custom changes** made during testing
6. **Create deployment runbook** from this setup guide

---

**End of Phase 3 Setup Guide**
