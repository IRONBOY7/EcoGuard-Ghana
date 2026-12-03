import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ["admin", "institution", "community"], required: true },
    status: { type: String, enum: ["pending", "active", "suspended"], default: "pending" },
    orgId: { type: Schema.Types.ObjectId, default: null },
    avatarUrl: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.index({ role: 1, status: 1, orgId: 1 });

export type UserRecord = InferSchemaType<typeof userSchema>;
export const User: Model<UserRecord> = (models.User as Model<UserRecord>) || model<UserRecord>("User", userSchema);
