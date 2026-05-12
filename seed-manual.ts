import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting manual seed...');

  try {
    // Create admin role
    let adminRole = await prisma.role.findUnique({
      where: { name: 'admin' },
    });

    if (!adminRole) {
      adminRole = await prisma.role.create({
        data: {
          name: 'admin',
          description: 'Administrator with full access',
        },
      });
      console.log('✅ Created admin role');
    } else {
      console.log('✓ Admin role already exists');
    }

    // Create admin user with hashed password
    // Password: AdminPassword123!
    // Hash: $2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcg7b3XeKeUxWdeS86E36gZvWFm
    const seedEmail = 'admin@feesplatform.local';
    
    let adminUser = await prisma.user.findUnique({
      where: { email: seedEmail },
    });

    if (!adminUser) {
      adminUser = await prisma.user.create({
        data: {
          email: seedEmail,
          fullName: 'Admin User',
          passwordHash: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcg7b3XeKeUxWdeS86E36gZvWFm',
          roleId: adminRole.id,
          status: 'ACTIVE',
        },
      });
      console.log(`✅ Created admin user: ${seedEmail}`);
      console.log('   Password: AdminPassword123!');
    } else {
      console.log(`✓ Admin user already exists: ${seedEmail}`);
    }

    // Verify the user has the role
    const userWithRole = await prisma.user.findUnique({
      where: { email: seedEmail },
      include: { role: true },
    });
    console.log('✓ User role:', userWithRole?.role?.name);

    console.log('✅ Seed complete!');
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
