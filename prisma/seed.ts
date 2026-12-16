import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Clean database so only real-time user-created data exists (no dummy data or fake images)
  await prisma.auditLog.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.executorLink.deleteMany();
  await prisma.supervisorLink.deleteMany();
  await prisma.agencyAllocation.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.site.deleteMany();
  await prisma.agency.deleteMany();
  await prisma.creditLedger.deleteMany();
  await prisma.brand.deleteMany();

  console.log("Database cleared. Ready for real-time OOH data.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
