/* One-off login preflight: verifies stored hash matches provisioned password,
   flags TOTP state and rate-limit counter. No secrets printed. */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.HELM_DATABASE_URL! }),
});

async function main() {
  const probe = process.env.SUPERADMIN_PASSWORD;
  if (!probe) throw new Error("Set SUPERADMIN_PASSWORD env (never commit it).");
  const u = await prisma.user.findFirst({
    where: { username: process.env.SUPERADMIN_USERNAME || "superadmin" },
  });
  if (!u) throw new Error("superadmin row missing");
  const pwOk = await bcrypt.compare(probe, u.passwordHash);
  const legacyOk = u.oldPasswordHash
    ? await bcrypt.compare(probe, u.oldPasswordHash)
    : false;
  console.log("active:", u.isActive, "totpEnabled:", u.totpEnabled, "hasSecret:", !!u.totpSecret);
  console.log("current-hash matches provisioned password:", pwOk);
  console.log("legacy-hash matches provisioned password:", legacyOk);
  const rl = await prisma.rateLimit.findUnique({
    where: { id: `login:${(process.env.SUPERADMIN_USERNAME || "superadmin").toLowerCase()}` },
  });
  console.log("rate-limit record:", rl ? `${rl.attempts} attempts, resets ${rl.resetAt.toISOString()}` : "none");
  await prisma.$disconnect();
  if (!pwOk && !legacyOk) process.exitCode = 2;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
