# Production Deployment Guide

## ✅ PRODUCTION-READY CHANGES IMPLEMENTED

### 1. **Global Exception Handling**
- ✅ Created `GlobalExceptionFilter` - Centralized error handling
- ✅ Standard error response format:
  ```json
  {
    "statusCode": 400,
    "message": "Error description",
    "error": "BadRequestException",
    "timestamp": "2026-03-22T10:30:00.000Z",
    "path": "GET /api/endpoint"
  }
  ```
- ✅ Production-safe: No stack traces in production mode
- ✅ Full debugging in development mode

### 2. **Security Enhancements**

#### Helmet
- 🔒 HTTP Header Protection
- CSP (Content Security Policy) enabled
- Frame busting (X-Frame-Options)
- XSS Protection
- No Sniff (X-Content-Type-Options)
- Referrer Policy strict

#### Rate Limiting
- ⏱️ 100 requests per minute per IP
- Automatic blocking with 429 Too Many Requests
- Memory-based tracking
- Production mode only

#### CORS
- **Development**: Allow all origins (`*`)
- **Production**: Restricted to configured origins
- Configurable via `CORS_ORIGINS` environment variable

#### File Upload Protection
- 📁 File Type Validation (MIME & Extension)
- 📊 File Size Limits (10MB default, configurable)
- Allowed types: JPEG, PNG, GIF, PDF
- Automatic rejection of invalid files

### 3. **Logging System**
- ✅ Replaced `console.log` with NestJS Logger
- ✅ LoggingInterceptor for request/response tracking
- ✅ Debug logs in development only
- ✅ Error logging with full stack in development
- ✅ Minimal error logging in production

### 4. **Environment Configuration**
- ✅ ConfigService for all environment variables
- ✅ No hardcoded URLs or secrets
- ✅ Production-specific settings
- ✅ Secure defaults

### 5. **Validation**
- ✅ Global ValidationPipe with:
  - Whitelist enabled (only defined fields)
  - Forbid non-whitelisted fields
  - Automatic type transformation
  - Property validation via DTOs

---

## 🚀 DEPLOYMENT CHECKLIST

### Before Production Deployment

- [ ] **Environment Variables**
  - [ ] Set `NODE_ENV=production`
  - [ ] Update `JWT_SECRET` to secure random 32+ chars
  - [ ] Update `CORS_ORIGINS` to production domain
  - [ ] Update `DATABASE_URL` to production database
  - [ ] Set `LOG_LEVEL=error`

- [ ] **Security**
  - [ ] Enable HTTPS/TLS
  - [ ] Update database credentials
  - [ ] Rotate JWT secrets regularly
  - [ ] Enable database backups

- [ ] **File Uploads**
  - [ ] Create persistent uploads directory
  - [ ] Set up CDN for static files (optional)
  - [ ] Configure file cleanup policies

- [ ] **Logging**
  - [ ] Set up centralized logging (e.g., ELK, Loki)
  - [ ] Monitor error rates
  - [ ] Set up alerts for critical errors

- [ ] **Monitoring**
  - [ ] Set up health check endpoint `/api/health`
  - [ ] Configure APM (Application Performance Monitoring)
  - [ ] Set up error tracking (e.g., Sentry)

---

## 📝 ENVIRONMENT VARIABLES

### Production `.env`

```env
NODE_ENV=production
API_PORT=3005
API_PREFIX=api
CORS_ORIGINS=https://yourdomain.com
DATABASE_URL=postgresql://user:password@prod-db:5432/fee_receipt_verification
JWT_SECRET=your_secure_32_character_secret_here_minimum
JWT_EXPIRES_IN=3600
NEXT_PUBLIC_API_BASE_URL=https://api.yourdomain.com
MAX_UPLOAD_SIZE_MB=10
LOG_LEVEL=error
RATE_LIMIT_MAX_REQUESTS=50
```

### Development `.env`

```env
NODE_ENV=development
API_PORT=3005
API_PREFIX=api
CORS_ORIGINS=http://localhost:3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fee_receipt_verification
JWT_SECRET=dev_jwt_secret_change_in_production_min_32_chars
JWT_EXPIRES_IN=3600
NEXT_PUBLIC_API_BASE_URL=http://localhost:3005/api
MAX_UPLOAD_SIZE_MB=10
LOG_LEVEL=debug
RATE_LIMIT_MAX_REQUESTS=100
```

---

## 🔍 TESTING PRODUCTION SETUP

### Step 1: Build Production Image
```bash
docker build -t fees-api:latest .
```

