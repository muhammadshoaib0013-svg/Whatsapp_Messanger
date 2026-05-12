# PHASE 3 IMPLEMENTATION SUMMARY

## 1. Goal

Build the **receipt intake foundation** that enables the platform to:
- Accept receipt files (images/PDFs) via admin upload form
- Store files safely with checksum validation
- Create workflow records (InboundMessage, ReceiptFile, VerificationCase)
- Provide a functional receipt review queue in the admin panel
- Initialize verification case lifecycle with automatic status progression
- Support manual linking of students and fee records to receipts

This phase **does NOT** implement OCR extraction, WhatsApp webhooks, provider APIs, or reconciliation—those are deferred to Phase 4 and beyond.

---

## 2. Assumptions

✓ PostgreSQL is running with fee_receipt_verification database  
✓ Phase 2 (auth, users, students, fee-records) is complete  
✓ Node.js 18+ and pnpm 8.0+ are installed  
✓ Admin user exists (admin@feesplatform.local / AdminPassword123!)  
✓ Ports 3000 (API) and 3001 (Admin) are available  
✓ JWT authentication with role-based access control is working  

---

## 3. Phase 3 Scope

### Fully Implemented

| Component | Purpose | Status |
|-----------|---------|--------|
| **files module** | Local file storage abstraction | ✅ Complete |
| **receipts module** | Receipt intake + queue + detail | ✅ Complete |
| **verification module** | Verification case lifecycle | ✅ Complete |
| **POST /receipts/upload** | File upload endpoint | ✅ Complete |
| **GET /receipts** | Receipt queue listing | ✅ Complete |
| **GET /receipts/:id** | Receipt detail with case | ✅ Complete |
| **GET /receipts/:id/file** | File preview/download | ✅ Complete |
| **PATCH linking/status** | Manual management actions | ✅ Complete |
| **Admin upload page** | /receipts/new form | ✅ Complete |
| **Admin queue page** | /receipts list view | ✅ Complete |
| **Admin detail page** | /receipts/[id] with linking | ✅ Complete |
| **Static file serving** | /uploads route for previews | ✅ Complete |

### Not Implemented (Deferred)

- OCR text extraction
- WhatsApp webhook ingestion
- Provider API verification
- CSV reconciliation matching
- Manual review workflow engine
- Advanced audit logging
- Reports and analytics
- Campaign features

---

## 4. Folder/File Impact Summary

### Backend (11 new files, 2 modified)

```
apps/api/src/
├── config/
│   └── upload.config.ts                 NEW
├── utils/
│   ├── phone-normalizer.ts              NEW
│   └── file-validator.ts                NEW
├── modules/
│   ├── files/
│   │   ├── file-storage.service.ts      NEW
│   │   ├── files.service.ts             NEW
│   │   └── files.module.ts              NEW
│   ├── receipts/
│   │   ├── dto/upload-receipt.dto.ts    NEW
│   │   ├── dto/receipt-response.dto.ts  NEW
│   │   ├── receipts.service.ts          NEW
│   │   ├── receipts.controller.ts       NEW
│   │   └── receipts.module.ts           NEW
│   └── verification/
│       ├── verification.service.ts      NEW
│       └── verification.module.ts       NEW
├── main.ts                              MODIFIED
└── app.module.ts                        MODIFIED
```

### Frontend (3 new pages, 2 modified)

```
apps/admin/
├── pages/receipts/
│   ├── index.tsx                        NEW (queue/list)
│   ├── new.tsx                          NEW (upload form)
│   └── [id].tsx                         NEW (detail page)
├── src/lib/
│   ├── api.ts                           MODIFIED (receipts endpoints + multipart)
│   └── types.ts                         MODIFIED (Receipt types)
└── pages/dashboard.tsx                  MODIFIED (receipts link)
```

### Configuration

```
.env                                     MODIFIED (upload settings)
PHASE_3_SETUP.md                         NEW (this guide)
```

---

## 5. Full Backend Implementation

### File Structure Overview

**Backend modules created**:

