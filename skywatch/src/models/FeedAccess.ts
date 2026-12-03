import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const feedAccessSchema = new Schema(
  {
    streamId: { type: Schema.Types.ObjectId, ref: "Stream", required: true },
    subjectType: { type: String, enum: ["institution", "community", "user"], required: true },
    subjectId: { type: Schema.Types.ObjectId, required: true },
    grantedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

feedAccessSchema.index({ streamId: 1, subjectType: 1, subjectId: 1 }, { unique: true });
feedAccessSchema.index({ subjectType: 1, subjectId: 1 });

export type FeedAccessRecord = InferSchemaType<typeof feedAccessSchema>;
export const FeedAccess =
  (models.FeedAccess as Model<FeedAccessRecord>) ||
  model<FeedAccessRecord>("FeedAccess", feedAccessSchema);
