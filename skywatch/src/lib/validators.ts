import { z } from "zod";

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid id");

export const requestOtpSchema = z.object({
  email: z.email().max(254),
  role: z.enum(["admin", "institution", "community"]),
});

export const verifyOtpSchema = z.object({
  email: z.email().max(254),
  otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const droneSchema = z.object({
  name: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  status: z.enum(["active", "offline", "maintenance"]).optional(),
  ingestMode: z.enum(["primary", "fallback", "simulated"]),
  protocol: z.enum(["rtmp", "rtsp", "srt", "whip"]),
  sourceLabel: z.string().trim().max(120).optional(),
  mavlinkEnabled: z.boolean().optional(),
  mavlinkTransport: z.enum(["udp", "tcp", "serial"]).optional(),
  mavlinkEndpoint: z.string().trim().max(160).optional(),
  mavlinkBaud: z.number().int().positive().optional(),
});

export const streamSchema = z.object({
  droneId: objectId,
  path: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/, "Use letters, numbers, - or _"),
  label: z.string().trim().min(1).max(120),
  state: z.enum(["live", "offline"]).optional(),
  visibility: z.enum(["private", "assigned"]).optional(),
});

export const accessSchema = z.object({
  streamId: objectId,
  subjectType: z.enum(["institution", "community", "user"]),
  subjectId: objectId,
});

export const approvalSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export const orgSchema = z.object({
  name: z.string().trim().min(1).max(120),
  status: z.enum(["pending", "active", "suspended"]).optional(),
});

export const snapshotSchema = z.object({
  streamId: objectId,
  cloudinaryUrl: z.url().max(500),
  publicId: z.string().trim().min(1).max(200),
  annotation: z.string().trim().max(400).optional(),
});

export const incidentSchema = z.object({
  streamId: objectId,
  severity: z.enum(["low", "medium", "high", "critical"]),
  note: z.string().trim().min(1).max(1000),
  snapshotId: objectId.optional(),
  status: z.enum(["open", "acknowledged", "closed"]).optional(),
});

export const uploadSchema = z.object({
  kind: z.enum(["avatars", "logos", "snapshots"]),
  publicId: z.string().trim().max(120).optional(),
});

export const tokenRequestSchema = z.object({
  streamId: objectId,
});

export const objectIdSchema = objectId;
