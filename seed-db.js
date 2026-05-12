const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function seedDatabase() {
  try {
    console.log('🌱 Seeding database...');

    // Create admin role
    const role = await prisma.role.upsert({
      where: { name: 'admin' },
      update: {},
      create: {
        name: 'admin',
        description: 'Administrator with full access',
      },
    });
    console.log('✅ Admin role created/verified:', role.name);

    // Create admin user with pre-hashed password
    // Password: AdminPassword123! (bcrypt hash with cost 10)
    const user = await prisma.user.upsert({
      where: { email: 'admin@feesplatform.local' },
      update: {},
      create: {
        email: 'admin@feesplatform.local',
        fullName: 'Admin User',
        passwordHash: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcg7b3XeKeUxWdeS86E36gZvWFm',
        roleId: role.id,
        status: 'ACTIVE',
      },
    });
    console.log('✅ Admin user created/verified:', user.email);

    // Verify
    const userWithRole = await prisma.user.findUnique({
      where: { email: 'admin@feesplatform.local' },
      include: { role: true },
    });
    console.log('✅ User verified with role:', userWithRole?.role?.name);
    console.log('\n✨ Seed complete!');
    console.log('Login credentials:');
    console.log('  Email: admin@feesplatform.local');
    console.log('  Password: AdminPassword123!');
  } catch (error) {
    console.error('❌ Error seeding database:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedDatabase();
