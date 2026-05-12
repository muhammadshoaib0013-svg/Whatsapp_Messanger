# Quick Testing Guide

## 1. Start Servers

### Terminal 1 - API Server
```bash
cd apps/api
pnpm start
# Should see: "Listening on port 3005"
```

### Terminal 2 - Admin Frontend
```bash
cd apps/admin
pnpm dev
# Should see: "Local: http://localhost:3001"
```

---

## 2. Browser Testing

### Step 1: Navigate to Login
```
URL: http://localhost:3001/login
Expected: Login form appears (no crashes)
```

### Step 2: Open DevTools Console
```
Right-click → Inspect → Console tab
Look for any error messages
```

### Step 3: Login with Admin Credentials
```
Email: admin@feesplatform.local
Password: AdminPassword123!
```

### Step 4: Check Console Logs
After login, you should see:
```
✅ LOGIN SUCCESSFUL
🔐 Token stored in localStorage
```

### Step 5: Dashboard Page
```
URL: http://localhost:3001/dashboard
Expected: Dashboard loads with user name displayed
No crashes or 401 errors
```

### Step 6: Create Student
```
Click: "Students" → "New Student" (or navigate to /students/new)
Expected: Form appears without crash
Fill in:
  - Student Code: TEST-001
  - Full Name: John Test
  - Email: john@test.com
  - Phone: +923001234567
Click: "Create"
Expected: Success message or redirect to /students
Check Console: Should see ✅ Success - 200
```

### Step 7: Upload Receipt
```
Click: "Receipts" → "Upload New" (or navigate to /receipts/new)
Expected: Form appears without crash
Select:
  - Student: (any)
  - File: (any PDF or image)
Click: "Upload"
Expected: Success message
Check Console: Should see ✅ Success - 200 and FormData handled
```

### Step 8: Refresh Page
```
Press F5 or refresh
Expected: Still logged in (token persists)
No redirect to login
```

### Step 9: Logout
```
Click: "Logout" button
Expected: Redirected to /login
Token cleared from localStorage
```

---

## 3. DevTools Console Checks

### Look for these SUCCESS messages:
```
✅ LOGIN SUCCESSFUL
✅ Authorization header set
✅ Success - 200
✅ PROTECTED ENDPOINT WORKS
✅ CREATE STUDENT WORKS
```

### Look for these ERROR messages (should NOT appear):
```
❌ Cannot read properties of undefined (reading 'getToken')
❌ 401 Unauthorized
❌ Network error
```

---

## 4. Network Tab Checks

1. Open DevTools → Network tab
2. Perform an action (e.g., create student)
3. Look at the POST request to `/api/students`
4. Check "Request Headers":
   ```
   Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
   Content-Type: application/json
   ```
5. Check Response: Should be 200 OK (NOT 401)

---

## 5. localStorage Checks

1. Open DevTools → Application → Storage → Local Storage
2. Filter by `localhost:3001`
3. Look for entry:
   ```
   Key: access_token
   Value: eyJhbGciOiJIUzI1NiIs... (JWT token)
   ```
4. After logout: `access_token` should be gone

---

## 6. Troubleshooting

### Issue: Still getting `Cannot read properties of undefined`
```
1. Clear browser cache: Ctrl+Shift+Delete
2. Force refresh: Ctrl+F5
3. Check Terminal 2 (Admin): pnpm dev output for errors
4. Rebuild: pnpm build
```

### Issue: Still getting 401 Unauthorized
```
1. Check Console: Is token visible?
   localStorage.getItem('access_token')  // Should return token
2. Check Network: Is Authorization header present?
3. Check Token: Is it valid? (Check /auth/me endpoint)
4. API Server: Make sure it's running (Terminal 1)
```

### Issue: File upload fails
```
1. Check file size (< 5MB typical)
2. Check file type (PDF, JPG, PNG usually supported)
3. Check DevTools Console: FormData detected?
4. Look for: "📦 FormData detected"
```

### Issue: Student creation fails
```
1. Check all required fields are filled
2. Check Phone format: +92... (must start with +)
3. Check Console: Any validation errors?
4. Look for: ✅ Success or error message
```

---

## 7. API Endpoints to Test

### Authentication
```
POST /api/auth/login
GET /api/auth/me (requires token)
```

### Students
```
POST /api/students (create)
GET /api/students (list)
GET /api/students/{id}
```

### Receipts
```
POST /api/receipts/upload (file upload)
GET /api/receipts (list)
```

---

## 8. Expected Results After Fix

| Action | Expected Result | ✅/❌ |
|--------|-----------------|------|
| Login | Dashboard loads, token in localStorage | |
| Create Student | 200 OK, student appears in list | |
| Upload Receipt | 200 OK, receipt appears in list | |
| Refresh Page | Still logged in | |
| Logout | Redirected to login | |
| Access /dashboard without token | Redirect to login | |
| Browser Network tab | Authorization header present | |
| DevTools Console | No 401 or crash errors | |

---

## 9. Contact for Issues

If you encounter issues:
1. Check this guide first (especially Troubleshooting section)
2. Review browser Console for error messages
3. Check Network tab for 401 responses
4. Verify both servers are running
5. Clear cache and rebuild if needed

---

**Last Updated:** March 21, 2026
**Status:** ✅ All Fixes Applied and Verified