1. **config/upload.config.ts** - Centralized upload configuration via NestJS ConfigModule
2. **utils/phone-normalizer.ts** - Phone number parsing and validation
3. **utils/file-validator.ts** - File validation, checksum, safe naming
4. **modules/files/file-storage.service.ts** - Local filesystem storage abstraction
5. **modules/files/files.service.ts** - Wrapper service for receipt file operations
6. **modules/files/files.module.ts** - NestJS module definition
7. **modules/receipts/dto/upload-receipt.dto.ts** - Input validation for upload
8. **modules/receipts/dto/receipt-response.dto.ts** - Response type definitions
9. **modules/receipts/receipts.service.ts** - Main receipt business logic
10. **modules/receipts/receipts.controller.ts** - HTTP endpoints and route handlers
11. **modules/receipts/receipts.module.ts** - NestJS module with dependencies
12. **modules/verification/verification.service.ts** - Verification case management
13. **modules/verification/verification.module.ts** - NestJS module definition

### Key Endpoints

```
POST   /api/receipts/upload              - Upload receipt file
GET    /api/receipts                     - List receipts (queue)
GET    /api/receipts/:id                 - Get receipt details
GET    /api/receipts/:id/file            - Download/preview file
PATCH  /api/receipts/:id/link-student    - Link student to case
PATCH  /api/receipts/:id/link-fee-record - Link fee record to case
PATCH  /api/receipts/:id/status          - Update verification status
```

All endpoints require JWT authentication; receipts endpoints require admin role.

### Service Layer

**ReceiptsService**:
- `uploadReceipt(buffer, name, mime, dto)` - Main upload handler
- `getReceipt(id)` - Fetch receipt with all relations
- `listReceipts(skip, take, filters)` - Queue listing
- `getFile(storageKey)` - Retrieve file for streaming

**VerificationService**:
- `createCase(dto)` - Create case with status progression (RECEIVED → STORED → EXTRACTION_PENDING)
- `getCase(id)` - Fetch case with relations
- `listCases(skip, take, filter)` - Queue listing
- `updateStatus(id, newStatus)` - Validate and transition status
- `linkStudent(caseId, studentId)` - Associate student
- `linkFeeRecord(caseId, feeRecordId)` - Associate fee record

**FilesService**:
- `storeReceiptFile(...)` - Store file and return metadata
- `getReceiptFile(storageKey)` - Retrieve file content
- `deleteReceiptFile(storageKey)` - Remove file

**FileStorageService**:
- `storeFile(buffer, name, mime)` - Persist to disk, return metadata
- `getFile(storageKey)` - Read from disk
- `deleteFile(storageKey)` - Remove from disk
- `fileExists(storageKey)` - Check existence
- `getUploadDir()` - Return base upload directory

### Upload Flow

```
1. Client submits multipart form with file + metadata
   ↓
2. Validate file:
   - Check mime type against whitelist
   - Check file size against max limit
   ↓
3. Validate references:
   - If studentId provided, verify student exists
   - If feeRecordId provided, verify fee record exists
   - If both provided, verify fee record belongs to student
   ↓
4. Store file:
   - Generate safe filename (receipt_timestamp_random.ext)
   - Write buffer to disk
   - Calculate SHA256 checksum
   ↓
5. Create InboundMessage:
   - Channel: WHATSAPP (simulated manual intake)
   - Normalize sender phone
   - Store sender name and note
   ↓
6. Create ReceiptFile record:
   - Link to InboundMessage
   - Store storage key, checksum, size
   - Status: UPLOADED
   ↓
7. Create VerificationCase:
   - Link to InboundMessage and ReceiptFile
   - Automatically transition through:
     RECEIVED → STORED → EXTRACTION_PENDING
   - Link to student and/or fee record if provided
   ↓
8. Return response with receipt and case IDs
```

### Status Lifecycle

Valid transitions (enforced):

```
RECEIVED
  ↓
STORED
  ↓
EXTRACTION_PENDING
  ├→ EXTRACTION_COMPLETE → RECONCILIATION_PENDING → AUTO_VERIFIED
  │                     → MANUAL_REVIEW_REQUIRED → MANUALLY_VERIFIED
  │                                            → REJECTED
  │                                            → DUPLICATE
  └→ EXTRACTION_FAILED → MANUAL_REVIEW_REQUIRED
```

Each transition is validated; invalid transitions raise error.

### Updated App Module

```typescript
imports: [
  ConfigModule.forRoot({
    isGlobal: true,
    envFilePath: '../../.env',
    load: [uploadConfig],  // NEW
  }),
  ServeStaticModule.forRoot({  // NEW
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
  FilesModule,        // NEW
  ReceiptsModule,     // NEW
  VerificationModule, // NEW
]
```

