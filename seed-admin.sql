-- Create admin role if it doesn't exist
INSERT INTO "Role" (id, name, description, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid()::text,
  'admin',
  'Administrator with full access',
  NOW(),
  NOW()
)
ON CONFLICT (name) DO NOTHING;

-- Get the admin role ID
WITH admin_role AS (
  SELECT id FROM "Role" WHERE name = 'admin' LIMIT 1
)
-- Create admin user if it doesn't exist
INSERT INTO "User" (id, email, "fullName", "passwordHash", "roleId", status, "createdAt", "updatedAt")
SELECT
  gen_random_uuid()::text,
  'admin@feesplatform.local',
  'Admin User',
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcg7b3XeKeUxWdeS86E36gZvWFm', -- bcrypt hash of 'AdminPassword123!'
  admin_role.id,
  'ACTIVE',
  NOW(),
  NOW()
FROM admin_role
WHERE NOT EXISTS (
  SELECT 1 FROM "User" WHERE email = 'admin@feesplatform.local'
);

-- Create system settings if they don't exist
INSERT INTO "SystemSetting" (key, value, description, "createdAt", "updatedAt")
VALUES
  ('platform_name', 'Fee Receipt Verification Platform', 'Platform display name', NOW(), NOW()),
  ('platform_version', '1.0.0', 'Current platform version', NOW(), NOW())
ON CONFLICT (key) DO NOTHING;

SELECT 'Seed complete!' as message;
