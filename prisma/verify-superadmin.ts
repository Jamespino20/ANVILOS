/* One-off ABAC check for the provisioned superadmin (not part of seed). */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { evaluateAbac } from "../src/lib/abac";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.HELM_DATABASE_URL! }),
});

async function main() {
  const u = await prisma.user.findUnique({ where: { username: "superadmin" } });
  if (!u) throw new Error("superadmin row missing");
  console.log("row:", u.id, u.role, "active:", u.isActive, "totp:", !!u.totpSecret, u.totpEnabled);
  const s = { id: u.id, role: u.role, isActive: u.isActive, totpEnabled: u.totpEnabled, emailVerified: u.emailVerified };
  const cases = [
    ["approve", "bir-review"],
    ["view", "analytics"],
    ["view", "audit-log"],
    ["create", "users"],
    ["view", "finance"],
  ] as const;
  for (const [a, r] of cases) console.log(a, r, "=>", JSON.stringify(evaluateAbac(s, a, r)));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
