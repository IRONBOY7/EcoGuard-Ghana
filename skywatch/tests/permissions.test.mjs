import assert from "node:assert/strict";
import test from "node:test";
import { canAccessSubject } from "../src/lib/permissions.ts";

const orgId = "663f1a2b3c4d5e6f70819203";
const userId = "663f1a2b3c4d5e6f70819204";

test("active admin can access any subject", () => {
  assert.equal(canAccessSubject({ role: "admin", status: "active", orgId: null }, "institution", "any", userId), true);
});

test("pending and suspended users are denied", () => {
  assert.equal(canAccessSubject({ role: "institution", status: "pending", orgId }, "institution", orgId, userId), false);
  assert.equal(canAccessSubject({ role: "institution", status: "suspended", orgId }, "institution", orgId, userId), false);
});

test("institution users can only access their own org", () => {
  const context = { role: "institution", status: "active", orgId };
  assert.equal(canAccessSubject(context, "institution", orgId, userId), true);
  assert.equal(canAccessSubject(context, "institution", "other-org", userId), false);
  assert.equal(canAccessSubject(context, "community", orgId, userId), false);
});

test("community users can only access their own community", () => {
  const context = { role: "community", status: "active", orgId };
  assert.equal(canAccessSubject(context, "community", orgId, userId), true);
  assert.equal(canAccessSubject(context, "community", "other-org", userId), false);
});

test("user subjects are visible only to that user unless admin", () => {
  assert.equal(canAccessSubject({ role: "institution", status: "active", orgId }, "user", userId, userId), true);
  assert.equal(canAccessSubject({ role: "institution", status: "active", orgId }, "user", "someone-else", userId), false);
});
