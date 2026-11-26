/* One-off: verify role-permission decisions against live Neon rows. */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { evaluateAbac } from "../src/lib/abac";
import { parsePermissions } from "../src/lib/permissions";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.HELM_DATABASE_URL! }),
});

async function main() {
  for (const username of ["superadmin", "demo"]) {
    const u = await prisma.user.findUnique({
      where: { username },
      include: { accessRole: true },
    });
    if (!u?.accessRole) throw new Error(`${username} has no role`);
    const s = {
      id: u.id,
      role: u.role,
      isActive: u.isActive,
      totpEnabled: u.totpEnabled,
      emailVerified: u.emailVerified,
      permissions: parsePermissions(u.accessRole.permissions),
    };
    console.log(`== ${username} (${u.accessRole.name})`);
    const checks = [
      ["view", "bir-form"],
      ["approve", "bir-review"],
      ["view", "analytics"],
      ["view", "finance"],
      ["create", "pos"],
      ["delete", "users"],
    ] as const;
    for (const [a, r] of checks) console.log(`  ${a} ${r} =>`, JSON.stringify(evaluateAbac(s, a, r)));
  }
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
