import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const institutionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    logoUrl: { type: String, default: null },
    status: { type: String, enum: ["pending", "active", "suspended"], default: "pending" },
  },
  { timestamps: true },
);

export type InstitutionRecord = InferSchemaType<typeof institutionSchema>;
export const Institution =
  (models.Institution as Model<InstitutionRecord>) ||
  model<InstitutionRecord>("Institution", institutionSchema);
