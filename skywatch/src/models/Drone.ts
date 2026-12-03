import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const droneSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "offline", "maintenance"], default: "active" },
    lastSeen: { type: Date, default: null },
    ingest: {
      mode: { type: String, enum: ["primary", "fallback", "simulated"], default: "primary" },
      protocol: { type: String, enum: ["rtmp", "rtsp", "srt", "whip"], default: "rtmp" },
      sourceLabel: { type: String, default: "laptop / fpv4win" },
    },
    mavlink: {
      enabled: { type: Boolean, default: false },
      transport: { type: String, enum: ["udp", "tcp", "serial"], default: "udp" },
      endpoint: { type: String, default: "" },
      baud: { type: Number, default: 57600 },
    },
  },
  { timestamps: true },
);

droneSchema.index({ status: 1, lastSeen: 1 });

export type DroneRecord = InferSchemaType<typeof droneSchema>;
export const Drone: Model<DroneRecord> =
  (models.Drone as Model<DroneRecord>) || model<DroneRecord>("Drone", droneSchema);
