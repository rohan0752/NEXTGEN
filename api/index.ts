import type { IncomingMessage, ServerResponse } from "http";
import app, { ensureDbInitialized } from "../server/app.js";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ensureDbInitialized();
  return app(req as any, res as any);
}
