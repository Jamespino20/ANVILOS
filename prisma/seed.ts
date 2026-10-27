/*
App Name: CWL Hardware
App Client: CWL Hardware (HELM demo)
Author: James Bryant D. Espino
Last Update Date: Oct 27, 2026

Mock-data seed for HELM hackathon demo.
Seeds suppliers, products, buyers, and original SaleWalkIn/Return/Damage/Adjustment transactions
so the RMA/warranty intake agent has receipts to reference.

All data is consistent: products reference suppliers, transactions reference buyers and products,
and transaction totals match item quantities × unit prices. All dates are TODAY so dashboard
KPIs and charts show live data.

Idempotent: safe to run multiple times.

Run: HELM_DATABASE_URL=<neon> npx tsx prisma/seed.ts
*/

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.HELM_DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const SUPPLIERS = [
  { supplierName: "Ace Hardware Supply", contactName: "Reyes Trading", contactNumber: "0917-123-4567", email: "sales@acehardware.ph", address: "Quezon City, Metro Manila", tin: "123-456-789-000" },
  { supplierName: "Builders Depot", contactName: "Santos Construction Supply", contactNumber: "0918-234-5678", email: "orders@buildersdepot.ph", address: "Cebu City, Cebu", tin: "234-567-890-000" },
  { supplierName: "Metro Electrical", contactName: "Lim Trading", contactNumber: "0919-345-6789", email: "supply@metroelectrical.ph", address: "Makati City, Metro Manila", tin: "345-678-901-000" },
  { supplierName: "Philippine Paint Co.", contactName: "Del Rosario Paints", contactNumber: "0920-456-7890", email: "orders@philippinepaint.ph", address: "Pasig City, Metro Manila", tin: "456-789-012-000" },
  { supplierName: "Hardware Manila", contactName: "Go Construction", contactNumber: "0921-567-8901", email: "orders@hardwaremanila.ph", address: "Sta. Cruz, Manila", tin: "567-890-123-000" },
];

const CATEGORIES = ["Tools", "Plumbing", "Electrical", "Paint", "Hardware", "Fasteners", "Lumber"];
const BRANDS = ["Stanley", "Philips", "Craftsman", "3M", "GE", "Phelps Dodge", "Purdy", "Boysen", "Kwikset", "Local", "American Standard", "ACE", "DeWalt", "Black+Decker", "Makita"];

const PRODUCTS = [
  { productName: "Claw Hammer 16oz", category: "Tools", supplierName: "Ace Hardware Supply", unitPrice: 180.00, sellingPrice: 349.00, quantity: 45, minThreshold: 10 },
  { productName: "Philips Screwdriver Set 6pc", category: "Tools", supplierName: "Ace Hardware Supply", unitPrice: 120.00, sellingPrice: 249.00, quantity: 30, minThreshold: 5 },
  { productName: "Adjustable Wrench 10in", category: "Tools", supplierName: "Ace Hardware Supply", unitPrice: 280.00, sellingPrice: 520.00, quantity: 25, minThreshold: 5 },
  { productName: "PVC Pipe 1/2in x 10ft", category: "Plumbing", supplierName: "Builders Depot", unitPrice: 95.00, sellingPrice: 180.00, quantity: 100, minThreshold: 20 },
  { productName: "Water Faucet Chrome", category: "Plumbing", supplierName: "Builders Depot", unitPrice: 650.00, sellingPrice: 1200.00, quantity: 18, minThreshold: 5 },
  { productName: "Angle Valve 1/2 x 1/2", category: "Plumbing", supplierName: "Builders Depot", unitPrice: 140.00, sellingPrice: 295.00, quantity: 50, minThreshold: 10 },
  { productName: "Electrical Tape Roll", category: "Electrical", supplierName: "Ace Hardware Supply", unitPrice: 40.00, sellingPrice: 85.00, quantity: 120, minThreshold: 30 },
  { productName: "Circuit Breaker 20A", category: "Electrical", supplierName: "Metro Electrical", unitPrice: 320.00, sellingPrice: 650.00, quantity: 40, minThreshold: 10 },
  { productName: "TW Wire 2.0mm² per meter", category: "Electrical", supplierName: "Metro Electrical", unitPrice: 25.00, sellingPrice: 45.00, quantity: 500, minThreshold: 100 },
  { productName: "Paint Brush 2in", category: "Paint", supplierName: "Builders Depot", unitPrice: 75.00, sellingPrice: 150.00, quantity: 60, minThreshold: 15 },
  { productName: "Boysen Permacoat Flat White Gal", category: "Paint", supplierName: "Philippine Paint Co.", unitPrice: 650.00, sellingPrice: 890.00, quantity: 30, minThreshold: 8 },
  { productName: "Door Knob Brass", category: "Hardware", supplierName: "Ace Hardware Supply", unitPrice: 420.00, sellingPrice: 850.00, quantity: 25, minThreshold: 5 },
  { productName: "Nylon Rope 10mm per meter", category: "Hardware", supplierName: "Ace Hardware Supply", unitPrice: 35.00, sellingPrice: 65.00, quantity: 200, minThreshold: 50 },
  { productName: "Common Nail 3 inches per kilo", category: "Fasteners", supplierName: "Hardware Manila", unitPrice: 60.00, sellingPrice: 110.00, quantity: 80, minThreshold: 20 },
  { productName: "Common Nail 2 inches per kilo", category: "Fasteners", supplierName: "Hardware Manila", unitPrice: 55.00, sellingPrice: 100.00, quantity: 90, minThreshold: 20 },
  { productName: "Cord Wood 2x2x8", category: "Lumber", supplierName: "Hardware Manila", unitPrice: 180.00, sellingPrice: 320.00, quantity: 40, minThreshold: 10 },
];

