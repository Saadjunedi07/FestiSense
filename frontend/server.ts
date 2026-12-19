import path from "path";
import { fileURLToPath } from "url";
import { createOrganizerApp } from "./serverApp";
import { loadServerEnv } from "./serverSecurity";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadServerEnv(__dirname);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = await createOrganizerApp({ baseDir: __dirname });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FestiSense Command Center running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start FestiSense Command Center:", err instanceof Error ? err.message : err);
  process.exit(1);
});
