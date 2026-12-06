const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
async function main() {
  const name = process.argv[2] || "Tomatoes";
  const inStock = process.argv[3] === "true";
  const p = await prisma.product.updateMany({ where: { name }, data: { inStock } });
  console.log("updated", p.count);
}
main().finally(() => prisma.$disconnect());
