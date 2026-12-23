import app, { ensureDbInitialized } from "./app.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await ensureDbInitialized();
    app.listen(Number(PORT), "0.0.0.0", () => {
      console.log(`=======================================================`);
      console.log(` CampusVerify Backend Server running on port ${PORT}`);
      console.log(` Health check: http://localhost:${PORT}/api/health`);
      console.log(` Demo accounts: http://localhost:${PORT}/api/auth/demo-accounts`);
      console.log(`=======================================================`);
    });
  } catch (err) {
    console.error("Fatal startup error:", err);
    process.exit(1);
  }
}

startServer();
