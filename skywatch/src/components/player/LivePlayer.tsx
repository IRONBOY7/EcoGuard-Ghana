"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { MavlinkPanel } from "@/components/player/MavlinkPanel";

interface PlaybackGrant {
  token: string;
  path: string;
  whepUrl: string;
  hlsUrl: string;
  expiresAt: string;
}

type PlayerStatus = "connecting" | "live" | "hls" | "offline" | "unauthorized";

export function LivePlayer({
  streamId,
  label,
  compact = false,
  showSnapshot = false,
  showTelemetryPanel = false,
}: {
  streamId: string;
  label: string;
  compact?: boolean;
  showSnapshot?: boolean;
  showTelemetryPanel?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);
  const grantRef = useRef<PlaybackGrant | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const attemptRef = useRef(0);
  const startedRef = useRef(0);

  const [status, setStatus] = useState<PlayerStatus>("connecting");
  const [message, setMessage] = useState("ACQUIRING STREAM");
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [shutter, setShutter] = useState(false);
  const [notice, setNotice] = useState("");
  const reduceMotion = useReducedMotion();

  const cleanupConnection = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const scheduleRetry = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    attemptRef.current += 1;
    const delay = Math.min(30_000, 1000 * 2 ** Math.min(attemptRef.current, 5));
    timerRef.current = setTimeout(() => void connect(), delay + Math.random() * 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connectHls = useCallback(async (grant: PlaybackGrant) => {
    const video = videoRef.current;
    if (!video) return;
    cleanupConnection();
    const url = `${grant.hlsUrl}?token=${encodeURIComponent(grant.token)}`;

    try {
      const hlsModule = await import("hls.js");
      const Hls = hlsModule.default;
      if (Hls.isSupported()) {
        const hls = new Hls({ lowLatencyMode: true, backBufferLength: 30 });
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          void video.play().catch(() => undefined);
          setLatencyMs(null);
          setStatus("hls");
          setMessage("HLS DELAYED");
          attemptRef.current = 0;
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setStatus("offline");
            setMessage("SIGNAL LOST");
            scheduleRetry();
          }
        });
        hlsRef.current = hls;
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url;
        await video.play().catch(() => undefined);
        setStatus("hls");
        setMessage("HLS DELAYED");
      } else {
        throw new Error("HLS unsupported");
      }
    } catch {
      setStatus("offline");
      setMessage("SIGNAL LOST");
      scheduleRetry();
    }
  }, [cleanupConnection, scheduleRetry]);

  const connectWhep = useCallback(
    async (grant: PlaybackGrant) => {
      const video = videoRef.current;
      if (!video || !window.RTCPeerConnection) {
        await connectHls(grant);
        return;
      }

      cleanupConnection();
      startedRef.current = performance.now();
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });

      pc.ontrack = (event) => {
        if (!video.srcObject) {
          video.srcObject = event.streams[0] ?? null;
          void video.play().catch(() => undefined);
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          if (grantRef.current) void connectHls(grantRef.current);
        }
      };

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await new Promise<void>((resolve) => {
          if (pc.iceGatheringState === "complete") return resolve();
          const check = () => {
            if (pc.iceGatheringState === "complete") {
              pc.removeEventListener("icegatheringstatechange", check);
              resolve();
            }
          };
          pc.addEventListener("icegatheringstatechange", check);
          setTimeout(resolve, 2500);
        });

        const response = await fetch(grant.whepUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/sdp",
            Authorization: `Bearer ${grant.token}`,
          },
          body: pc.localDescription?.sdp || "",
        });

        if (!response.ok) throw new Error(`WHEP ${response.status}`);
        const sdp = await response.text();
        await pc.setRemoteDescription({ type: "answer", sdp });

        video.onplaying = () => {
          setLatencyMs(Math.round(performance.now() - startedRef.current));
        };
        setStatus("live");
        setMessage("LIVE");
        attemptRef.current = 0;
      } catch {
        await connectHls(grant);
      }
    },
    [cleanupConnection, connectHls],
  );

  const connect = useCallback(async () => {
    setStatus("connecting");
    setMessage("ACQUIRING STREAM");
    try {
      const grant = await apiFetch<PlaybackGrant>(`/api/streams/${streamId}/token`, {
        method: "POST",
      });
      grantRef.current = grant;
      await connectWhep(grant);
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 403) {
        setStatus("unauthorized");
        setMessage("FEED NOT AVAILABLE");
        return;
      }
      setStatus("offline");
      setMessage("SIGNAL LOST");
      scheduleRetry();
    }
  }, [connectWhep, scheduleRetry, streamId]);

  useEffect(() => {
    void connect();

    refreshRef.current = setInterval(async () => {
      if (!grantRef.current) return;
      try {
        const grant = await apiFetch<PlaybackGrant>(`/api/streams/${streamId}/token`, {
          method: "POST",
        });
        grantRef.current = grant;
        if (status === "hls") await connectHls(grant);
      } catch {
        /* keep current session until it expires */
      }
    }, 50_000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (refreshRef.current) clearInterval(refreshRef.current);
      cleanupConnection();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamId]);

  async function snapshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setNotice("No frame available yet");
      return;
    }
    setShutter(true);
    setTimeout(() => setShutter(false), 280);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")?.drawImage(video, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.86),
      );
      if (!blob) throw new Error("Frame capture failed");

      const signature = await apiFetch<{
        cloudName: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        publicId: string;
        signature: string;
        url: string;
      }>("/api/upload/sign", {
        method: "POST",
        body: JSON.stringify({ kind: "snapshots" }),
      });

      const form = new FormData();
      form.append("file", blob, `${signature.publicId}.jpg`);
      form.append("api_key", signature.apiKey);
      form.append("timestamp", String(signature.timestamp));
      form.append("folder", signature.folder);
      form.append("public_id", signature.publicId);
      form.append("signature", signature.signature);

      const upload = await fetch(signature.url, { method: "POST", body: form });
      const uploaded = (await upload.json()) as { secure_url?: string; public_id?: string };
      if (!upload.ok || !uploaded.secure_url) {
        throw new Error((uploaded as { error?: { message?: string } }).error?.message || "Upload failed");
      }

      await apiFetch("/api/snapshots", {
        method: "POST",
        body: JSON.stringify({
          streamId,
          cloudinaryUrl: uploaded.secure_url,
          publicId: uploaded.public_id || signature.publicId,
        }),
      });
      setNotice("Snapshot saved");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Snapshot failed");
    } finally {
      setTimeout(() => setNotice(""), 3200);
    }
  }

  const isSignalLost = status === "offline" || status === "unauthorized";

  return (
    <div className="viewfinder" data-role-wrap="player">
      <video ref={videoRef} muted playsInline autoPlay aria-label={label} />
      <div className="scanline" aria-hidden="true" />
      {(["tl", "tr", "bl", "br"] as const).map((corner) => (
        <span key={corner} className={`corner ${corner}`} aria-hidden="true" />
      ))}

      {!isSignalLost && (
        <>
          <div className="rec">
            <i aria-hidden="true" /> REC {status === "hls" ? "/ DELAYED" : "/ LIVE"}
          </div>
          <div className="telemetry" suppressHydrationWarning>
            <span>
              <b>{label}</b>
            </span>
            <span>LAT {status === "live" && latencyMs !== null ? `${latencyMs}ms` : "—"}</span>
            <span>MODE {status === "hls" ? "HLS" : "WHEP"}</span>
            <span>UTC {new Date().toISOString().slice(11, 19)}</span>
          </div>
        </>
      )}

      {status === "hls" && <span className="badge badge-accent" style={{ position: "absolute", top: 18, right: 18, zIndex: 4 }}>HLS delayed</span>}

      <AnimatePresence>
        {isSignalLost && (
          <motion.div
            className="signal-lost"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="radar" aria-hidden="true" />
            <div className="mono" style={{ letterSpacing: "0.2em", color: "var(--alert)" }}>
              {message}
            </div>
            <div className="mono muted" style={{ fontSize: 10 }}>
              {status === "unauthorized" ? "NO ACCESS TO THIS FEED" : "AUTO-RETRY ENABLED"}
            </div>
            {status !== "unauthorized" && (
              <button className="btn btn-sm" type="button" onClick={() => void connect()}>
                Retry now
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {shutter && !reduceMotion && <span className="shutter" aria-hidden="true" />}

      {showSnapshot && (
        <div style={{ position: "absolute", top: 18, right: 18, zIndex: 5 }}>
          <button className="btn btn-sm" type="button" onClick={() => void snapshot()} disabled={isSignalLost}>
            Snapshot
          </button>
        </div>
      )}

      {notice && (
        <div className="badge badge-accent" style={{ position: "absolute", bottom: 58, left: 18, zIndex: 6 }}>
          {notice}
        </div>
      )}

      {showTelemetryPanel && <MavlinkPanel streamId={streamId} />}
    </div>
  );
}
