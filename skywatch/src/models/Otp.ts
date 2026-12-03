import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const otpSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, index: true },
    hash: { type: String, required: true },
    salt: { type: String, required: true },
    attempts: { type: Number, default: 0, min: 0, max: 5 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ email: 1, createdAt: -1 });

export type OtpRecord = InferSchemaType<typeof otpSchema>;
export const Otp: Model<OtpRecord> = (models.Otp as Model<OtpRecord>) || model<OtpRecord>("Otp", otpSchema);