const BUYERS = [
  { name: "Juan Dela Cruz", email: "juan.dcruz@gmail.com", phone: "0917-111-2222", address: "123 Mabini St, Manila", creditBalance: 0, totalOrders: 5, totalSpent: 8900.0 },
  { name: "Maria Santos", email: "maria.santos@yahoo.com", phone: "0918-333-4444", address: "456 Rizal Ave, Quezon City", creditBalance: 0, totalOrders: 7, totalSpent: 15400.0 },
  { name: "Roberto Reyes", email: "roberto.reyes@outlook.com", phone: "0922-666-7777", address: "789 Quezon Avenue, Quezon City", creditBalance: 2500.0, totalOrders: 3, totalSpent: 5200.0 },
  { name: "Gloria Lim", email: "gloria.lim@gmail.com", phone: "0933-888-9999", address: "321 Taft Avenue, Pasay City", creditBalance: 0, totalOrders: 4, totalSpent: 11250.0 },
];

const ORIGINAL_SALES = [
  { receiptNumber: 1001, buyerName: "Juan Dela Cruz", grandTotal: 698.00, items: [{ productName: "Claw Hammer 16oz", quantity: 2, unitPrice: 349.00 }] },
  { receiptNumber: 1002, buyerName: "Maria Santos", grandTotal: 2050.00, items: [{ productName: "Water Faucet Chrome", quantity: 1, unitPrice: 1200.00 }, { productName: "PVC Pipe 1/2in x 10ft", quantity: 3, unitPrice: 180.00 }, { productName: "Electrical Tape Roll", quantity: 2, unitPrice: 85.00 }] },
  { receiptNumber: 1003, buyerName: "Roberto Reyes", grandTotal: 1000.00, items: [{ productName: "Door Knob Brass", quantity: 1, unitPrice: 850.00 }, { productName: "Paint Brush 2in", quantity: 1, unitPrice: 150.00 }] },
  { receiptNumber: 1004, buyerName: "Gloria Lim", grandTotal: 2120.00, items: [{ productName: "Boysen Permacoat Flat White Gal", quantity: 2, unitPrice: 890.00 }, { productName: "Paint Brush 2in", quantity: 2, unitPrice: 150.00 }] },
  { receiptNumber: 1005, buyerName: "Juan Dela Cruz", grandTotal: 1560.00, items: [{ productName: "Adjustable Wrench 10in", quantity: 1, unitPrice: 520.00 }, { productName: "TW Wire 2.0mm² per meter", quantity: 20, unitPrice: 45.00 }, { productName: "Electrical Tape Roll", quantity: 2, unitPrice: 85.00 }] },
];

// Today's date for all transactions (so dashboard/finance charts show data)
const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

const RMA_TRANSACTIONS = [  { receiptNumber: 2001, buyerName: "Juan Dela Cruz", transactionType: "Return" as any, grandTotal: 349.00, returnForReceiptNumber: 1001, isCredit: true, items: [{ productName: "Claw Hammer 16oz", quantity: 1, unitPrice: 349.00 }] },
  { receiptNumber: 2002, buyerName: "Maria Santos", transactionType: "Damage" as any, grandTotal: 180.00, returnForReceiptNumber: 1002, isCredit: false, items: [{ productName: "PVC Pipe 1/2in x 10ft", quantity: 1, unitPrice: 180.00 }] },
  { receiptNumber: 2003, buyerName: "Roberto Reyes", transactionType: "Adjustment" as any, grandTotal: 850.00, returnForReceiptNumber: 1003, isCredit: false, items: [{ productName: "Door Knob Brass", quantity: 1, unitPrice: 850.00 }] },
];

