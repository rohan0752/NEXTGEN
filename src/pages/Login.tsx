import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import {
  ShieldCheck,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  Building2,
  UserCheck,
  GraduationCap,
  CheckCircle,
  UserPlus,
  LogIn,
  KeyRound,
} from "lucide-react";
import { DemoAccount } from "../types";

export const Login: React.FC = () => {
  const { login, register, demoAccounts, isLoading } = useAuth();
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot" | "reset">("login");

  // Login & Register Form fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentIdNumber, setStudentIdNumber] = useState("");
  const [department, setDepartment] = useState("Computer Science & Engineering");
  const [academicYear, setAcademicYear] = useState("Semester 1 (2025-2026)");
  const [resetToken, setResetToken] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (authMode === "login") {
      if (!email.trim() || !password) {
        setError("Please enter both your institutional email (or ID) and password.");
        return;
      }
      setSubmitting(true);
      try {
        await login(email.trim(), password);
      } catch (err: any) {
        setError(err?.message || "Failed to sign in. Please verify your credentials.");
      } finally {
        setSubmitting(false);
      }
    } else if (authMode === "register") {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email.trim() || !emailRegex.test(email.trim())) {
        setError("Please enter a valid institutional email address.");
        return;
      }
      if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError("Password must be at least 8 characters long and include both letters and numbers.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Password and confirm password do not match.");
        return;
      }
      setSubmitting(true);
      try {
        await register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
          studentIdNumber: studentIdNumber.trim() || undefined,
          department: department.trim() || "Computer Science & Engineering",
          academicYear: academicYear.trim() || "Semester 1 (2025-2026)",
        });
      } catch (err: any) {
        setError(err?.message || "Failed to create student account. Please try again.");
      } finally {
        setSubmitting(false);
      }
    } else if (authMode === "forgot") {
      if (!email.trim()) {
        setError("Please enter your institutional email address.");
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.auth.forgotPassword(email.trim());
        setSuccessMsg(res.message);
        setAuthMode("reset");
      } catch (err: any) {
        setError(err?.message || "Failed to request password reset.");
      } finally {
        setSubmitting(false);
      }
    } else if (authMode === "reset") {
      if (!resetToken.trim()) {
        setError("Please enter the password reset token.");
        return;
      }
      if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError("New password must be at least 8 characters long and include both letters and numbers.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.auth.resetPassword({
          token: resetToken.trim(),
          newPassword: password,
          confirmPassword,
        });
        setSuccessMsg(res.message);
        setPassword("");
        setConfirmPassword("");
        setResetToken("");
        setAuthMode("login");
      } catch (err: any) {
        setError(err?.message || "Failed to reset password.");
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleFillCredentials = (account: DemoAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  const [scannedSessionCode] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code") || params.get("session");
    if (code) return code;
    const stored = sessionStorage.getItem("scanned_attendance_qr");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        return parsed.code || parsed.sessionId;
      } catch {}
    }
    return null;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 -right-40 w-96 h-96 bg-purple-500/15 rounded-full blur-3xl"></div>
      </div>

      <div className="relative sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-400 shadow-xl shadow-indigo-500/30 mb-4 ring-8 ring-indigo-900/30">
          <ShieldCheck className="w-9 h-9 text-white" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          CampusVerify
        </h1>
        <p className="mt-2 text-sm text-indigo-200/80 font-medium max-w-sm mx-auto">
          Smart Multi-Layer Attendance System with Dynamic Rotating QR, Geofencing & Camera Capture
        </p>
      </div>

      <div className="relative sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white text-slate-900 py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-slate-100/20">
          {/* Mode Switcher Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                authMode === "login" || authMode === "forgot" || authMode === "reset"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                authMode === "register"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Student Registration
            </button>
          </div>

          {scannedSessionCode && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-emerald-900 text-sm animate-in fade-in duration-200">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">📱 Live Attendance QR Scanned!</p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Session token captured. Sign in with your student account (or click <strong>Alex Rivers</strong> below) to immediately verify attendance.
                </p>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-emerald-900 text-sm animate-in fade-in">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-800">{successMsg}</p>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-sm animate-in fade-in">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Authentication Notice</p>
                <p className="text-xs text-rose-700 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Authentication Form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            {authMode === "register" && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <UserIcon className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Jordan Lee"
                    required
                    className="block w-full pl-10 pr-3 py-2.5 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                  />
                </div>
              </div>
            )}

            {(authMode === "login" || authMode === "register" || authMode === "forgot") && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  {authMode === "login" ? "Institutional Email or Student ID" : "Institutional Email"}
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type={authMode === "login" ? "text" : "email"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={authMode === "login" ? "name@campusverify.edu or STU-..." : "name@campusverify.edu"}
                    required
                    className="block w-full pl-10 pr-3 py-2.5 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                  />
                </div>
              </div>
            )}

            {authMode === "reset" && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password Reset Token
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste your reset token"
                    required
                    className="block w-full pl-10 pr-3 py-2.5 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                  />
                </div>
              </div>
            )}

            {authMode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {authMode === "reset" ? "New Password (Min. 8 Chars, Letters & Numbers)" : authMode === "register" ? "Password (Min. 8 Chars, Letters & Numbers)" : "Password"}
                  </label>
                  {authMode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("forgot");
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    required
                    className="block w-full pl-10 pr-3 py-2.5 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                  />
                </div>
              </div>
            )}

            {(authMode === "register" || authMode === "reset") && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    required
                    className="block w-full pl-10 pr-3 py-2.5 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                  />
                </div>
              </div>
            )}

            {authMode === "register" && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Student ID / Enrollment No.
                    </label>
                    <input
                      type="text"
                      value={studentIdNumber}
                      onChange={(e) => setStudentIdNumber(e.target.value)}
                      placeholder="Optional (auto-assigned if blank)"
                      className="block w-full px-3 py-2 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Semester / Academic Year
                    </label>
                    <input
                      type="text"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      placeholder="e.g. Semester 1 (2025-2026)"
                      className="block w-full px-3 py-2 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Department / Program
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Computer Science & Engineering"
                    className="block w-full px-3 py-2 sm:text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-colors"
                  />
                </div>
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  Public registration creates a <strong>Student</strong> account. Faculty and Administrator accounts are provisioned by Administration.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isLoading}
              className="w-full mt-3 flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition-all cursor-pointer"
            >
              {submitting
                ? authMode === "login"
                  ? "Authenticating Session..."
                  : authMode === "register"
                  ? "Creating Student Account..."
                  : "Processing Request..."
                : authMode === "login"
                ? "Sign in to Dashboard"
                : authMode === "register"
                ? "Register Student Account"
                : authMode === "forgot"
                ? "Request Password Reset Token"
                : "Reset Password"}
              <ArrowRight className="w-4 h-4" />
            </button>

            {(authMode === "forgot" || authMode === "reset") && (
              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setError(null);
                  }}
                  className="font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Back to Sign In
                </button>
                {authMode === "forgot" && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("reset");
                      setError(null);
                    }}
                    className="font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    Already have a reset token?
                  </button>
                )}
              </div>
            )}
          </form>

          {/* Demonstration Credentials Reference (only shown in local development when configured) */}
          {demoAccounts.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Demonstration Test Accounts
              </div>
              <span className="text-[11px] text-slate-500 font-medium">Click to fill form credentials</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {demoAccounts.map((account) => {
                const isStudent = account.role === "student";
                const isFaculty = account.role === "faculty";
                const isAdmin = account.role === "admin";

                return (
                  <div
                    key={account.email}
                    className="p-3 text-left border rounded-xl bg-slate-50/70 border-slate-200 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                          isAdmin
                            ? "bg-purple-100 text-purple-700"
                            : isFaculty
                            ? "bg-blue-100 text-blue-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {isAdmin && <Building2 className="w-4 h-4" />}
                        {isFaculty && <UserCheck className="w-4 h-4" />}
                        {isStudent && <GraduationCap className="w-4 h-4" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {account.name.split(" (")[0]}
                          </p>
                          <span
                            className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                              isAdmin
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : isFaculty
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {account.role}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">{account.roleLabel}</p>
                        <p className="text-[10px] text-indigo-600 font-mono mt-0.5 truncate">{account.email}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFillCredentials(account)}
                      className="w-full py-1.5 px-2 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg text-[11px] font-bold text-slate-700 hover:text-indigo-700 transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                    >
                      Fill Credentials
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          )}

          {/* System Capabilities Pills */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1 font-medium">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Dynamic Rotating QR
            </span>
            <span className="flex items-center gap-1 font-medium">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Geofence Haversine Check
            </span>
            <span className="flex items-center gap-1 font-medium">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Camera Verification (Demo Snapshot)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
