import fs from "fs";
import dotenv from "dotenv";
import { createClient } from "@libsql/client";
import { Pool } from "pg";

dotenv.config();

const SQLITE_PATH = "campusverify.db";
const PG_URL = process.env.DATABASE_URL || process.env.SUPABASE_DATABASE_URL;

if (!fs.existsSync(SQLITE_PATH)) {
  console.error(`Error: Source SQLite file '${SQLITE_PATH}' not found.`);
  process.exit(1);
}

if (!PG_URL) {
  console.error(
    "Error: DATABASE_URL is not set. Add your Supabase PostgreSQL Pooler URI to .env before running migration."
  );
  process.exit(1);
}

const toBool = (val) => val === true || val === 1 || val === "1" || val === "true";

const sqlite = createClient({ url: `file:${SQLITE_PATH}` });
const isLocal = PG_URL.includes("localhost") || PG_URL.includes("127.0.0.1");
const pg = new Pool({
  connectionString: PG_URL,
  ssl: isLocal ? undefined : { rejectUnauthorized: false },
});

const TABLE_SPECS = [
  {
    name: "users",
    columns: ["id", "email", "password_hash", "role", "full_name", "status", "created_at", "updated_at"],
    booleans: [],
  },
  {
    name: "student_profiles",
    columns: [
      "user_id",
      "student_id_number",
      "department",
      "section",
      "academic_year",
      "biometric_consent",
      "biometric_consent_date",
      "reference_face_path",
      "face_embedding",
      "created_at",
    ],
    booleans: ["biometric_consent"],
  },
  {
    name: "faculty_profiles",
    columns: ["user_id", "employee_id", "department", "office_location", "phone", "created_at"],
    booleans: [],
  },
  {
    name: "classrooms",
    columns: [
      "id",
      "code",
      "name",
      "building",
      "floor",
      "latitude",
      "longitude",
      "geofence_radius_meters",
      "is_active",
      "created_at",
    ],
    booleans: ["is_active"],
  },
  {
    name: "courses",
    columns: ["id", "code", "name", "department", "section", "faculty_id", "credits", "is_active", "created_at"],
    booleans: ["is_active"],
  },
  {
    name: "enrollments",
    columns: ["id", "course_id", "student_id", "status", "enrolled_at"],
    booleans: [],
  },
  {
    name: "attendance_sessions",
    columns: [
      "id",
      "course_id",
      "faculty_id",
      "classroom_id",
      "session_code",
      "title",
      "start_time",
      "end_time",
      "status",
      "duration_minutes",
      "qr_rotation_seconds",
      "require_location",
      "require_face",
      "late_threshold_minutes",
      "created_at",
    ],
    booleans: ["require_location", "require_face"],
  },
  {
    name: "qr_challenges",
    columns: ["id", "session_id", "challenge_token", "qr_data", "issued_at", "expires_at", "is_revoked"],
    booleans: ["is_revoked"],
  },
  {
    name: "attendance_records",
    columns: [
      "id",
      "session_id",
      "student_id",
      "timestamp",
      "status",
      "location_status",
      "face_status",
      "distance_meters",
      "accuracy_meters",
      "face_similarity",
      "verification_notes",
      "flagged_reasons",
      "device_fingerprint",
      "ip_address",
      "corrected_by",
      "correction_reason",
      "corrected_at",
    ],
    booleans: [],
  },
  {
    name: "verification_attempts",
    columns: ["id", "session_id", "student_id", "step", "result", "reason_code", "details", "ip_address", "created_at"],
    booleans: [],
  },
  {
    name: "correction_requests",
    columns: [
      "id",
      "attendance_record_id",
      "student_id",
      "session_id",
      "requested_status",
      "reason",
      "proof_notes",
      "status",
      "reviewer_id",
      "reviewer_comment",
      "reviewed_at",
      "created_at",
    ],
    booleans: [],
  },
  {
    name: "audit_logs",
    columns: [
      "id",
      "actor_id",
      "actor_role",
      "actor_name",
      "action",
      "target_resource",
      "target_id",
      "details",
      "ip_address",
      "created_at",
    ],
    booleans: [],
  },
  {
    name: "system_settings",
    columns: ["key", "value", "updated_at"],
    booleans: [],
  },
];

async function migrate() {
  console.log("Starting safe SQLite -> Supabase PostgreSQL migration (ON CONFLICT DO NOTHING)...");
  await pg.query("SELECT 1");

  const summary = [];

  for (const spec of TABLE_SPECS) {
    const { rows } = await sqlite.execute(`SELECT ${spec.columns.join(", ")} FROM ${spec.name}`);
    const placeholders = spec.columns.map((_, idx) => `$${idx + 1}`).join(", ");
    const sql = `INSERT INTO ${spec.name} (${spec.columns.join(", ")}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;

    let inserted = 0;
    for (const row of rows) {
      const values = spec.columns.map((col) => {
        const v = row[col];
        if (spec.booleans.includes(col)) return toBool(v);
        return v === undefined ? null : v;
      });
      const res = await pg.query(sql, values);
      inserted += res.rowCount || 0;
    }

    const pgCountRes = await pg.query(`SELECT COUNT(*)::int AS cnt FROM ${spec.name}`);
    const pgCount = pgCountRes.rows[0].cnt;

    summary.push({
      table: spec.name,
      sqliteRows: rows.length,
      insertedNow: inserted,
      supabaseTotal: pgCount,
    });
  }

  console.table(summary);
  console.log("Migration complete. Source SQLite file was not modified.");
  await pg.end();
}

migrate().catch(async (err) => {
  console.error("Migration failed:", err);
  await pg.end();
  process.exit(1);
});
