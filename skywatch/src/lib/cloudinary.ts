import { v2 as cloudinary } from "cloudinary";
import { requireEnv } from "@/lib/env";

export type UploadKind = "avatars" | "logos" | "snapshots";

export function configureCloudinary(): void {
  cloudinary.config({
    cloud_name: requireEnv("CLOUDINARY_CLOUD_NAME"),
    api_key: requireEnv("CLOUDINARY_API_KEY"),
    api_secret: requireEnv("CLOUDINARY_API_SECRET"),
    secure: true,
  });
}

export function signUpload(kind: UploadKind, publicId?: string) {
  configureCloudinary();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `skywatch/${kind}`;
  const id = publicId?.replace(/[^a-zA-Z0-9_-]/g, "") || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const params = { timestamp, folder, public_id: id };
  const signature = cloudinary.utils.api_sign_request(
    params,
    requireEnv("CLOUDINARY_API_SECRET"),
  );

  return {
    cloudName: requireEnv("CLOUDINARY_CLOUD_NAME"),
    apiKey: requireEnv("CLOUDINARY_API_KEY"),
    timestamp,
    folder,
    publicId: id,
    signature,
    url: `https://api.cloudinary.com/v1_1/${requireEnv("CLOUDINARY_CLOUD_NAME")}/image/upload`,
  };
}
