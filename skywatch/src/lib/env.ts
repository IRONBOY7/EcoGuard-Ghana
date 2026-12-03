export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export function optionalEnv(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export function publicEnv(name: string, fallback = ""): string {
  const value = process.env[name] ?? fallback;
  if (typeof window !== "undefined" && name.startsWith("MEDIAMTX_")) {
    throw new Error(`Secret ${name} cannot be read from the client`);
  }
  return value;
}
