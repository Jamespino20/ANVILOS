/*
App Name: CWL Hardware
App Client: CWL Hardware (HELM demo)
Author: James Bryant D. Espino
Last Update Date: Oct 27, 2026

Mock-data seed for HELM hackathon demo.
Seeds suppliers, products, buyers, and original SaleWalkIn transactions
so the RMA/warranty intake agent has receipts to reference.

Run: DATABASE_URL=<neon> npx tsx prisma/seed.ts
*/

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const SUPPLIERS = [
  {
    supplierName: "Ace Hardware Supply",
    contactName: "Reyes Trading",
    contactNumber: "0917-123-4567",
    email: "sales@acehardware.ph",
    address: "Quezon City, Metro Manila",
    tin: "123-456-789-000",
  },
  {
    supplierName: "Builders Depot",
    contactName: "Santos Construction Supply",
    contactNumber: "0918-234-5678",
    email: "orders@buildersdepot.ph",
    address: "Cebu City, Cebu",
    tin: "234-567-890-000",
  },
  {
    supplierName: "Metro Electrical",
    contactName: "Lim Trading",
    contactNumber: "0919-345-6789",
    email: "supply@metroelectrical.ph",
    address: "Makati City, Metro Manila",
    tin: "345-678-901-000",
  },
];

const PRODUCTS = [
  {
    productName: "Claw Hammer 16oz",
    category: "Tools",
    supplierName: "Ace Hardware Supply",
    unitPrice: 180.00,
    sellingPrice: 349.00,
    quantity: 45,
    minThreshold: 10,
  },
  {
    productName: "Philips Screwdriver Set",
    category: "Tools",
    supplierName: "Ace Hardware Supply",
    unitPrice: 120.00,
    sellingPrice: 249.00,
    quantity: 30,
    minThreshold: 5,
  },
  {
    productName: "PVC Pipe 1/2in x 10ft",
    category: "Plumbing",
    supplierName: "Builders Depot",
    unitPrice: 95.00,
    sellingPrice: 180.00,
    quantity: 100,
    minThreshold: 20,
  },
  {
    productName: "Electrical Tape Roll",
    category: "Electrical",
    supplierName: "Ace Hardware Supply",
    unitPrice: 40.00,
    sellingPrice: 85.00,
    quantity: 120,
    minThreshold: 30,
  },
  {
    productName: "Paint Brush 2in",
    category: "Paint",
    supplierName: "Builders Depot",
    unitPrice: 75.00,
    sellingPrice: 150.00,
    quantity: 60,
    minThreshold: 15,
  },
  {
    productName: "Door Knob Brass",
    category: "Hardware",
    supplierName: "Ace Hardware Supply",
    unitPrice: 420.00,
    sellingPrice: 850.00,
    quantity: 25,
    minThreshold: 5,
  },
  {
    productName: "Water Faucet Chrome",
    category: "Plumbing",
    supplierName: "Builders Depot",
    unitPrice: 650.00,
    sellingPrice: 1200.00,
    quantity: 18,
    minThreshold: 5,
  },
  {
    productName: "Circuit Breaker 20A",
    category: "Electrical",
    supplierName: "Metro Electrical",
    unitPrice: 320.00,
    sellingPrice: 650.00,
    quantity: 40,
    minThreshold: 10,
  },
];

const BUYERS = [
  {
    name: "Juan Dela Cruz",
    email: "juan.dcruz@gmail.com",
    phone: "0917-111-2222",
    address: "123 Mabini St, Manila",
    creditBalance: 0,
    totalOrders: 3,
    totalSpent: 5200.00,
  },
  {
    name: "Maria Santos",
    email: "maria.santos@yahoo.com",
    phone: "0918-333-4444",
    address: "456 Rizal Ave, Quezon City",
    creditBalance: 0,
    totalOrders: 5,
    totalSpent: 8900.00,
  },
];

