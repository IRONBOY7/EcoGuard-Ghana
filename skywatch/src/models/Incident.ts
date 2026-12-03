import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const incidentSchema = new Schema(
  {
    streamId: { type: Schema.Types.ObjectId, ref: "Stream", required: true, index: true },
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    severity: { type: String, enum: ["low", "medium", "high", "critical"], required: true },
    note: { type: String, required: true, trim: true },
    snapshotId: { type: Schema.Types.ObjectId, ref: "Snapshot", default: null },
    status: { type: String, enum: ["open", "acknowledged", "closed"], default: "open" },
  },
  { timestamps: true },
);

incidentSchema.index({ streamId: 1, createdAt: -1 });
incidentSchema.index({ reporterId: 1, status: 1 });

export type IncidentRecord = InferSchemaType<typeof incidentSchema>;
export const Incident =
  (models.Incident as Model<IncidentRecord>) || model<IncidentRecord>("Incident", incidentSchema);
