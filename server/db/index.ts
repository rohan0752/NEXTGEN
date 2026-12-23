import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import dotenv from "dotenv";

dotenv.config();

const connectionString =
  process.env.DATABASE_URL || process.env.SUPABASE_DATABASE_URL || "";

const isLocalhost =
  connectionString.includes("localhost") || connectionString.includes("127.0.0.1");

const pool = new Pool({
  connectionString: connectionString || undefined,
  max: 5, // Safe for Vercel serverless + Supabase pooler
  ssl: connectionString && !isLocalhost ? { rejectUnauthorized: false } : undefined,
});

export const db = drizzle(pool, { schema });
export { pool };

export async function initDb() {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Please set your Supabase PostgreSQL Pooler URI in .env or Vercel Environment Variables."
    );
  }

  // Verify PostgreSQL connectivity
  await pool.query("SELECT 1");

  await ensureOwnerAccount();
  console.log("Supabase PostgreSQL database initialized successfully.");
}

async function ensureOwnerAccount() {
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const ownerPassword = process.env.OWNER_PASSWORD;
  const ownerName = process.env.OWNER_NAME?.trim() || "Project Owner";

  if (!ownerEmail || !ownerPassword) {
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash(ownerPassword, 10);
  const [existing] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, ownerEmail))
    .limit(1);

  let ownerId: string;
  if (existing) {
    ownerId = existing.id;
    await db
      .update(schema.users)
      .set({
        role: "owner",
        status: "active",
        passwordHash,
        fullName: ownerName,
        updatedAt: now,
      })
      .where(eq(schema.users.id, ownerId));
  } else {
    ownerId = uuidv4();
    await db.insert(schema.users).values({
      id: ownerId,
      email: ownerEmail,
      passwordHash,
      role: "owner",
      fullName: ownerName,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
  }

  // Ensure owner has both student & faculty profiles so all 3 dashboards work seamlessly
  const [stuProf] = await db
    .select()
    .from(schema.studentProfiles)
    .where(eq(schema.studentProfiles.userId, ownerId))
    .limit(1);

  if (!stuProf) {
    await db.insert(schema.studentProfiles).values({
      userId: ownerId,
      studentIdNumber: "OWN-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
      department: "Administration & Engineering",
      section: "ALL",
      academicYear: "2025-2026",
      biometricConsent: false,
      createdAt: now,
    });
  }

  const [facProf] = await db
    .select()
    .from(schema.facultyProfiles)
    .where(eq(schema.facultyProfiles.userId, ownerId))
    .limit(1);

  if (!facProf) {
    await db.insert(schema.facultyProfiles).values({
      userId: ownerId,
      employeeId: "OWN-FAC-" + crypto.randomBytes(2).toString("hex").toUpperCase(),
      department: "Administration & Engineering",
      officeLocation: "Executive Suite",
      createdAt: now,
    });
  }

  console.log(`Trusted owner account synchronized for ${ownerEmail}.`);
}
