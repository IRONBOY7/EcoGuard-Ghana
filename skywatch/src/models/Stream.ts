import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const streamSchema = new Schema(
  {
    droneId: { type: Schema.Types.ObjectId, ref: "Drone", required: true, index: true },
    path: { type: String, required: true, unique: true, trim: true },
    label: { type: String, required: true, trim: true },
    state: { type: String, enum: ["live", "offline"], default: "offline" },
    visibility: { type: String, enum: ["private", "assigned"], default: "assigned" },
    telemetry: {
      latencyMs: Number,
      bitrateKbps: Number,
      batteryPct: Number,
      lat: Number,
      lon: Number,
      altM: Number,
      headingDeg: Number,
      groundSpeed: Number,
      updatedAt: Date,
    },
  },
  { timestamps: true },
);

streamSchema.index({ droneId: 1, state: 1 });

export type StreamRecord = InferSchemaType<typeof streamSchema>;
export const Stream: Model<StreamRecord> =
  (models.Stream as Model<StreamRecord>) || model<StreamRecord>("Stream", streamSchema);