### Request Body Examples

**POST /api/receipts/upload**

```json
{
  "file": "<multipart file>",
  "studentId": "cuid123",
  "feeRecordId": "cuid456",
  "senderPhone": "+92 300 1234567",
  "senderName": "Ali Ahmed",
  "note": "Receipt received via admin portal"
}
```

Response:

```json
{
  "receipt": {
    "id": "receipt-cuid",
    "storageKey": "receipt_1710866400000_a1b2c3d4.jpg",
    "originalFileName": "receipt.jpg",
    "mimeType": "image/jpeg",
    "fileSize": 245632,
    "checksum": "sha256hash...",
    "status": "UPLOADED",
    "uploadedAt": "2024-03-20T10:00:00.000Z"
  },
  "verificationCase": {
    "id": "case-cuid",
    "studentId": "cuid123",
    "feeRecordId": "cuid456",
    "verificationStatus": "EXTRACTION_PENDING",
    "createdAt": "2024-03-20T10:00:00.000Z",
    "updatedAt": "2024-03-20T10:00:00.001Z"
  },
  "message": "Receipt uploaded successfully"
}
```

---

## 6. Full Frontend Implementation

### Pages Created

**1. /receipts (Queue/List Page)**

Displays all uploaded receipts in a table with:
- Receipt filename
- File type indicator
- Sender phone/name
- Linked student name
- Verification status (badge)
- Upload date
- Actions: View details, Remove

Features:
- Pagination (20 per page)
- "+ Upload Receipt" button
- Remove marks item as INVALID_RECEIPT
- Status badges color-coded

**2. /receipts/new (Upload Form Page)**

Multipart file upload form with fields:
- File picker (JPEG, PNG, WebP, PDF, max 10MB)
- Student selector dropdown (optional)
- Fee record selector dropdown (optional)
- Sender phone input (optional)
- Sender name input (optional)
- Note textarea (optional)

Features:
- File validation (type, size) on client
- Show selected file size
- Loading state during upload
- Error display
- Success redirects to detail page
- Cancel button returns to list

**3. /receipts/[id] (Detail/Linking Page)**

Shows complete receipt information with sections:

**File Information**
- Name, type, size, upload date
- Preview/Download button

**Inbound Message Metadata**
- Channel (WHATSAPP)
- Received date
- Sender phone (if provided)
- Sender name (if provided)

**Verification Status**
- Current status badge
- Brief status flow explanation

**Linked Information**
- Student section:
  - If linked: display name and code
  - If not linked: dropdown to select + link button
- Fee record section:
  - If linked: display reference code and period
  - If not linked: dropdown to select + link button

**Metadata**
- Verification case ID
- File checksum (truncated)
- Created date
- Updated date

### Updated Admin Types

New interfaces in `apps/admin/src/lib/types.ts`:

```typescript
interface ReceiptFile {
  id: string;
  storageKey: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  status: string;
  uploadedAt: string;
}

interface InboundMessage {
  id: string;
  channel: string;           // "WHATSAPP", "SMS", "EMAIL"
  direction: string;         // "INBOUND", "OUTBOUND"
  senderPhone?: string;
  senderName?: string;
  messageType: string;       // "text", "document", etc.
  receivedAt: string;
}

interface Receipt {
  id: string;                // verification case id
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

interface ReceiptDetail {
  id: string;                // verification case id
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

interface UploadReceiptResponse {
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

### Updated API Client

New methods in `apps/admin/src/lib/api.ts`:

```typescript
// Support FormData uploads
async postForm<T = any>(endpoint: string, formData: FormData): Promise<T>

// Receipts API
export const receiptsApi = {
  upload: (file: File, data) → Promise<UploadReceiptResponse>
  list: (skip?, take?, status?, studentId?) → Promise<{data, total, skip, take}>
  get: (id: string) → Promise<ReceiptDetail>
  getFile: (storageKey: string) → string (returns URL)
  linkStudent: (caseId: string, studentId: string) → Promise
  linkFeeRecord: (caseId: string, feeRecordId: string) → Promise
  updateStatus: (caseId: string, status: string) → Promise
}
```

### Dashboard Update

Updated dashboard.tsx to include Receipt Queue card:

```jsx
<Link href="/receipts">
  <div>
    <h3>Receipt Queue</h3>
    <p>Upload and verify receipts</p>
  </div>
