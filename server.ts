/**
 * Custom Next.js server for the Clinic AI SaaS.
 */
import dotenv from "dotenv";
import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { ensureDatabaseSchema } from "./src/lib/server/database";

dotenv.config({ path: ".env.local" });
dotenv.config();

const dev = process.env.NODE_ENV !== "production";
const port = parseInt(process.env.PORT ?? "3002", 10);

const app = next({ dev, port });
const handle = app.getRequestHandler();

app.prepare().then(async () => {
  if (process.env.DATABASE_URL) {
    await ensureDatabaseSchema();
    console.log("  ✓ Database schema ready");
  }
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? "/", true);
    handle(req, res, parsedUrl);
  });

  httpServer.listen(port, () => {
    console.log(`\n  ▲ Clinic AI SaaS`);
    console.log(`  - Local:   http://localhost:${port}`);
    console.log(`  - WhatsApp webhook: POST /api/whatsapp\n`);
  });
});