### Step 2: Run Production Container
```bash
docker run \
  -e NODE_ENV=production \
  -e JWT_SECRET=your_secure_secret \
  -e DATABASE_URL=postgresql://... \
  -e CORS_ORIGINS=https://yourdomain.com \
  -p 3005:3005 \
  fees-api:latest
```

### Step 3: Health Check
```bash
curl http://localhost:3005/api/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2026-03-22T10:30:00.000Z"
}
```

### Step 4: Test Error Handling
```bash
curl -X GET http://localhost:3005/api/nonexistent
```

Expected response (404):
```json
{
  "statusCode": 404,
  "message": "Cannot GET /api/nonexistent",
  "error": "NotFoundException",
  "timestamp": "2026-03-22T10:30:00.000Z",
  "path": "GET /api/nonexistent"
}
```

### Step 5: Test File Upload Validation
```bash
# Try uploading invalid file type
curl -X POST http://localhost:3005/api/receipts/upload \
  -H "Authorization: Bearer TOKEN" \
  -F "file=@test.exe"
```

Expected response (400):
```json
{
  "statusCode": 400,
  "message": "File type application/x-msdownload not allowed. Allowed types: image/jpeg, image/png, image/gif, application/pdf",
  "error": "BadRequestException"
}
```

### Step 6: Test Rate Limiting (Production Only)
```bash
# Make 101 requests rapidly
for i in {1..101}; do
  curl http://localhost:3005/api/health
done
```

After 100 requests, should receive 429:
```json
{
  "statusCode": 429,
  "message": "Too many requests, please try again later",
  "error": "HttpException"
}
```

---

## 📊 MONITORING & LOGGING

### Log Levels
- **development**: `debug` - All logs shown
- **production**: `error` - Only errors logged

### Key Logs

#### Startup Logs (Production)
```
[19:30:45.123] LOG [NestFactory] Starting Nest application...
[19:30:45.456] LOG 🔒 Helmet security headers enabled
[19:30:45.789] LOG 🔓 CORS configured for: production
[19:30:45.901] LOG ⏱️  Rate limiting enabled (100 requests/minute per IP)
[19:30:46.012] LOG ✨ API Server started on http://localhost:3005
```

#### Request/Error Logs
```
[19:30:50.123] ERROR [GlobalExceptionFilter] [400] POST /api/students - Invalid DTO
[19:31:00.456] WARN [RateLimitGuard] Rate limit exceeded for IP: 192.168.1.1
[19:31:10.789] ERROR 500 POST /api/receipts/upload - Internal server error
```

### External Logging Integration

#### Sentry (Error Tracking)
```bash
npm install @sentry/node @sentry/integrations
```

```typescript
// main.ts
import * as Sentry from '@sentry/node';

if (process.env.NODE_ENV === 'production') {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
  });
}
```

#### ELK Stack (Centralized Logging)
```bash
npm install @nestjs/common winston winston-elasticsearch
```

---

## 🐛 TROUBLESHOOTING

### Issue: "CORS error in production"
**Solution**: Verify `CORS_ORIGINS` environment variable matches frontend domain
```bash
CORS_ORIGINS=https://yourdomain.com
```

### Issue: "File upload fails"
**Solution**: Check file MIME type and size
```bash
# Max size: 10MB (configurable via MAX_UPLOAD_SIZE_MB)
# Allowed types: image/jpeg, image/png, image/gif, application/pdf
```

### Issue: "Rate limiting blocks legitimate users"
**Solution**: Increase limit or implement API key allowlist
```bash
RATE_LIMIT_MAX_REQUESTS=200  # Increase if needed
```

### Issue: "Database connection fails"
**Solution**: Verify DATABASE_URL and network connectivity
```bash
# Test connection
psql $DATABASE_URL -c "SELECT 1;"
```

---

## ✅ VERIFICATION CHECKLIST

- [ ] ✅ Global exception filter active
- [ ] ✅ Helmet security headers enabled
- [ ] ✅ CORS restricted to production origins
- [ ] ✅ Rate limiting working (429 after 100 requests)
- [ ] ✅ File upload validation active
- [ ] ✅ Logging suppressed (errors only in production)
- [ ] ✅ All environment variables configured
- [ ] ✅ Database backups enabled
- [ ] ✅ HTTPS/TLS configured
- [ ] ✅ Health check endpoint working

---

## 📞 SUPPORT

For production deployment support, check:
1. Health endpoint: `/api/health`
2. Error logs: Check application logs
3. Security: Review security headers via: `curl -I http://localhost:3005/api/health`

---

**Last Updated**: March 22, 2026
**Status**: ✅ Production Ready