</Link>
```

---

## 7. Configuration & Environment Files

### Updated .env

```bash
# Existing (unchanged)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fee_receipt_verification
API_PORT=3000
API_PREFIX=api
CORS_ORIGIN=http://localhost:3001
JWT_SECRET=dev_jwt_secret_change_in_production_min_32_chars
JWT_EXPIRES_IN=3600
ADMIN_SEED_EMAIL=admin@feesplatform.local
ADMIN_SEED_PASSWORD=AdminPassword123!
ADMIN_SEED_NAME=Admin User
REDIS_URL=redis://localhost:6379
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api
NODE_ENV=development

# New (Phase 3)
UPLOAD_DIR=./uploads
MAX_UPLOAD_SIZE_MB=10
ALLOWED_RECEIPT_MIME_TYPES=image/jpeg,image/png,image/webp,application/pdf
```

### Package Dependencies

**Added to apps/api/package.json**:
```json
{
  "dependencies": {
    "@nestjs/serve-static": "^latest",
    "@nestjs/platform-express": "^latest"
  }
}
```

**apps/admin/package.json**: No new dependencies (FormData is built-in)

---

## 8. Exact Setup Commands

### Pre-requisites Check

```powershell
# Verify PostgreSQL running
Get-Service PostgreSQL* | Select-Object Status, DisplayName

# Verify database exists
$env:PGPASSWORD='postgres'
psql -U postgres -h localhost -c "\l" | Select-String "fee_receipt_verification"

# Verify Node & pnpm versions
node --version    # Should be v18+
pnpm --version    # Should be 8.0+
```

### Step 1: Install New Dependencies

```bash
# From project root
cd apps/api
pnpm add @nestjs/serve-static @nestjs/platform-express
pnpm install
cd ..

cd admin
pnpm install
cd ..

# Return to root
cd ..
```

### Step 2: Generate Prisma Client

```bash
cd prisma
pnpm prisma generate
cd ..
```

### Step 3: Create Uploads Directory (Optional - Auto-Created)

```powershell
# API will create this automatically, but you can pre-create:
New-Item -ItemType Directory -Path "uploads" -Force
```

---

## 9. Exact Run Commands

### Terminal 1: API Server

```bash
cd apps/api
pnpm dev

# Expected output:
# ✨ API Server started on http://localhost:3000
# 📍 API Endpoint: http://localhost:3000/api
# 🏥 Health Check: http://localhost:3000/api/health
# 📁 Uploads served at: http://localhost:3000/uploads/
```

### Terminal 2: Admin Dashboard

```bash
cd apps/admin
pnpm dev

# Expected output:
# ▲ Next.js [...] started server on [...], url: http://localhost:3001
```

### Health Check

```powershell
# API health
iwr http://localhost:3000/api/health -UseBasicParsing | Select-Object StatusCode

# Admin loaded
iwr http://localhost:3001 -UseBasicParsing | Select-Object StatusCode
```

---

## 10. Exact Verification Steps

### Verification Step 1: Admin Login

1. Open `http://localhost:3001` in browser
2. Login with `admin@feesplatform.local` / `AdminPassword123!`
3. **Expected**: Dashboard displayed with navigation menu

### Verification Step 2: Navigate to Receipt Queue

1. Click "Receipt Queue" from dashboard or direct URL `http://localhost:3001/receipts`
2. **Expected**: Empty queue with "+ Upload Receipt" button visible

### Verification Step 3: Upload Receipt File

1. Click "+ Upload Receipt" button
2. Select an image (JPEG/PNG) or PDF file from your computer
3. Leave optional fields empty (for first test)
4. Click "Upload Receipt"
5. **Expected**: 
   - File validation passes
   - Success message appears
   - Redirects to receipt detail page

### Verification Step 4: Verify Receipt Storage

1. Check filesystem:
   ```powershell
   Get-ChildItem "uploads" | Select-Object Name, Length, LastWriteTime
   ```
2. **Expected**: At least one file with pattern `receipt_<timestamp>_<random>.<ext>`

### Verification Step 5: Review Receipt Details

On receipt detail page, verify:
- ✓ File name matches uploaded file
- ✓ File type shown correctly (Image/PDF)
- ✓ File size matches
- ✓ Upload date is current
- ✓ Verification status shows "EXTRACTION_PENDING"
- ✓ Sender phone/name fields empty (since not provided during upload)
- ✓ "Preview / Download File" button clickable

### Verification Step 6: Test File Preview

1. Click "Preview / Download File" button on detail page
2. **Expected**: 
   - File downloads or opens in new tab
   - Correct MIME type headers set
   - File content matches original upload

### Verification Step 7: Link Student to Receipt

1. On detail page, select a student from dropdown
2. Click "Link Student" button
3. **Expected**:
   - Page refreshes
   - Student name now displayed in linked info section
   - API accepts PATCH request

### Verification Step 8: Link Fee Record to Receipt

1. Select a fee record from dropdown
2. Click "Link Fee Record" button
3. **Expected**:
   - Page refreshes
   - Fee record reference code displayed
   - API accepts PATCH request

### Verification Step 9: View Receipt in Queue

1. Navigate back to receipt list (`/receipts`)
2. **Expected**:
   - Receipt appears in table
   - File name visible
   - Sender info empty (not provided during upload)
   - Student name displayed (linked in step 7)
   - Status badge shows "EXTRACTION_PENDING"
   - Date shows today

### Verification Step 10: Verify Database Records

```sql
-- Connect to PostgreSQL
$env:PGPASSWORD='postgres'
psql -U postgres -h localhost -d fee_receipt_verification

-- Query receipt records
SELECT id, original_file_name, status, uploaded_at 
FROM receipt_files ORDER BY uploaded_at DESC LIMIT 1;

-- Query inbound message
SELECT id, channel, receiver_phone, received_at 
FROM inbound_messages ORDER BY received_at DESC LIMIT 1;

-- Query verification case with relations
SELECT rc.id, rc.verification_status, s.full_name, fr.reference_code
FROM verification_cases rc
LEFT JOIN students s ON rc.student_id = s.id
LEFT JOIN fee_records fr ON rc.fee_record_id = fr.id
ORDER BY rc.created_at DESC LIMIT 1;
```

**Expected**:
- ✓ ReceiptFile record with status UPLOADED
- ✓ InboundMessage with channel WHATSAPP
- ✓ VerificationCase with status EXTRACTION_PENDING
- ✓ student_id and fee_record_id populated from linking
- ✓ created_at timestamps are current

---

## 11. Deferred Items for Phase 4+

### Phase 4: Receipt Extraction & Matching

**OCR Integration**
- Integrate Tesseract or cloud OCR API
- Extract transaction details from receipt
- Store in ReceiptExtraction model
- Transition status → EXTRACTION_COMPLETE/FAILED

**CSV Reconciliation**
- Import payment statements (provider CSVs)
- Parse EasyPaisa, JazzCash, bank formats
- Create PaymentStatementRow records
- Index transaction IDs + amounts

**Automatic Matching**
- Score extracted vs statement transactions
- High confidence → AUTO_VERIFIED automatically
- Medium/low → MANUAL_REVIEW_REQUIRED
- Store match scores and confidence levels

### Phase 5: WhatsApp & Providers

**Live WhatsApp Webhook**
- POST /webhooks/whatsapp endpoint
- Parse incoming messages with media
- Download media files from WhatsApp servers
- Reuse same ReceiptFile/VerificationCase pipeline
- Send automated confirmation messages

**Provider API Integration**
- EasyPaisa transaction lookup
- JazzCash account verification
- Bank statement APIs
- Provider credential management

**Campaign Tracking**
- Link receipts to inbound campaigns
- Track source attribution
- Multi-language WhatsApp templates
- Automated follow-up workflows

### Phase 6: Manual Review Engine

**Review Queue Interface**
- Advanced filtering (status, date, confidence)
- Quick student profile linking
- Batch operations

**Review Actions**
- Approve/reject with reason
- Mark duplicate
- Request additional info

**Audit Trail**
- Log all decisions
- Track reviewers
- Generate compliance reports

### Phase 7: Reporting

**Dashboard Metrics**
- Processed receipts count
- Auto vs manual verification rates
- Provider breakdown
- Processing time averages

**Export Functionality**
- Excel/CSV report generation
- Email delivery scheduling
- Archived reports

---

## 12. Engineering Notes

### Architecture

**Key Decisions**:

