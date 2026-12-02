// Seeds sample data only when the database has no users, so restarts keep your changes.
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const users = await prisma.user.count();
await prisma.$disconnect();
if (users === 0) {
  console.log("Empty database — loading sample data");
  execSync("node prisma/seed.mjs", { stdio: "inherit" });
} else {
  console.log(`Database already has ${users} users — skipping seed`);
}