// Original SaleWalkIn transactions (so returns have receipts to reference)
const ORIGINAL_SALES = [
  {
    receiptNumber: 1001,
    buyerName: "Juan Dela Cruz",
    grandTotal: 698.00,
    items: [
      { productName: "Claw Hammer 16oz", quantity: 2, unitPrice: 349.00 },
    ],
  },
  {
    receiptNumber: 1002,
    buyerName: "Maria Santos",
    grandTotal: 2050.00,
    items: [
      { productName: "Water Faucet Chrome", quantity: 1, unitPrice: 1200.00 },
      { productName: "PVC Pipe 1/2in x 10ft", quantity: 3, unitPrice: 180.00 },
      { productName: "Electrical Tape Roll", quantity: 2, unitPrice: 85.00 },
    ],
  },
  {
    receiptNumber: 1003,
    buyerName: "Juan Dela Cruz",
    grandTotal: 1000.00,
    items: [
      { productName: "Door Knob Brass", quantity: 1, unitPrice: 850.00 },
      { productName: "Paint Brush 2in", quantity: 1, unitPrice: 150.00 },
    ],
  },
];

async function main() {
  console.log("🌱 Seeding HELM mock data (Neon PostgreSQL)...");

  // Create users (STAFF role for agent + demo user for hackathon demo)
  const demoHash = "$2b$10$pboOFc87maQDs9WjerwPj.ox3uPNwpQAYUyBIYuYBFUHPc13fTvu2";
  const users = [
    {
      sellerName: "Maria Santos",
      username: "msantos",
      passwordHash: "demo-hash",
      role: "STAFF",
      isActive: true,
      registryDate: new Date(),
    },
    {
      sellerName: "Demo User",
      username: "demo",
      passwordHash: demoHash,
      role: "STAFF",
      isActive: true,
      registryDate: new Date(),
    },
  ];
  const userMap = new Map<string, number>();
  for (const u of users) {
    const created = await prisma.user.create({
      data: {
        sellerName: u.sellerName,
        username: u.username,
        passwordHash: u.passwordHash,
        role: u.role as any,
        isActive: u.isActive,
        registryDate: u.registryDate,
      },
    });
    userMap.set(created.username, created.id);
  }
  console.log(`  ✓ Users: ${users.length}`);
  const user = userMap.get("demo")!;
  console.log(`  ✓ Demo user: demo / demo123 (STAFF)`);

  // Create suppliers
  const supplierMap = new Map<string, number>();
  for (const s of SUPPLIERS) {
    const created = await prisma.supplier.create({ data: s });
    supplierMap.set(created.supplierName, created.id);
  }
  console.log(`  ✓ Suppliers: ${SUPPLIERS.length}`);

  // Create products
  for (const p of PRODUCTS) {
    await prisma.product.create({
      data: {
        productName: p.productName,
        category: p.category,
        supplierId: supplierMap.get(p.supplierName) || null,
        supplierName: p.supplierName,
        unitPrice: p.unitPrice,
        sellingPrice: p.sellingPrice,
        quantity: p.quantity,
        minThreshold: p.minThreshold,
        isAvailable: true,
      },
    });
  }
  console.log(`  ✓ Products: ${PRODUCTS.length}`);

  // Create buyers
  const buyerMap = new Map<string, number>();
  for (const b of BUYERS) {
    const created = await prisma.buyer.create({
      data: {
        name: b.name,
        email: b.email,
        phone: b.phone,
        address: b.address,
        creditBalance: b.creditBalance,
        totalOrders: b.totalOrders,
        totalSpent: b.totalSpent,
        sellerId: user,
      },
    });
    buyerMap.set(created.name, created.id);
  }
  console.log(`  ✓ Buyers: ${BUYERS.length}`);

  // Create original SaleWalkIn transactions (referenceable by returns)
  for (const sale of ORIGINAL_SALES) {
    const tx = await prisma.transaction.create({
      data: {
        receiptNumber: sale.receiptNumber,
        buyerName: sale.buyerName,
        sellerId: user,
        sellerName: "Demo User",
        transactionType: "SaleWalkIn",
        deliveryMethod: "WalkIn",
        transactionStatus: "Completed",
        transactionDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        grandTotal: sale.grandTotal,
        paymentMethod: "Cash",
        isCredit: false,
        buyerId: buyerMap.get(sale.buyerName) || null,
      },
      include: { items: true },
    });
    for (const item of sale.items) {
      await prisma.transactionItem.create({
        data: {
          transactionId: tx.id,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.quantity * item.unitPrice,
        },
      });
    }
  }
  console.log(`  ✓ Original sales: ${ORIGINAL_SALES.length}`);

  console.log("\n✅ HELM mock data seeded. Ready for agent demo.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
