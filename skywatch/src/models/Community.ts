import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const communitySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    logoUrl: { type: String, default: null },
    status: { type: String, enum: ["pending", "active", "suspended"], default: "pending" },
  },
  { timestamps: true },
);

export type CommunityRecord = InferSchemaType<typeof communitySchema>;
export const Community =
  (models.Community as Model<CommunityRecord>) ||
  model<CommunityRecord>("Community", communitySchema);
