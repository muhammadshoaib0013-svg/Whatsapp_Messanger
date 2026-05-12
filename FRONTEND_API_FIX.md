# Frontend API Client Fix - Complete Guide

## ✅ FIXES APPLIED

### 1. **API Client (`src/lib/api.ts`)**
- ✅ Properly detects FormData vs JSON requests
- ✅ Only sets `Content-Type: application/json` for non-FormData requests
- ✅ Lets browser automatically set multipart/form-data boundary for uploads
- ✅ Authorization header applied to ALL requests (JSON and FormData)
- ✅ Comprehensive debug logging added

### 2. **Student Create (`pages/students/new.tsx`)**
- ✅ Added debug logging to verify token before submitting
- ✅ Logs form data for inspection
- ✅ Error logging on failure

### 3. **Receipt Upload (`pages/receipts/new.tsx`)**
- ✅ Added debug logging for file info before upload
- ✅ Logs FormData structure for inspection
- ✅ Error handling with detailed feedback
- ✅ Imported apiClient for token verification

---

## 🔍 HOW TO TEST

### Step 1: Start the API Server
```bash
cd apps/api
pnpm start
```

**Expected**: API running on `http://localhost:3005/api`

---

### Step 2: Start the Admin App
```bash
cd apps/admin
pnpm dev
```

**Expected**: App running on `http://localhost:3001`

---

### Step 3: Login
1. Go to `http://localhost:3001/login`
2. Use credentials:
   - Email: `admin@feesplatform.local`
   - Password: `AdminPassword123!`
3. Check browser console for logs `🔐 Token stored in localStorage`

**Expected**: Redirected to `/dashboard`

---

### Step 4: Test Student Creation
1. Navigate to Students → Add New Student
2. **BEFORE submitting**, open Browser DevTools (F12)
3. Go to **Console** tab
4. Fill in form:
   - Student Code: `S001`
   - Full Name: `Test Student`
   - Email: `test@example.com`
   - Phone: `+923001234567`
5. Click **Create Student**

**Console Output Should Show:**
```
📝 Creating student with data: {studentCode: "S001", ...}
🔑 Current token: EXISTS
📤 POST /students {
  isFormData: false,
  hasAuth: true,
  contentType: 'application/json',
  url: 'http://localhost:3005/api/students'
}
📥 Response: 200 OK
✅ Success: {status: 200}
```

**Expected**: Student created successfully, redirected to `/students` list

---

### Step 5: Test Receipt Upload
1. Navigate to Receipts → Upload New Receipt
2. **BEFORE uploading**, open Browser DevTools (F12)
3. Go to **Console** tab
4. Select a file (image or PDF)
5. Fill optional fields (student, fee record, etc.)
6. Click **Upload Receipt**

**Console Output Should Show:**
```
📤 Uploading receipt: {
  fileName: "image.jpg",
  fileSize: 524288,
  mimeType: "image/jpeg",
  data: {...},
  token: "EXISTS"
}
📤 POST /receipts/upload {
  isFormData: true,           ← KEY: Recognized as FormData
  hasAuth: true,              ← KEY: Auth header present
  contentType: '(browser-managed)',  ← KEY: No manual JSON header
  url: 'http://localhost:3005/api/receipts/upload'
}
📥 Response: 200 OK
✅ Success: {status: 200}
```

**Key Indicators:**
- ✅ `isFormData: true` = FormData properly detected
- ✅ `contentType: '(browser-managed)'` = Browser sets multipart/form-data
- ✅ `hasAuth: true` = Authorization header included
- ✅ `Response: 200` = Upload successful

**Expected**: Receipt uploaded, redirected to receipt details page

---

### Step 6: Verify Network Tab
1. In DevTools, go to **Network** tab
2. Create a student OR upload a receipt
3. Click on the request in Network tab
4. Go to **Headers** section
5. Look for:

#### For Student Create (JSON request):
```
POST /api/students HTTP/1.1
Authorization: Bearer eyJhbGc...
Content-Type: application/json

{"studentCode":"S001",...}
```

#### For Receipt Upload (FormData request):
```
POST /api/receipts/upload HTTP/1.1
Authorization: Bearer eyJhbGc...
Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryxxx

------WebKitFormBoundaryxxx
Content-Disposition: form-data; name="file"; filename="image.jpg"
Content-Type: image/jpeg

[binary data]
------WebKitFormBoundaryxxx
Content-Disposition: form-data; name="studentId"

student-id-value
------WebKitFormBoundaryxxx--
```

