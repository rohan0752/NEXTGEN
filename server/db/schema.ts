import {
  pgTable,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["student", "faculty", "admin", "owner"] }).notNull(),
  fullName: text("full_name").notNull(),
  status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const studentProfiles = pgTable("student_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  studentIdNumber: text("student_id_number").notNull().unique(),
  department: text("department").notNull(),
  section: text("section").notNull(),
  academicYear: text("academic_year").notNull(),
  biometricConsent: boolean("biometric_consent").notNull().default(false),
  biometricConsentDate: timestamp("biometric_consent_date", { withTimezone: true, mode: "string" }),
  referenceFacePath: text("reference_face_path"),
  faceEmbedding: text("face_embedding"), // JSON string array of 128 floats
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const facultyProfiles = pgTable("faculty_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  employeeId: text("employee_id").notNull().unique(),
  department: text("department").notNull(),
  officeLocation: text("office_location"),
  phone: text("phone"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const classrooms = pgTable("classrooms", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  building: text("building").notNull(),
  floor: text("floor").notNull().default("Ground Floor"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  geofenceRadiusMeters: integer("geofence_radius_meters").notNull().default(50),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const courses = pgTable("courses", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  department: text("department").notNull(),
  section: text("section").notNull(),
  facultyId: text("faculty_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  credits: integer("credits").notNull().default(4),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const enrollments = pgTable(
  "enrollments",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["enrolled", "dropped"] }).notNull().default("enrolled"),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true, mode: "string" }).notNull(),
  },
  (table) => [uniqueIndex("course_student_idx").on(table.courseId, table.studentId)]
);

export const attendanceSessions = pgTable("attendance_sessions", {
  id: text("id").primaryKey(),
  courseId: text("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  facultyId: text("faculty_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  classroomId: text("classroom_id")
    .notNull()
    .references(() => classrooms.id, { onDelete: "cascade" }),
  sessionCode: text("session_code").notNull().unique(),
  title: text("title").notNull().default("Lecture Session"),
  startTime: timestamp("start_time", { withTimezone: true, mode: "string" }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true, mode: "string" }).notNull(),
  status: text("status", { enum: ["active", "completed", "cancelled"] }).notNull().default("active"),
  durationMinutes: integer("duration_minutes").notNull().default(60),
  qrRotationSeconds: integer("qr_rotation_seconds").notNull().default(20),
  requireLocation: boolean("require_location").notNull().default(true),
  requireFace: boolean("require_face").notNull().default(true),
  lateThresholdMinutes: integer("late_threshold_minutes").notNull().default(15),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const qrChallenges = pgTable(
  "qr_challenges",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "cascade" }),
    challengeToken: text("challenge_token").notNull().unique(),
    qrData: text("qr_data").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true, mode: "string" }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }).notNull(),
    isRevoked: boolean("is_revoked").notNull().default(false),
  },
  (table) => [index("idx_qr_challenges_token").on(table.challengeToken)]
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    timestamp: timestamp("timestamp", { withTimezone: true, mode: "string" }).notNull(),
    status: text("status", {
      enum: ["present", "late", "pending_review", "rejected", "absent"],
    }).notNull(),
    locationStatus: text("location_status", {
      enum: ["verified", "out_of_bounds", "permission_denied", "skipped", "manual_review"],
    })
      .notNull()
      .default("skipped"),
    faceStatus: text("face_status", {
      enum: ["verified", "mismatch", "unconfigured", "skipped", "manual_review"],
    })
      .notNull()
      .default("skipped"),
    distanceMeters: doublePrecision("distance_meters"),
    accuracyMeters: doublePrecision("accuracy_meters"),
    faceSimilarity: doublePrecision("face_similarity"),
    verificationNotes: text("verification_notes"),
    flaggedReasons: text("flagged_reasons"), // JSON string array
    deviceFingerprint: text("device_fingerprint"),
    ipAddress: text("ip_address"),
    correctedBy: text("corrected_by").references(() => users.id, { onDelete: "set null" }),
    correctionReason: text("correction_reason"),
    correctedAt: timestamp("corrected_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [uniqueIndex("session_student_unique_idx").on(table.sessionId, table.studentId)]
);

export const verificationAttempts = pgTable("verification_attempts", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  studentId: text("student_id").notNull(),
  step: text("step").notNull(), // 'qr' | 'location' | 'face' | 'decision'
  result: text("result").notNull(), // 'passed' | 'failed' | 'flagged'
  reasonCode: text("reason_code").notNull(),
  details: text("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const correctionRequests = pgTable("correction_requests", {
  id: text("id").primaryKey(),
  attendanceRecordId: text("attendance_record_id")
    .notNull()
    .references(() => attendanceRecords.id, { onDelete: "cascade" }),
  studentId: text("student_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  sessionId: text("session_id")
    .notNull()
    .references(() => attendanceSessions.id, { onDelete: "cascade" }),
  requestedStatus: text("requested_status").notNull().default("present"),
  reason: text("reason").notNull(),
  proofNotes: text("proof_notes"),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  reviewerId: text("reviewer_id").references(() => users.id, { onDelete: "set null" }),
  reviewerComment: text("reviewer_comment"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorRole: text("actor_role").notNull(),
  actorName: text("actor_name").notNull(),
  action: text("action").notNull(),
  targetResource: text("target_resource").notNull(),
  targetId: text("target_id"),
  details: text("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true, mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull(),
});
