import mongoose from "mongoose";
import { config } from "./config.js";
import { logger } from "./index.js";

export async function connectDB() {
  try {
    await mongoose.connect(config.mongoUri);
    logger.info("Connected to MongoDB");
  } catch (err) {
    logger.error({ err }, "Failed to connect to MongoDB");
    process.exit(1);
  }
}
