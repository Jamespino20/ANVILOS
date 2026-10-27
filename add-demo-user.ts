import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.HELM_DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const existing = await prisma.user.findFirst({ where: { username: "demo" } });
  if (existing) {
    console.log("Demo user already exists: demo / demo123");
    return;
  }
  await prisma.user.create({
    data: {
      sellerName: "Demo User",
      username: "demo",
      passwordHash:
        "$2b$10$pboOFc87maQDs9WjerwPj.ox3uPNwpQAYUyBIYuYBFUHPc13fTvu2",
      role: "STAFF",
      isActive: true,
      registryDate: new Date(),
    },
  });
  console.log("Demo user created: demo / demo123");
  await prisma.$disconnect();
}

main();