**Key Checks:**
- ✅ Authorization header present on BOTH requests
- ✅ JSON request has `Content-Type: application/json`
- ✅ FormData request has `Content-Type: multipart/form-data; boundary=...`
- ✅ Browser automatically set the boundary (not manual)

---

## 🐛 DEBUGGING ISSUES

### Issue: "Unauthorized" Error on Student/Receipt Creation

**Console Log Check:**
```
🔑 Current token: MISSING!   ← Token not found in localStorage
```

**Solution:**
1. Go back to login page
2. Login again
3. Check console for `🔐 Token stored in localStorage`
4. Retry the operation

---

### Issue: File Upload Fails with 400 Error

**Console Log Check:**
```
📤 POST /receipts/upload {
  isFormData: false,   ← WRONG! Should be true
  contentType: 'application/json',  ← WRONG! Should not be set
}
```

**Root Cause:** FormData not properly detected
**Solution:** Ensure `formData` instance is passed correctly

---

### Issue: Authorization Header Missing

**Console Log Check:**
```
🔑 Retrieved token: NO TOKEN   ← No token in localStorage
hasAuth: false                  ← Auth not added to headers
```

**Solution:**
1. Verify login was successful
2. Check `localStorage` in DevTools:
   - Open Console
   - Type: `localStorage.getItem('auth_token')`
   - Should return a JWT token

---

## 📝 CODE CHANGES SUMMARY

### `apps/admin/src/lib/api.ts`
```typescript
// FIXED: FormData detection
if (!isFormData) {
  headers['Content-Type'] = 'application/json';
}

// FIXED: Auth header on all requests
const token = apiClient.getToken();
if (token) {
  headers['Authorization'] = `Bearer ${token}`;
}

// ADDED: Debug logging
console.log(`📤 ${method} ${endpoint}`, {
  isFormData,
  hasAuth: !!token,
  contentType: headers['Content-Type'] || '(browser-managed)',
});
```

### `apps/admin/pages/students/new.tsx`
```typescript
// ADDED: Debug logging before submit
console.log('📝 Creating student with data:', form);
console.log('🔑 Current token:', apiClient.getToken() ? 'EXISTS' : 'MISSING!');
```

### `apps/admin/pages/receipts/new.tsx`
```typescript
// ADDED: Debug logging for upload
console.log('📤 Uploading receipt:', {
  fileName: file.name,
  fileSize: file.size,
  token: apiClient.getToken() ? 'EXISTS' : 'MISSING!',
});
```

---

## ✅ VERIFICATION CHECKLIST

- [ ] API running on port 3005
- [ ] Admin app running on port 3001
- [ ] Can login with admin credentials
- [ ] Token appears in localStorage after login
- [ ] Console shows debug logs for requests
- [ ] Student creation shows `isFormData: false, hasAuth: true, contentType: application/json`
- [ ] Receipt upload shows `isFormData: true, hasAuth: true, contentType: (browser-managed)`
- [ ] Both requests include Authorization header
- [ ] Network tab shows correct Content-Type headers
- [ ] No 401 Unauthorized errors
- [ ] Student can be created successfully
- [ ] Receipt can be uploaded successfully

---

## 🚀 IMPORTANT NOTES

1. **NEVER manually set** `Content-Type: multipart/form-data`
   - Browser automatically sets this with boundary
   - Manual setting breaks the request

2. **FormData detection works properly**
   - Checking `instanceof FormData` is reliable
   - Works in all modern browsers

3. **Token validation happens server-side**
   - Client sends token in Authorization header
   - Server (NestJS API) validates it via JwtAuthGuard
   - RolesGuard then checks if user has required role

4. **Debug logging is temporary**
   - Remove or disable in production
   - Currently helps identify issues

---

## 🎯 EXPECTED RESULTS

✅ **JSON Requests** (Students, Fee Records):
- Content-Type: application/json
- Authorization: Bearer <token>
- Body: JSON stringified

✅ **FormData Requests** (Receipt Upload):
- Content-Type: multipart/form-data; boundary=...
- Authorization: Bearer <token>
- Body: FormData (browser serializes)

✅ **No 401 Errors** (if token exists and is valid)

✅ **Operations Complete Successfully**
- Students can be created
- Receipts can be uploaded

---

**Last Updated**: March 21, 2026
**Status**: ✅ Complete
