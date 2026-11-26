/* One-off: migrate BirFormLine amount/taxRate → month1/2/3 + section.
 * Adds new columns, backfills MONTH_1 from AMOUNT, then `prisma db push`
 * drops the old columns per the updated schema. Safe to re-run. */
import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.HELM_DATABASE_URL! }),
});

async function main() {
  await prisma.$executeRaw(
    Prisma.sql`ALTER TABLE "bir_form_lines" ADD COLUMN IF NOT EXISTS "SECTION" TEXT DEFAULT 'EXPANDED'`,
  );
  await prisma.$executeRaw(
    Prisma.sql`ALTER TABLE "bir_form_lines" ADD COLUMN IF NOT EXISTS "MONTH_1" DECIMAL(12,2) DEFAULT 0`,
  );
  await prisma.$executeRaw(
    Prisma.sql`ALTER TABLE "bir_form_lines" ADD COLUMN IF NOT EXISTS "MONTH_2" DECIMAL(12,2) DEFAULT 0`,
  );
  await prisma.$executeRaw(
    Prisma.sql`ALTER TABLE "bir_form_lines" ADD COLUMN IF NOT EXISTS "MONTH_3" DECIMAL(12,2) DEFAULT 0`,
  );
  const moved = await prisma.$executeRaw(
    Prisma.sql`UPDATE "bir_form_lines" SET "MONTH_1" = "AMOUNT" WHERE "MONTH_1" = 0 AND "AMOUNT" <> 0`,
  );
  console.log(`Backfilled ${moved} line(s): AMOUNT -> MONTH_1. Now run prisma db push.`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
