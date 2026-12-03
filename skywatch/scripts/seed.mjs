import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
const adminEmail = process.env.SEED_ADMIN_EMAIL;

if (!uri) throw new Error("MONGODB_URI is required");
if (!adminEmail) throw new Error("SEED_ADMIN_EMAIL is required");

await mongoose.connect(uri);

const db = mongoose.connection.db;

async function upsert(collection, filter, document) {
  const result = await db.collection(collection).updateOne(filter, { $set: document }, { upsert: true });
  const doc = await db.collection(collection).findOne(filter);
  return { id: doc._id, upserted: Boolean(result.upsertedId) };
}

const admin = await upsert(
  "users",
  { email: adminEmail.toLowerCase() },
  {
    email: adminEmail.toLowerCase(),
    name: "Skywatch Admin",
    role: "admin",
    status: "active",
    orgId: null,
    avatarUrl: null,
    updatedAt: new Date(),
  },
);

const institution = await upsert(
  "institutions",
  { name: "Coastal Monitoring Unit" },
  { name: "Coastal Monitoring Unit", status: "active", logoUrl: null, updatedAt: new Date() },
);

const community = await upsert(
  "communities",
  { name: "Ridge Watch Community" },
  { name: "Ridge Watch Community", status: "active", logoUrl: null, updatedAt: new Date() },
);

const drone = await upsert(
  "drones",
  { name: "RunCam Survey 01" },
  {
    name: "RunCam Survey 01",
    model: "RunCam WiFiLink (OpenIPC)",
    status: "active",
    lastSeen: new Date(),
    ingest: {
      mode: process.env.INGEST_MODE || "simulated",
      protocol: process.env.MEDIAMTX_PUBLISH_PROTOCOL || "rtmp",
      sourceLabel: "laptop / fpv4win",
    },
    mavlink: { enabled: process.env.MAVLINK_ENABLED === "true", transport: "udp", endpoint: "127.0.0.1:14550", baud: 57600 },
    updatedAt: new Date(),
  },
);

const stream = await upsert(
  "streams",
  { path: "north-ridge" },
  {
    droneId: drone.id,
    path: "north-ridge",
    label: "North Ridge",
    state: "offline",
    visibility: "assigned",
    updatedAt: new Date(),
  },
);

for (const [subjectType, subjectId] of [
  ["institution", institution.id],
  ["community", community.id],
]) {
  await upsert(
    "feedaccesses",
    { streamId: stream.id, subjectType, subjectId },
    { streamId: stream.id, subjectType, subjectId, grantedBy: admin.id, updatedAt: new Date() },
  );
}

const demoUser = await upsert(
  "users",
  { email: "operator@example.com" },
  {
    email: "operator@example.com",
    name: "Demo Operator",
    role: "institution",
    status: "active",
    orgId: institution.id,
    avatarUrl: null,
    updatedAt: new Date(),
  },
);

await upsert(
  "users",
  { email: "member@example.com" },
  {
    email: "member@example.com",
    name: "Demo Community Member",
    role: "community",
    status: "active",
    orgId: community.id,
    avatarUrl: null,
    updatedAt: new Date(),
  },
);

console.log(
  JSON.stringify(
    {
      ok: true,
      admin: adminEmail.toLowerCase(),
      institution: institution.id.toString(),
      community: community.id.toString(),
      drone: drone.id.toString(),
      stream: "north-ridge",
      demoUsers: [demoUser.id.toString()],
    },
    null,
    2,
  ),
);

await mongoose.disconnect();
