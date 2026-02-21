import mongoose, { Schema } from "mongoose";

export interface ISyncState {
  _id: string;
  lastIndexedBlock: number;
  updatedAt: Date;
}

const SyncStateSchema = new Schema<ISyncState>(
  {
    _id: { type: String },
    lastIndexedBlock: { type: Number, required: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

export const SyncStateModel = mongoose.model<ISyncState>("SyncState", SyncStateSchema);

const SYNC_ID = "arbitrum-sepolia";

export async function getLastIndexedBlock(): Promise<number | null> {
  const state = await SyncStateModel.findById(SYNC_ID);
  return state?.lastIndexedBlock ?? null;
}

export async function setLastIndexedBlock(blockNumber: number): Promise<void> {
  await SyncStateModel.findByIdAndUpdate(
    SYNC_ID,
    { lastIndexedBlock: blockNumber, updatedAt: new Date() },
    { upsert: true }
  );
}
