import mongoose, { Schema, type Document } from "mongoose";

export interface IEvent extends Document {
  id: string;
  eventName: string;
  txHash: string;
  logIndex: number;
  blockNumber: number;
  // Event-specific fields
  transferId?: string;
  sender?: string;
  receiver?: string;
  token?: string;
  swapper?: string;
  provider?: string;
  user?: string;
  encToken?: string;
  tokenIn?: string;
  poolId?: string;
  amount?: string;
  dstEid?: number;
  threshold?: string;
  result?: boolean;
}

const EventSchema = new Schema<IEvent>(
  {
    id: { type: String, required: true, unique: true },
    eventName: { type: String, required: true, index: true },
    txHash: { type: String, required: true, index: true },
    logIndex: { type: Number, required: true },
    blockNumber: { type: Number, required: true, index: true },
    transferId: { type: String, sparse: true },
    sender: { type: String, sparse: true },
    receiver: { type: String, sparse: true },
    token: { type: String, sparse: true },
    swapper: { type: String, sparse: true },
    provider: { type: String, sparse: true },
    user: { type: String, sparse: true },
    encToken: { type: String, sparse: true },
    tokenIn: { type: String, sparse: true },
    poolId: { type: String, sparse: true },
    amount: { type: String, sparse: true },
    dstEid: { type: Number, sparse: true },
    threshold: { type: String, sparse: true },
    result: { type: Boolean, sparse: true },
  },
  { timestamps: false }
);

// Compound indexes for efficient queries
EventSchema.index({ sender: 1, blockNumber: -1 });
EventSchema.index({ receiver: 1, blockNumber: -1 });
EventSchema.index({ user: 1, blockNumber: -1 });
EventSchema.index({ swapper: 1, blockNumber: -1 });
EventSchema.index({ provider: 1, blockNumber: -1 });
EventSchema.index({ transferId: 1, eventName: 1 });

export const EventModel = mongoose.model<IEvent>("Event", EventSchema);
