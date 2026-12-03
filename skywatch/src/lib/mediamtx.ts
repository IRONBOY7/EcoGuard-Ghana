import { SignJWT, jwtVerify } from "jose";
import { requireEnv } from "@/lib/env";
import { ApiError } from "@/lib/errors";

function playbackSecret(): Uint8Array {
  return new TextEncoder().encode(requireEnv("MEDIAMTX_PLAYBACK_SECRET"));
}

export interface PlaybackGrant {
  token: string;
  path: string;
  whepUrl: string;
  hlsUrl: string;
  expiresAt: string;
}

export async function issuePlaybackToken(path: string, subjectId: string): Promise<PlaybackGrant> {
  if (!/^[a-zA-Z0-9_-]+$/.test(path)) {
    throw new ApiError(400, "INVALID_STREAM_PATH", "Invalid stream path");
  }

  const expires = Math.floor(Date.now() / 1000) + 60;
  const token = await new SignJWT({ path, kind: "playback" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(subjectId)
    .setIssuedAt()
    .setIssuer("skywatch-media")
    .setAudience("skywatch-playback")
    .setExpirationTime(expires)
    .sign(playbackSecret());

  const whepBase = (process.env.NEXT_PUBLIC_WHEP_BASE_URL || "").replace(/\/$/, "");
  const hlsBase = (process.env.NEXT_PUBLIC_HLS_BASE_URL || "").replace(/\/$/, "");

  return {
    token,
    path,
    whepUrl: `${whepBase}/${path}/whep`,
    hlsUrl: `${hlsBase}/${path}/index.m3u8`,
    expiresAt: new Date(expires * 1000).toISOString(),
  };
}

export async function verifyPlaybackToken(token: string, path?: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, playbackSecret(), {
      issuer: "skywatch-media",
      audience: "skywatch-playback",
    });
    if (payload.kind !== "playback" || typeof payload.path !== "string") return false;
    if (path && payload.path !== path) return false;
    return true;
  } catch {
    return false;
  }
}

export async function mediamtxHealthy(): Promise<boolean> {
  const api = process.env.MEDIAMTX_API_URL;
  if (!api) return false;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(`${api.replace(/\/$/, "")}/v3/paths/list`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
}
