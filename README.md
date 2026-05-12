# Fee Receipt Verification Platform - Phase 1

## Overview
This platform receives student fee payment receipts from WhatsApp, extracts transaction details, and verifies payments using a multi-source approach including OCR, CSV reconciliation, and manual review.

## Architecture
- **Backend**: NestJS + TypeScript
- **Admin Panel**: Next.js + TypeScript
- **Database**: PostgreSQL
- **Queue**: Redis + BullMQ
- **ORM**: Prisma
- **Storage**: Local/MinIO (configurable)

## Project Structure
```
├── apps/
│   ├── api/                 # NestJS backend
│   ├── admin/               # Next.js admin panel
│   └── worker/              # BullMQ worker (scaffold)
├── services/
│   └── ocr-service/         # Python FastAPI OCR service (future)
├── packages/
│   ├── shared-types/        # Shared TypeScript types
│   ├── shared-config/       # Shared configuration
│   └── provider-contracts/  # Provider integration contracts
├── prisma/                  # Database schema and migrations
└── docs/                    # Documentation
```

## Business Workflow
1. Student sends receipt via WhatsApp
2. System stores inbound message metadata
3. System stores uploaded media record
4. OCR service extracts transaction details (Phase 2)
5. System creates verification case
6. System attempts CSV reconciliation
7. Auto-verification if high confidence match
8. Manual review queue for low confidence cases
9. Final verification result stored

## Core Entities
- **User**: Admin users with roles
- **Student**: Student records with contacts
- **FeeRecord**: Expected fee invoices
- **InboundMessage**: WhatsApp message metadata
- **ReceiptFile**: Uploaded receipt files
- **ReceiptExtraction**: OCR extraction results (future)
- **VerificationCase**: Main verification workflow record
- **VerificationMatch**: Reconciliation match scores
- **PaymentStatementImport**: CSV import batches
- **PaymentStatementRow**: Normalized statement rows
- **ManualReviewAction**: Audit trail for manual decisions
- **AuditLog**: System audit trail

## Verification Sources
- **OCR_RULES**: Extracted from receipt via OCR (Phase 2)
- **CSV_RECONCILIATION**: Matched against imported statements
- **MANUAL_REVIEW**: Manually verified by admin
- **PROVIDER_API_FUTURE**: Direct API verification (Phase 2+)

## Status Lifecycle
Verification cases progress through:
- RECEIVED → STORED → EXTRACTION_PENDING → EXTRACTION_COMPLETE
- → RECONCILIATION_PENDING → AUTO_VERIFIED or MANUAL_REVIEW_REQUIRED
- → MANUALLY_VERIFIED or REJECTED

## Matching Rules
- Transaction ID exact match (highest weight)
- Amount match
- Date proximity (±3 days)
- Payer phone/account match
- Fuzzy matching for partial data

## Security
- JWT authentication for admin users
- RBAC-ready role system
- Input validation with class-validator
- Request logging and audit trails
- File type and size validation
- No hardcoded secrets

## Phase 1 Scope
✅ Project structure and folder setup
✅ Prisma schema with all entities
✅ Provider contract interfaces (no implementation)
✅ Domain enums and constants
✅ Base DTO structures
✅ NestJS module scaffolds
✅ Admin panel page structure
✅ Documentation markdown files
✅ README with setup instructions

## Deferred to Phase 2+
❌ Real WhatsApp webhook integration
❌ OCR engine implementation
❌ Receipt parsing logic
❌ Provider API integrations
❌ Background queue processing
❌ Production deployment
❌ Advanced UI components
❌ Campaign messaging
❌ Real-time notifications

## Local Development Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 13+
- Redis 6+ (for queues)
- pnpm (recommended)

### Installation
```bash
# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env
# Edit .env with your database URL and secrets

# Generate Prisma client
pnpm prisma generate

# Run database migrations
pnpm prisma migrate dev

# Seed initial data
pnpm prisma db seed

# Start development servers
pnpm dev:api
pnpm dev:admin
```

### Environment Variables
```env
DATABASE_URL="postgresql://user:password@localhost:5432/fees_db"
JWT_SECRET="your-jwt-secret-here"
REDIS_URL="redis://localhost:6379"
STORAGE_PATH="./uploads"
```

### Available Scripts
- `pnpm dev:api` - Start NestJS API server
- `pnpm dev:admin` - Start Next.js admin panel
- `pnpm build:api` - Build API for production
- `pnpm build:admin` - Build admin panel for production
- `pnpm prisma:studio` - Open Prisma Studio
- `pnpm prisma:migrate` - Run database migrations
- `pnpm test` - Run tests (when implemented)

## API Routes (Phase 1 Scaffold)
- `POST /auth/login` - User authentication
- `GET /students` - List students
- `POST /students` - Create student
- `GET /verification-cases` - List verification cases
- `POST /verification-cases/:id/review` - Manual review action
- `POST /reconciliation/import` - Import payment statement
- `GET /reports/verification-summary` - Basic reports

## Database Indexes
Critical indexes added for:
- Student phone numbers
- Transaction IDs
- Verification status
- Provider types
- Payment dates
- Import batch IDs

## Validation Rules
- Phone numbers: Normalized to international format
- Transaction IDs: Alphanumeric, 6-20 chars
- Amounts: Positive decimals, max 999999.99
- File uploads: Max 10MB, allowed types: PDF, JPG, PNG
- Dates: ISO format validation

## Audit Logging
All sensitive operations logged:
- User authentication
- Verification decisions
- Statement imports
- Entity CRUD operations
- Status changes

## Future Provider Integrations
Phase 1 defines contracts for:
- Easypaisa API
- JazzCash API
- Bank statement processing
- Custom provider connectors

Contracts are interface-only, implementations deferred to Phase 2.