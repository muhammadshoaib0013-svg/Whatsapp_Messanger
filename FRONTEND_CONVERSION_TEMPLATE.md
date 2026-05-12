# Production Page Conversion Template

This document provides a quick reference for converting existing pages to production-ready versions.

## Step-by-Step Conversion Pattern

### Step 1: Import Required Modules

```typescript
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { getStoredToken, api } from '../../src/lib/api';  // or specific API client
import { useToast } from '../../src/context/ToastContext';
import { useForm } from '../../src/hooks/useForm';
import {
  Button,
  Input,
  TextArea,
  FormGroup,
  Card,
  Container,
  Alert,
  LoadingSpinner,
  Badge,
} from '../../src/components/UI';
```

---

### Step 2: Setup Component Structure

```typescript
interface FormData {
  field1: string;
  field2: string;
  // ... add all form fields
}

export default function PageName() {
  const router = useRouter();
  const { showToast } = useToast();
  const [error, setError] = useState('');
  
  // Check auth on mount
  useEffect(() => {
    if (!router.isReady) return;
    
    if (!getStoredToken()) {
      router.push('/login');
      return;
    }
    
    // Load initial data if needed
    loadData();
  }, [router.isReady]);
  
  return (
    <div style={{ /* styling */ }}>
      {/* Page content */}
    </div>
  );
}
```

---

### Step 3: Form Pages (Create/Edit)

```typescript
// Setup form hook
const { 
  values, 
  errors, 
  isSubmitting, 
  handleChange, 
  handleBlur, 
  handleSubmit, 
  reset 
} = useForm<FormData>(
  {
    field1: '',
    field2: '',
  },
  async (formData) => {
    setError('');
    
    try {
      // Validate required fields
      const fieldErrors: { [key: string]: string } = {};
      
      if (!formData.field1.trim()) {
        fieldErrors.field1 = 'Field 1 is required';
      }
      
      if (Object.keys(fieldErrors).length > 0) {
        Object.entries(fieldErrors).forEach(([field, error]) => {
          showToast(`${field}: ${error}`, 'warning', 5000);
        });
        throw new Error('Please fix validation errors');
      }
      
      // API call
      await api.post('/endpoint', formData);
      
      // Success handling
      showToast('Created successfully!', 'success', 3000);
      reset();
      router.push('/list-page');
    } catch (err: any) {
      const errorMessage = err?.message || 'Operation failed';
      setError(errorMessage);
      showToast(errorMessage, 'error', 5000);
      throw err;
    }
  }
);

// Render form
return (
  <form onSubmit={handleSubmit}>
    <FormGroup label="Field 1" required error={errors.field1}>
      <Input
        name="field1"
        value={values.field1}
        onChange={handleChange}
        onBlur={handleBlur}
        disabled={isSubmitting}
        error={errors.field1}
      />
    </FormGroup>
    
    <Button 
      type="submit" 
      disabled={isSubmitting} 
      loading={isSubmitting}
    >
      Submit
    </Button>
  </form>
);
```

---

### Step 4: List Pages

```typescript
interface Item {
  id: string;
  name: string;
  // ... fields
}

const [items, setItems] = useState<Item[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState('');
const [deleting, setDeleting] = useState<string | null>(null);

// Load data
const loadItems = async () => {
  try {
    setLoading(true);
    setError('');
    const data = await api.get('/endpoint');
    setItems(Array.isArray(data) ? data : data?.data || []);
    showToast('Loaded successfully', 'success', 2000);
  } catch (err: any) {
    const errorMsg = err?.message || 'Failed to load';
    setError(errorMsg);
    showToast(errorMsg, 'error', 5000);
  } finally {
    setLoading(false);
  }
};

// Delete item
const handleDelete = async (id: string, name: string) => {
  if (!confirm(`Delete "${name}"?`)) return;
  
  try {
    setDeleting(id);
    await api.delete(`/endpoint/${id}`);
    setItems(prev => prev.filter(i => i.id !== id));
    showToast(`"${name}" deleted successfully`, 'success', 3000);
  } catch (err: any) {
    showToast(err?.message || 'Delete failed', 'error', 5000);
  } finally {
    setDeleting(null);
  }
};

// Render list
return (
  <>
    {loading && <LoadingSpinner size="large" />}
    
    {items.length === 0 ? (
      <Card>
        <div style={{ textAlign: 'center' }}>
          <p>No items found</p>
        </div>
      </Card>
    ) : (
      <div style={{ display: 'grid', gap: '1rem' }}>
        {items.map(item => (
          <Card key={item.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>{item.name}</div>
              <div>
                <Link href={`/path/${item.id}/edit`}>
                  <Button variant="secondary">Edit</Button>
                </Link>
                <Button
                  variant="danger"
                  disabled={deleting !== null}
                  loading={deleting === item.id}
                  onClick={() => handleDelete(item.id, item.name)}
                >
                  Delete
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    )}
  </>
);
```

---

### Step 5: Page Layout Structure

```typescript
return (
  <div style={{
    minHeight: '100vh',
    backgroundColor: '#f9fafb',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    paddingTop: '1rem',
    paddingBottom: '2rem',
  }}>
    {/* Header with navigation */}
    <div style={{
      backgroundColor: 'white',
      borderBottom: '1px solid #e5e7eb',
      padding: '1rem',
      marginBottom: '2rem',
    }}>
      <Container>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <h1 style={{
            margin: 0,
            fontSize: '1.5rem',
            fontWeight: 'bold',
            color: '#1f2937',
          }}>
            Page Title
          </h1>
          <Link href="/path">
            <Button>Action</Button>
          </Link>
        </div>
      </Container>
    </div>

    {/* Main content */}
    <Container>
      {error && (
        <Alert
          type="error"
          message={error}
          onClose={() => setError('')}
        />
      )}
      
      {/* Page content here */}
    </Container>
  </div>
);
```

