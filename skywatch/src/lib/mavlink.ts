import dgram from "node:dgram";
import net from "node:net";
import type { Telemetry } from "@/lib/types";

export interface MavlinkState extends Telemetry {
  connected: boolean;
  heartbeat: boolean;
  packets: number;
}

const state: MavlinkState = {
  connected: false,
  heartbeat: false,
  packets: 0,
};

class MavlinkParser {
  private buffer = Buffer.alloc(0);

  push(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      if (!this.readFrame()) break;
    }
  }

  private readFrame(): boolean {
    const start = this.buffer.findIndex((byte) => byte === 0xfd || byte === 0xfe);
    if (start < 0) {
      this.buffer = Buffer.alloc(0);
      return false;
    }
    if (start > 0) this.buffer = this.buffer.subarray(start);
    if (this.buffer.length < 6) return false;

    const v2 = this.buffer[0] === 0xfd;
    const headerLength = v2 ? 10 : 6;
    if (this.buffer.length < headerLength) return false;

    const payloadLength = this.buffer[1];
    const total = headerLength + payloadLength + 2;
    if (this.buffer.length < total) return false;

    const frame = this.buffer.subarray(0, total);
    this.buffer = this.buffer.subarray(total);

    const messageId = v2 ? frame.readUIntLE(7, 3) : frame[5];
    const payload = frame.subarray(headerLength, headerLength + payloadLength);
    this.apply(messageId, payload);
    return true;
  }

  private apply(messageId: number, payload: Buffer): void {
    state.connected = true;
    state.packets += 1;
    state.updatedAt = new Date().toISOString();

    if (messageId === 0) {
      state.heartbeat = true;
      return;
    }

    if (messageId === 33 && payload.length >= 30) {
      state.lat = payload.readInt32LE(4) / 1e7;
      state.lon = payload.readInt32LE(8) / 1e7;
      state.altM = payload.readInt32LE(12) / 1000;
      state.headingDeg = payload.readUInt16LE(28) / 100;
      return;
    }

    if (messageId === 74 && payload.length >= 16) {
      state.headingDeg = (payload.readFloatLE(12) * 180) / Math.PI;
      return;
    }

    if (messageId === 147 && payload.length >= 35) {
      state.batteryPct = payload.readInt8(34);
    }
  }
}

const parser = new MavlinkParser();
let startPromise: Promise<void> | null = null;

function endpointParts(endpoint: string): { host: string; port: number } {
  const [host, portValue] = endpoint.split(":");
  return { host: host || "127.0.0.1", port: Number(portValue || 14550) };
}

async function startUdp(endpoint: string): Promise<void> {
  const { port } = endpointParts(endpoint);
  const socket = dgram.createSocket("udp4");
  socket.on("message", (message: Buffer) => parser.push(message));
  socket.on("error", (error: Error) => {
    state.connected = false;
    console.error("[skywatch] MAVLink UDP error", error.message);
  });
  await new Promise<void>((resolve, reject) => {
    socket.once("error", reject);
    socket.bind(port, () => {
      socket.off("error", reject);
      resolve();
    });
  });
}

async function startTcp(endpoint: string): Promise<void> {
  const { host, port } = endpointParts(endpoint);
  const socket = net.createConnection({ host, port });
  socket.on("data", (chunk: Buffer) => parser.push(chunk));
  socket.on("error", (error: Error) => {
    state.connected = false;
    console.error("[skywatch] MAVLink TCP error", error.message);
  });
  socket.on("close", () => {
    state.connected = false;
  });
  await new Promise<void>((resolve) => {
    socket.once("connect", resolve);
    socket.once("error", () => resolve());
  });
}

async function startSerial(endpoint: string, baud: number): Promise<void> {
  let SerialPortClass: typeof import("serialport").SerialPort;
  try {
    ({ SerialPort: SerialPortClass } = await import("serialport"));
  } catch {
    throw new Error("Serial MAVLink input requires: npm install serialport");
  }

  const port = new SerialPortClass({ path: endpoint, baudRate: baud });
  port.on("data", (chunk: Buffer) => parser.push(chunk));
  port.on("error", (error: Error) => {
    state.connected = false;
    console.error("[skywatch] MAVLink serial error", error.message);
  });
  port.on("close", () => {
    state.connected = false;
  });
}

async function startTransport(): Promise<void> {
  const transport = process.env.MAVLINK_TRANSPORT || "udp";
  const endpoint = process.env.MAVLINK_ENDPOINT || "127.0.0.1:14550";
  const baud = Number(process.env.MAVLINK_BAUD || 57600);

  if (transport === "udp") return startUdp(endpoint);
  if (transport === "tcp") return startTcp(endpoint);
  if (transport === "serial") return startSerial(endpoint, baud);
  throw new Error(`Unsupported MAVLINK_TRANSPORT: ${transport}`);
}

export async function getMavlinkState(): Promise<MavlinkState> {
  if (process.env.MAVLINK_ENABLED !== "true") return { ...state };
  if (!startPromise) {
    startPromise = startTransport().catch((error: Error) => {
      startPromise = null;
      console.error("[skywatch] MAVLink bridge failed to start", error.message);
    });
  }
  await startPromise;
  return { ...state };
}

export function setMavlinkOffline(): void {
  state.connected = false;
}
