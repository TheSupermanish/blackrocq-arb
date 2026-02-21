import pino from "pino";

// Logger must be created before other imports that use it
export const logger = pino({
  transport: {
    target: "pino-pretty",
    options: { colorize: true },
  },
});

// Dynamic imports to avoid circular dependency with logger
async function main() {
  const { connectDB } = await import("./db.js");
  const { startServer } = await import("./api/server.js");
  const { startSync } = await import("./indexer/sync.js");

  logger.info("Starting Blackrocq Indexer");

  await connectDB();
  startServer();

  // Start indexing in background (don't block server startup)
  startSync().catch((err) => {
    logger.error({ err }, "Sync failed");
  });
}

main().catch((err) => {
  logger.error({ err }, "Fatal error");
  process.exit(1);
});
