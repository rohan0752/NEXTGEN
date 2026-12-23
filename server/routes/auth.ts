import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { db } from "../db/index.js";
import { users, studentProfiles, facultyProfiles, courses, enrollments, passwordResetTokens } from "../db/schema.js";
import { eq, and, isNull, gt } from "drizzle-orm";
import { generateToken, authenticateToken, logAudit } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";

const router = Router();

// Demo accounts endpoint (disabled in production to avoid exposing test credentials)
router.get("/demo-accounts", (req, res) => {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") {
    return res.json({ accounts: [] });
  }
  res.json({
    accounts: [
      {
        role: "admin",
        roleLabel: "System Administrator",
        email: "admin@campusverify.edu",
        password: "Admin@123",
        name: "Dean Eleanor Vance (Admin)",
        description: "Full institutional control, classroom geofencing, audit logs, and account management.",
      },
      {
        role: "faculty",
        roleLabel: "Faculty Member",
        email: "dr.sarah.connor@campusverify.edu",
        password: "Faculty@123",
        name: "Dr. Sarah Connor (CS Faculty)",
        description: "Manages CS301 & CS304, launches live dynamic QR sessions, reviews flagged attempts.",
      },
      {
        role: "student",
        roleLabel: "Student (Enrolled in CS301)",
        email: "alex.rivers@campusverify.edu",
        password: "Student@123",
        name: "Alex Rivers (Student)",
        description: "Enrolled in CS301 & CS304. Full multi-layer verification flow with QR, Location & Face.",
      },
      {
        role: "student",
        roleLabel: "Student (Flagged Case Tester)",
        email: "maya.patel@campusverify.edu",
        password: "Student@123",
        name: "Maya Patel (Student)",
        description: "Has past flagged geofence attendance record and pending correction request.",
      },
    ],
  });
});

// Register new student account (public registration is strictly Student-only)
router.post("/register", authLimiter, async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      role = "student",
      studentIdNumber: inputStudentId,
      department = "Computer Science & Engineering",
      section = "A",
      academicYear = "2025-2026",
    } = req.body || {};

    if (!fullName || !fullName.trim()) {
      return res.status(400).json({ error: "Full name is required." });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({ error: "Institutional email is required." });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({
        error: "Password must be at least 8 characters long and include both letters and numbers.",
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: "Password and confirm password do not match." });
    }

    if (role !== "student") {
      return res.status(403).json({
        error: "Public registration is restricted to Student accounts. Faculty and Administrator accounts must be provisioned by Administration.",
      });
    }

    const userRole = "student";
    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const [existingUser] = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
    if (existingUser) {
      return res.status(409).json({ error: "An account with this institutional email already exists. Please sign in." });
    }

    const finalStudentId = inputStudentId?.trim()
      ? inputStudentId.trim().toUpperCase()
      : "STU-" + crypto.randomBytes(3).toString("hex").toUpperCase();

    const [existingStudentId] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.studentIdNumber, finalStudentId))
      .limit(1);
    if (existingStudentId) {
      return res.status(409).json({ error: "This Student ID / enrollment number is already registered." });
    }

    // Securely hash password with bcrypt (10 salt rounds)
    const passwordHash = await bcrypt.hash(password, 10);
    const userId = uuidv4();
    const now = new Date().toISOString();

    await db.insert(users).values({
      id: userId,
      email: normalizedEmail,
      passwordHash,
      role: userRole,
      fullName: fullName.trim(),
      status: "active",
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(studentProfiles).values({
      userId,
      studentIdNumber: finalStudentId,
      department: department.trim() || "Computer Science & Engineering",
      section: section.trim() || "A",
      academicYear: academicYear.trim() || "2025-2026",
      biometricConsent: false,
      createdAt: now,
    });

    const profile = {
      userId,
      studentIdNumber: finalStudentId,
      department: department.trim() || "Computer Science & Engineering",
      section: section.trim() || "A",
      academicYear: academicYear.trim() || "2025-2026",
      biometricConsent: false,
    };

    // Auto-enroll into available courses so new student can immediately participate in sessions
    const allCourses = await db.select().from(courses);
    for (const course of allCourses) {
      await db.insert(enrollments).values({
        id: uuidv4(),
        courseId: course.id,
        studentId: userId,
        enrolledAt: now,
        status: "enrolled",
      });
    }

    const token = generateToken({
      id: userId,
      email: normalizedEmail,
      role: userRole as any,
      fullName: fullName.trim(),
    });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 12 * 60 * 60 * 1000,
    });

    await logAudit(
      { id: userId, email: normalizedEmail, role: userRole as any, fullName: fullName.trim() },
      "USER_REGISTER",
      "User",
      userId,
      `New user registered with role ${userRole}.`,
      req
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        id: userId,
        email: normalizedEmail,
        role: userRole,
        fullName: fullName.trim(),
        profile,
      },
    });
  } catch (err: any) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Failed to register new account. " + err.message });
  }
});

