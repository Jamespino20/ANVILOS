/*
One-time Superadmin provisioner (run manually, never in seed/CI).
Creates/updates the SUPERADMIN login and prints the TOTP otpauth URL
so it can be scanned into an authenticator app.

Run: HELM_DATABASE_URL=<neon> npx tsx prisma/superadmin.ts
*/

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { createTotpSecret } from "../src/lib/totp";

const adapter = new PrismaPg({
  connectionString: process.env.HELM_DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const USERNAME = process.env.SUPERADMIN_USERNAME || "superadmin";
const PASSWORD: string = process.env.SUPERADMIN_PASSWORD as string;
if (!PASSWORD) {
  throw new Error("Set SUPERADMIN_PASSWORD env var (never commit it).");
}

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const secret = createTotpSecret();
  const user = await prisma.user.upsert({
    where: { username: USERNAME },
    update: {
      passwordHash,
      totpSecret: secret,
      totpEnabled: true,
      isActive: true,
      role: "SUPERADMIN",
    },
    create: {
      sellerName: "Super Admin",
      username: USERNAME,
      passwordHash,
      email: "admin@cwlhardware.local",
      role: "SUPERADMIN",
      totpSecret: secret,
      totpEnabled: true,
      isActive: true,
      registryDate: new Date(),
    },
  });
  const otpauth = `otpauth://totp/CWLHardware:${USERNAME}?secret=${secret}&issuer=CWLHardware&algorithm=SHA1&digits=6&period=30`;
  console.log("Superadmin ready:");
  console.log(`  username: ${USERNAME}`);
  console.log(`  password: ${PASSWORD}`);
  console.log(`  otpauth:  ${otpauth}`);
  console.log(`  user id:  ${user.id}`);
  console.log("Scan the otpauth URL into Google Authenticator, then log in.");
  console.log("Login will ask for password first, then the 6-digit code.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
