import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const snapshotSchema = new Schema(
  {
    streamId: { type: Schema.Types.ObjectId, ref: "Stream", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    cloudinaryUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    annotation: { type: String, default: null },
  },
  { timestamps: true },
);

snapshotSchema.index({ streamId: 1, createdAt: -1 });

export type SnapshotRecord = InferSchemaType<typeof snapshotSchema>;
export const Snapshot =
  (models.Snapshot as Model<SnapshotRecord>) || model<SnapshotRecord>("Snapshot", snapshotSchema);
