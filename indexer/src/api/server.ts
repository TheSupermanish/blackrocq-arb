import express, { type Express } from "express";
import cors from "cors";
import { config } from "../config.js";
import { router } from "./routes.js";
import { logger } from "../index.js";

export function createServer(): Express {
  const app = express();

  const origins = config.corsOrigin.split(",").map((o) => o.trim());
  app.use(cors({ origin: origins.length === 1 ? origins[0] : origins }));
  app.use(express.json());

  app.use("/api", router);

  return app;
}

export function startServer(): Express {
  const app = createServer();

  app.listen(config.port, () => {
    logger.info(`API server listening on port ${config.port}`);
  });

  return app;
}