// Login
router.post("/login", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: "Email or Student ID and password are required." });
    }

    const inputIdentifier = email.trim();
    const normalizedEmail = inputIdentifier.toLowerCase();
    let [user] = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);

    if (!user) {
      // Check if student ID number was entered
      const [studentProf] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.studentIdNumber, inputIdentifier.toUpperCase()))
        .limit(1);

      if (studentProf) {
        [user] = await db.select().from(users).where(eq(users.id, studentProf.userId)).limit(1);
      }
    }

    if (!user) {
      // Check if faculty employee ID was entered
      const [facultyProf] = await db
        .select()
        .from(facultyProfiles)
        .where(eq(facultyProfiles.employeeId, inputIdentifier.toUpperCase()))
        .limit(1);

      if (facultyProf) {
        [user] = await db.select().from(users).where(eq(users.id, facultyProf.userId)).limit(1);
      }
    }

    if (!user) {
      return res.status(401).json({ error: "Invalid email, Student ID, or password credentials." });
    }

    if (user.status !== "active") {
      return res.status(403).json({ error: "This account has been suspended by administration." });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password credentials." });
    }

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role as any,
      fullName: user.fullName,
    });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 12 * 60 * 60 * 1000, // 12 hours
    });

    // Fetch profile
    let profile: any = null;
    if (user.role === "student" || user.role === "owner") {
      [profile] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, user.id)).limit(1);
    } else if (user.role === "faculty") {
      [profile] = await db.select().from(facultyProfiles).where(eq(facultyProfiles.userId, user.id)).limit(1);
    }

    await logAudit(
      { id: user.id, email: user.email, role: user.role as any, fullName: user.fullName },
      "USER_LOGIN",
      "User",
      user.id,
      `User signed in with role ${user.role}.`,
      req
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        profile,
      },
    });
  } catch (err: any) {
    console.error("Login error:", err);
    res.status(500).json({ error: "An unexpected error occurred during sign-in." });
  }
});

// Current User Session
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    let profile: any = null;
    if (user.role === "student" || user.role === "owner") {
      [profile] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, user.id)).limit(1);
    } else if (user.role === "faculty") {
      [profile] = await db.select().from(facultyProfiles).where(eq(facultyProfiles.userId, user.id)).limit(1);
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        profile,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch user session." });
  }
});

// Logout
router.post("/logout", (req, res) => {
  res.clearCookie("token");
  res.json({ success: true, message: "Signed out successfully." });
});

// Request Password Reset Token (valid for 15 minutes)
router.post("/forgot-password", authLimiter, async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || !email.trim()) {
      return res.status(400).json({ error: "Please enter your institutional email address." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const [user] = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);

    if (user && user.status === "active") {
      const rawToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

      await db.insert(passwordResetTokens).values({
        id: uuidv4(),
        userId: user.id,
        tokenHash,
        expiresAt,
        usedAt: null,
        createdAt: now.toISOString(),
      });

      await logAudit(
        { id: user.id, email: user.email, role: user.role as any, fullName: user.fullName },
        "PASSWORD_RESET_REQUESTED",
        "User",
        user.id,
        "Password reset token issued (15m expiry).",
        req
      );

      if (process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1") {
        console.info(`[DEV ONLY] Password reset token for ${normalizedEmail}: ${rawToken}`);
      }
    }

    // Always return generic success message to prevent email enumeration
    res.json({
      success: true,
      message:
        "If an active account exists for that email, a password reset token has been generated. Contact your administrator if email delivery is not yet configured.",
    });
  } catch (err: any) {
    console.error("Forgot password error:", err);
    res.status(500).json({ error: "Failed to process password reset request." });
  }
});

// Complete Password Reset using token
router.post("/reset-password", authLimiter, async (req, res) => {
  try {
    const { token, newPassword, confirmPassword } = req.body || {};

    if (!token || !token.trim()) {
      return res.status(400).json({ error: "Reset token is required." });
    }

    if (!newPassword || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return res.status(400).json({
        error: "New password must be at least 8 characters long and include both letters and numbers.",
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ error: "Passwords do not match." });
    }

    const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
    const nowIso = new Date().toISOString();

    const [resetRecord] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, nowIso)
        )
      )
      .limit(1);

    if (!resetRecord) {
      return res.status(400).json({ error: "Invalid or expired password reset token." });
    }

    const [user] = await db.select().from(users).where(eq(users.id, resetRecord.userId)).limit(1);
    if (!user || user.status !== "active") {
      return res.status(400).json({ error: "Account is unavailable or suspended." });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: nowIso })
      .where(eq(users.id, user.id));

    await db
      .update(passwordResetTokens)
      .set({ usedAt: nowIso })
      .where(eq(passwordResetTokens.id, resetRecord.id));

    await logAudit(
      { id: user.id, email: user.email, role: user.role as any, fullName: user.fullName },
      "PASSWORD_RESET_COMPLETED",
      "User",
      user.id,
      "User completed password reset via token.",
      req
    );

    res.json({ success: true, message: "Password updated successfully. You may now sign in." });
  } catch (err: any) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Failed to reset password." });
  }
});

export default router;