---

## Toast Notification Patterns

### Success After Create
```typescript
showToast('Item created successfully!', 'success', 3000);
router.push('/items');
```

### Error Handling
```typescript
try {
  await api.post('/endpoint', data);
} catch (err: any) {
  const message = err?.message || 'Operation failed';
  showToast(message, 'error', 5000);
}
```

### Validation Warnings
```typescript
Object.entries(fieldErrors).forEach(([field, error]) => {
  showToast(`${field}: ${error}`, 'warning', 5000);
});
```

### Loading Feedback
```typescript
showToast('Loading data...', 'info', 2000);
```

---

## Form Validation Patterns

### Basic Required Validation
```typescript
if (!formData.field.trim()) {
  fieldErrors.field = 'This field is required';
}
```

### Email Validation
```typescript
if (formData.email && !formData.email.includes('@')) {
  fieldErrors.email = 'Please enter a valid email';
}
```

### Number Validation
```typescript
if (isNaN(parseFloat(formData.amount)) || parseFloat(formData.amount) <= 0) {
  fieldErrors.amount = 'Amount must be a positive number';
}
```

### Select/Dropdown Validation
```typescript
if (!formData.selectId.trim()) {
  fieldErrors.selectId = 'Please select an option';
}
```

---

## File Upload Patterns

```typescript
const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

  // Size validation
  if (file.size > 10 * 1024 * 1024) {
    showToast('File too large (max 10MB)', 'error');
    return;
  }

  // Type validation
  const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
  if (!allowedTypes.includes(file.type)) {
    showToast('Invalid file type', 'error');
    return;
  }

  setSelectedFile(file);
  showToast(`File selected: ${file.name}`, 'success', 2000);
};

// Upload with FormData
const uploadFormData = new FormData();
uploadFormData.append('file', selectedFile);
uploadFormData.append('field1', values.field1);
await api.postForm('/endpoint/upload', uploadFormData);
```

---

## Common Styling Patterns

### Header Section
```typescript
<div style={{
  backgroundColor: 'white',
  borderBottom: '1px solid #e5e7eb',
  padding: '1rem',
  marginBottom: '2rem',
}}>
  <Container>
    {/* Header content */}
  </Container>
</div>
```

### Grid Layout
```typescript
<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '1rem',
}}>
  {/* Grid items */}
</div>
```

### Summary Cards
```typescript
<Card style={{ backgroundColor: '#f0fdf4', borderTop: '3px solid #22c55e' }}>
  <div style={{ color: '#6b7280' }}>Label</div>
  <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#22c55e', marginTop: '0.5rem' }}>
    Value
  </div>
</Card>
```

### Form Actions
```typescript
<div style={{
  display: 'flex',
  gap: '1rem',
  marginTop: '2rem',
  paddingTop: '1rem',
  borderTop: '1px solid #e5e7eb',
}}>
  <Button type="submit" variant="primary" style={{ flex: 1 }}>
    Submit
  </Button>
  <Button type="button" variant="secondary" style={{ flex: 1 }}>
    Cancel
  </Button>
</div>
```

---

## Error State Handling

### API Error
```typescript
try {
  await api.call();
} catch (err: any) {
  showToast(err?.message || 'Operation failed', 'error', 5000);
}
```

### Network Error
```typescript
try {
  await api.call();
} catch (err: any) {
  if (err?.statusCode === 0) {
    showToast('Network error - check your connection', 'error');
  }
}
```

### Unauthorized
```typescript
try {
  await api.call();
} catch (err: any) {
  if (err?.statusCode === 401) {
    router.push('/login');
  }
}
```

---

## Quick Checklist for Converting Pages

- [ ] Import all necessary hooks and components
- [ ] Add useRouter and useToast hooks
- [ ] Check authentication on mount
- [ ] Add error state handling
- [ ] Implement form validation if form page
- [ ] Add loading states
- [ ] Add Toast notifications (success, error, info)
- [ ] Disable buttons during submission
- [ ] Add pro tips or info sections
- [ ] Test responsive design
- [ ] Test error scenarios
- [ ] Verify no console.log statements remain
- [ ] Test on mobile devices

---

## Testing Checklist

```typescript
// Test form validation
✓ Missing required field shows error
✓ Invalid email rejected
✓ Negative numbers rejected
✓ Empty selection shows error

// Test API integration
✓ Successful submission shows toast
✓ Failed submission shows error toast
✓ Loading state active during request
✓ Button disabled during submission

// Test error handling
✓ Network error handled
✓ Invalid response handled
✓ Server error (500) handled
✓ Unauthorized (401) redirects to login

// Test UX
✓ Loading spinner appears
✓ Toast messages readable
✓ Button cursor changes
✓ Form resets after success
✓ Works on mobile (320px+)
✓ Works on tablet (768px+)
✓ Works on desktop (1024px+)
```

---

## Common Issues and Solutions

### Issue: Toast notifications not showing
**Solution:** Ensure ToastProvider wraps the component in _app.tsx

### Issue: Form not validating
**Solution:** Check error state is properly set and displayed in FormGroup

### Issue: Loading state not working
**Solution:** Verify isSubmitting state is passed to both Button and form inputs

### Issue: API calls failing
**Solution:** Check authentication token is present, verify API endpoints are correct

### Issue: Not responsive on mobile
**Solution:** Use responsive grid layouts, test with browser dev tools

---

**Version:** 1.0
**Last Updated:** 2024