async function main() {
  console.log("🌱 Seeding HELM mock data (Neon PostgreSQL)...");

  const demoHash = "$2b$10$pboOFc87maQDs9WjerwPj.ox3uPNwpQAYUyBIYuYBFUHPc13fTvu2";
  const users = [
    { sellerName: "Maria Santos", username: "msantos", passwordHash: "demo-hash", role: "STAFF", isActive: true, registryDate: new Date() },
    { sellerName: "Demo User", username: "demo", passwordHash: demoHash, role: "STAFF", isActive: true, registryDate: new Date() },
  ];
  const userMap = new Map<string, number>();
  for (const u of users) {
    let created = await prisma.user.findFirst({ where: { username: u.username } });
    if (!created) {
      created = await prisma.user.create({ data: { sellerName: u.sellerName, username: u.username, passwordHash: u.passwordHash, role: u.role as any, isActive: u.isActive, registryDate: u.registryDate } });
    }
    userMap.set(created.username, created.id);
  }
  console.log(`  ✓ Users: ${users.length}`);
  const user = userMap.get("demo")!;

  const supplierMap = new Map<string, number>();
  for (const s of SUPPLIERS) {
    let created = await prisma.supplier.findFirst({ where: { supplierName: s.supplierName } });
    if (!created) {
      created = await prisma.supplier.create({ data: s });
    }
    supplierMap.set(created.supplierName, created.id);
  }
  console.log(`  ✓ Suppliers: ${SUPPLIERS.length}`);

  const categoryMap = new Map<string, number>();
  for (const catName of CATEGORIES) {
    let created = await prisma.category.findFirst({ where: { name: catName } });
    if (!created) {
      created = await prisma.category.create({ data: { name: catName, isAvailable: true, createdAt: new Date() } });
    }
    categoryMap.set(created.name, created.id);
  }
  console.log(`  ✓ Categories: ${CATEGORIES.length}`);

  const brandMap = new Map<string, number>();
  for (const brandName of BRANDS) {
    let created = await prisma.brand.findFirst({ where: { name: brandName } });
    if (!created) {
      created = await prisma.brand.create({ data: { name: brandName, isAvailable: true, createdAt: new Date() } });
    }
    brandMap.set(created.name, created.id);
  }
  console.log(`  ✓ Brands: ${BRANDS.length}`);

  for (const p of PRODUCTS) {
    let created = await prisma.product.findFirst({ where: { productName: p.productName } });
    if (!created) {
      created = await prisma.product.create({ data: { productName: p.productName, category: p.category, categoryId: categoryMap.get(p.category) || null, supplierId: supplierMap.get(p.supplierName) || null, supplierName: p.supplierName, unitPrice: p.unitPrice, sellingPrice: p.sellingPrice, quantity: p.quantity, minThreshold: p.minThreshold, isAvailable: true } });
    }
  }
  console.log(`  ✓ Products: ${PRODUCTS.length}`);

  const buyerMap = new Map<string, number>();
  for (const b of BUYERS) {
    let created = await prisma.buyer.findFirst({ where: { name: b.name } });
    if (!created) {
      created = await prisma.buyer.create({ data: { name: b.name, email: b.email, phone: b.phone, address: b.address, creditBalance: b.creditBalance, totalOrders: b.totalOrders, totalSpent: b.totalSpent, sellerId: user } });
    }
    buyerMap.set(created.name, created.id);
  }
  console.log(`  ✓ Buyers: ${BUYERS.length}`);

  for (const sale of ORIGINAL_SALES) {
    let existing = await prisma.transaction.findFirst({ where: { receiptNumber: sale.receiptNumber } });
    if (!existing) {
      const tx = await prisma.transaction.create({ data: { receiptNumber: sale.receiptNumber, buyerName: sale.buyerName, sellerId: user, sellerName: "Demo User", transactionType: "SaleWalkIn", deliveryMethod: "WalkIn", transactionStatus: "Completed", transactionDate: TODAY, grandTotal: sale.grandTotal, paymentMethod: "Cash", isCredit: false, buyerId: buyerMap.get(sale.buyerName) || null }, include: { items: true } });
      for (const item of sale.items) {
        await prisma.transactionItem.create({ data: { transactionId: tx.id, productName: item.productName, quantity: item.quantity, unitPrice: item.unitPrice, totalPrice: item.quantity * item.unitPrice } });
      }
    }
  }
  console.log(`  ✓ Original sales: ${ORIGINAL_SALES.length}`);

  for (const rma of RMA_TRANSACTIONS) {
    let existing = await prisma.transaction.findFirst({ where: { receiptNumber: rma.receiptNumber } });
    if (!existing) {
      const tx = await prisma.transaction.create({ data: { receiptNumber: rma.receiptNumber, buyerName: rma.buyerName, sellerId: user, sellerName: "Demo User", transactionType: rma.transactionType, deliveryMethod: "WalkIn", transactionStatus: "Completed", transactionDate: TODAY, grandTotal: rma.grandTotal, paymentMethod: "Cash", isCredit: rma.isCredit, returnForReceiptNumber: rma.returnForReceiptNumber, buyerId: buyerMap.get(rma.buyerName) || null }, include: { items: true } });
      for (const item of rma.items) {
        await prisma.transactionItem.create({ data: { transactionId: tx.id, productName: item.productName, quantity: item.quantity, unitPrice: item.unitPrice, totalPrice: item.quantity * item.unitPrice } });
      }
    }
  }
  console.log(`  ✓ RMA transactions: ${RMA_TRANSACTIONS.length}`);

  console.log("\n✅ HELM mock data seeded. Ready for agent demo.");
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });