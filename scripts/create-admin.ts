import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Role } from "../src/generated/prisma/enums";
import * as readline from "node:readline/promises";

// Creates a Placement Cell (ADMIN) or Placement Head account.
//
//   npm run create-admin
//
// Non-interactive (CI / one-off against production):
//   STAFF_EMAIL=head@college.edu STAFF_PASSWORD='long-password' STAFF_ROLE=PLACEMENT_HEAD npm run create-admin

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Put it in .env or pass it in the environment.");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  let email = process.env.STAFF_EMAIL?.trim().toLowerCase() ?? "";
  let password = process.env.STAFF_PASSWORD ?? "";
  let roleInput = (process.env.STAFF_ROLE ?? "").trim().toUpperCase();

  if (!email || !password || !roleInput) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      if (!email) email = (await rl.question("Email: ")).trim().toLowerCase();
      if (!password) password = await rl.question("Password (min 12 chars): ");
      if (!roleInput) {
        roleInput = (await rl.question("Role [ADMIN / PLACEMENT_HEAD] (default PLACEMENT_HEAD): "))
          .trim()
          .toUpperCase();
      }
    } finally {
      rl.close();
    }
  }

  const role = (roleInput === "" ? Role.PLACEMENT_HEAD : roleInput) as Role;
  if (role !== Role.ADMIN && role !== Role.PLACEMENT_HEAD) {
    throw new Error("Role must be ADMIN or PLACEMENT_HEAD.");
  }
  if (!email || password.length < 12 || password.length > 72) {
    throw new Error("Enter a valid email and a password of 12 to 72 characters.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role === role) {
      console.log(`A ${role} account with this email already exists.`);
      return;
    }
    throw new Error(`This email already belongs to a ${existing.role} account. Choose another email.`);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const created = await prisma.user.create({
    data: { email, passwordHash, role, status: "ACTIVE" },
    select: { id: true, email: true, role: true, status: true },
  });
  console.log("Account created:", created);
}

main()
  .catch((error) => {
    console.error("Account setup failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
