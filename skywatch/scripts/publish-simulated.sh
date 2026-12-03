#!/usr/bin/env bash
# Publish a synthetic FFmpeg stream to MediaMTX. No drone hardware required.
set -euo pipefail

PROTOCOL="${MEDIAMTX_PUBLISH_PROTOCOL:-rtmp}"
URL="${MEDIAMTX_PUBLISH_URL:-rtmp://127.0.0.1:1935/live/test}"
TOKEN="${MEDIAMTX_PUBLISH_TOKEN:-}"
WHIP_URL="${MEDIAMTX_WHIP_PUBLISH_URL:-}"
SRT_URL="${MEDIAMTX_SRT_PUBLISH_URL:-}"

VIDEO="-f lavfi -i testsrc2=size=1280x720:rate=30"
AUDIO="-f lavfi -i sine=frequency=440:sample_rate=48000"
ENCODE="-c:v libx264 -preset ultrafast -tune zerolatency -g 30 -b:v 2M -pix_fmt yuv420p -c:a aac -b:a 96k"

echo "[skywatch] simulated publisher -> ${PROTOCOL}"

case "$PROTOCOL" in
  rtmp)
    exec ffmpeg -re $VIDEO $AUDIO $ENCODE -f flv "$URL"
    ;;
  rtsp)
    exec ffmpeg -re $VIDEO $AUDIO $ENCODE -f rtsp -rtsp_transport tcp "$URL"
    ;;
  srt)
    TARGET="${SRT_URL:-$URL}"
    exec ffmpeg -re $VIDEO $AUDIO $ENCODE -f mpegts "$TARGET?streamid=publish:test:${TOKEN}"
    ;;
  whip)
    TARGET="${WHIP_URL:-$URL}"
    exec ffmpeg -re $VIDEO $AUDIO $ENCODE -f whip -method POST "$TARGET"
    ;;
  *)
    echo "Unsupported MEDIAMTX_PUBLISH_PROTOCOL: $PROTOCOL" >&2
    exit 1
    ;;
esac
