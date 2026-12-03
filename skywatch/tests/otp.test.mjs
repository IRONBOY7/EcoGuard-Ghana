import assert from "node:assert/strict";
import test from "node:test";
import { compareOtpHash, generateOtp, generateSalt, hashOtp, otpExpiry } from "../src/lib/otp.ts";

test("generates a six digit code including leading zeros", () => {
  for (let i = 0; i < 200; i += 1) {
    assert.match(generateOtp(), /^\d{6}$/);
  }
});

test("hash is deterministic for code + salt + pepper", () => {
  const salt = generateSalt();
  assert.equal(hashOtp("123456", salt, "pepper"), hashOtp("123456", salt, "pepper"));
  assert.notEqual(hashOtp("123456", salt, "pepper"), hashOtp("123457", salt, "pepper"));
  assert.notEqual(hashOtp("123456", generateSalt(), "pepper"), hashOtp("123456", salt, "pepper"));
});

test("compare rejects wrong codes and wrong pepper", () => {
  const salt = generateSalt();
  const hash = hashOtp("004321", salt, "pepper");
  assert.equal(compareOtpHash("004321", salt, hash, "pepper"), true);
  assert.equal(compareOtpHash("004322", salt, hash, "pepper"), false);
  assert.equal(compareOtpHash("004321", salt, hash, "other"), false);
});

test("expiry is in the future by the requested minutes", () => {
  const before = Date.now();
  const expiry = otpExpiry(10);
  assert.ok(expiry.getTime() >= before + 10 * 60_000 - 1000);
  assert.ok(expiry.getTime() <= Date.now() + 10 * 60_000 + 1000);
});
