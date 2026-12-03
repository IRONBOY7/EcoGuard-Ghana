#!/usr/bin/env bash
# Fallback ingest: HDMI capture card -> FFmpeg -> MediaMTX.
# Requires WiFiLink-RX and a USB HDMI capture card (not part of the primary setup).
set -euo pipefail

DEVICE="${CAPTURE_DEVICE:-/dev/video0}"
PROTOCOL="${MEDIAMTX_PUBLISH_PROTOCOL:-rtmp}"
URL="${MEDIAMTX_PUBLISH_URL:-rtmp://127.0.0.1:1935/live/test}"
SIZE="${CAPTURE_SIZE:-1280x720}"
FPS="${CAPTURE_FPS:-60}"

INPUT="-f v4l2 -video_size ${SIZE} -framerate ${FPS} -i ${DEVICE}"
ENCODE="-c:v libx264 -preset veryfast -tune zerolatency -g 30 -b:v 4M -pix_fmt yuv420p"

echo "[skywatch] fallback publisher ${DEVICE} -> ${PROTOCOL}"

case "$PROTOCOL" in
  rtmp) exec ffmpeg $INPUT $ENCODE -f flv "$URL" ;;
  rtsp) exec ffmpeg $INPUT $ENCODE -f rtsp -rtsp_transport tcp "$URL" ;;
  srt)  exec ffmpeg $INPUT $ENCODE -f mpegts "$URL" ;;
  whip) exec ffmpeg $INPUT $ENCODE -f whip -method POST "$URL" ;;
  *) echo "Unsupported protocol: $PROTOCOL" >&2; exit 1 ;;
esac