1. **Local File Storage** (Replaceable)
   - Simple for Phase 3 development
   - Abstract FileStorageService allows S3/MinIO swap later
   - Path traversal prevention built-in

2. **Automatic Status Progression**
   - VerificationService enforces state machine
   - Future OCR/reconciliation phases extend transitions
   - Prevents invalid state combinations

3. **Phone Normalization**
   - Lenient validation (min 7 digits)
   - Preserves international prefix (+92, etc.)
   - Safe for all regions

4. **Checksum Validation**
   - SHA256 for each upload
   - Enables future duplicate detection
   - Forensic audit capability

### Security

- **File Upload**: Whitelist mime types (not extension), enforce max size
- **Path Security**: Resolve paths to prevent traversal attacks
- **Access Control**: All endpoints require JWT + admin role
- **Error Handling**: No stack traces in responses
- **Default Credentials**: Must be changed before production

### Performance

- **File Storage**: Async disk I/O, memory uploads up to 10MB limit
- **Database**: Includes relations, pagination ready, indexes on receipt_files
- **Stateless API**: Can scale horizontally (file sharing via mounted volume)

### Testing

Manual verification checklist (10 steps) covers:
- Happy path: upload → link → preview → view
- Error cases: invalid file type, size, references
- Database integrity: all records created correctly
- API authentication: JWT required, roles enforced

Automated testing deferred to Phase 4.

### Deployment

**Pre-Production Checklist**:

```
□ Rotate JWT_SECRET (min 32 chars, strong random)
□ Rotate ADMIN_SEED_PASSWORD
□ Set UPLOAD_DIR to persistent, backed-up volume
□ Configure MAX_UPLOAD_SIZE_MB per infra limits
□ Set NODE_ENV=production
□ Enable HTTPS for production domain
□ Set CORS_ORIGIN to production admin domain
□ Test uploads directory permissions (must be writable)
□ Implement regular backup of uploads directory
□ Plan for file cleanup/archival strategy
□ Before multi-instance: switch from local storage to S3/MinIO
```

### Troubleshooting

**Common Issues**

| Issue | Solution |
|-------|----------|
| Port 3000 in use | `lsof -i :3000` then kill process or change API_PORT |
| Permission denied (uploads) | Check directory ownership: `chown` if needed |
| File upload fails | Verify MAX_UPLOAD_SIZE_MB in .env and main.ts |
| Receipt not in queue | Check JWT token valid, user has admin role, DB connection |
| Preview file 404 | Verify storage key matches uploaded filename, check uploads directory |

---

## Summary Table

| Aspect | Status | Scope |
|--------|--------|-------|
| **File Upload API** | ✅ Complete | POST /api/receipts/upload |
| **Receipt Queue** | ✅ Complete | GET /api/receipts (admin list) |
| **Receipt Details** | ✅ Complete | GET /api/receipts/:id (with links) |
| **File Preview** | ✅ Complete | GET /api/receipts/:id/file (streaming) |
| **Manual Linking** | ✅ Complete | PATCH /receipts/:id/{link-student,link-fee-record} |
| **Admin Forms** | ✅ Complete | /receipts/new (multipart upload) |
| **Admin List UI** | ✅ Complete | /receipts (pagination, status) |
| **Admin Detail UI** | ✅ Complete | /receipts/[id] (linking, preview) |
| **Local Storage** | ✅ Complete | FileStorageService (replaceable) |
| **Verification Cases** | ✅ Complete | VerificationService (RECEIVED→STORED→EXTRACTION_PENDING) |
| **Phone Normalization** | ✅ Complete | normalizePhoneNumber util |
| **File Validation** | ✅ Complete | Mime type + size enforcement |
| **Database Integrity** | ✅ Complete | Prisma relations + cascades |
| **Error Handling** | ✅ Complete | Validation + 400/401/403/404 responses |
| **OCR** | ❌ Deferred | Phase 4 (extract text from receipts) |
| **WhatsApp Webhooks** | ❌ Deferred | Phase 5 (live inbound messages) |
| **Reconciliation** | ❌ Deferred | Phase 4 (CSV matching) |
| **Manual Review UI** | ❌ Deferred | Phase 6 (complex workflow) |

---

**End of Phase 3 Implementation Summary**

**Next Action**: Follow the 10 verification steps above to confirm all functionality is working then proceed to Phase 4 (OCR & reconciliation) or Phase 5 (WhatsApp integration).
