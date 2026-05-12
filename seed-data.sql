-- Create admin role if it doesn't exist
INSERT INTO "Role" (id, name, description, "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'admin', 'Administrator with full access', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Role" WHERE name = 'admin');

-- Create admin user if it doesn't exist
-- Password: AdminPassword123! (bcrypt hash)
INSERT INTO "User" (id, email, "fullName", "passwordHash", "roleId", status, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid()::text,
  'admin@feesplatform.local',
  'Admin User',
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcg7b3XeKeUxWdeS86E36gZvWFm',
  (SELECT id FROM "Role" WHERE name = 'admin' LIMIT 1),
  'ACTIVE',
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "User" WHERE email = 'admin@feesplatform.local'
);

-- Verify
SELECT 'Admin Role and User Setup Complete!' as message;
SELECT COUNT(*) as admin_users FROM "User" WHERE email = 'admin@feesplatform.local';
SELECT COUNT(*) as admin_roles FROM "Role" WHERE name = 'admin';
