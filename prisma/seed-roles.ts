/*
Seed default access roles (idempotent) + pin demo accounts to lanes.
Run: HELM_DATABASE_URL=<neon> npx tsx prisma/seed-roles.ts
*/
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DEFAULT_ROLE_PERMISSIONS } from "../src/lib/permissions";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.HELM_DATABASE_URL! }),
});

async function main() {
  for (const [name, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    await prisma.role.upsert({
      where: { name },
      update: { permissions: JSON.stringify(perms) },
      create: {
        name,
        permissions: JSON.stringify(perms),
        isSystem: true,
      },
    });
    console.log(`  ✓ Role: ${name}`);
  }

  // Pin accounts to lanes (enum stays as fallback either way)
  const pins: [string, string][] = [
    ["superadmin", "Superadmin"],
    ["demo", "Staff"],
  ];
  for (const [username, roleName] of pins) {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    const user = await prisma.user.findUnique({ where: { username } });
    if (role && user) {
      await prisma.user.update({ where: { id: user.id }, data: { roleId: role.id } });
      console.log(`  ✓ ${username} → ${roleName}`);
    } else {
      console.log(`  · skip ${username} (missing user or role)`);
    }
  }
  await prisma.$disconnect();
  console.log("Role seed complete.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
