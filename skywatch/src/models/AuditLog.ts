import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    action: { type: String, required: true },
    target: {
      type: { type: String, required: true },
      id: { type: String, required: true },
    },
    metadata: { type: Schema.Types.Mixed, default: null },
    at: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

auditLogSchema.index({ at: -1, actorId: 1 });

export type AuditLogRecord = InferSchemaType<typeof auditLogSchema>;
export const AuditLog =
  (models.AuditLog as Model<AuditLogRecord>) || model<AuditLogRecord>("AuditLog", auditLogSchema);
