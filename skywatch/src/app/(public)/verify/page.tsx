"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import type { Role } from "@/lib/types";

function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const reduceMotion = useReducedMotion();
  const email = params.get("email") || "";
  const role = (params.get("role") as Role) || "admin";
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [seconds, setSeconds] = useState(45);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [devCode, setDevCode] = useState("");
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const stored = sessionStorage.getItem("skywatch_dev_otp");
    if (stored) setDevCode(stored);
    if (seconds <= 0) return;
    const timer = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  function setDigit(index: number, value: string) {
    const clean = value.replace(/\D/g, "");
    setError("");
    if (!clean) {
      setDigits((current) => current.map((digit, i) => (i === index ? "" : digit)));
      return;
    }
    if (clean.length > 1) {
      const chars = clean.slice(0, 6 - index).split("");
      setDigits((current) => {
        const next = [...current];
        chars.forEach((char, offset) => {
          if (index + offset < 6) next[index + offset] = char;
        });
        return next;
      });
      inputs.current[Math.min(index + chars.length, 5)]?.focus();
      return;
    }
    setDigits((current) => current.map((digit, i) => (i === index ? clean : digit)));
    if (index < 5) inputs.current[index + 1]?.focus();
  }

  async function verify() {
    const otp = digits.join("");
    if (otp.length !== 6) {
      setError("Enter all six digits");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ status: string }>("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      });
      setSuccess(true);
      sessionStorage.removeItem("skywatch_dev_otp");
      setTimeout(() => {
        router.push(result.status === "active" ? `/${role}` : "/pending");
        router.refresh();
      }, reduceMotion ? 80 : 620);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError("");
    try {
      const result = await apiFetch<{ devCode?: string }>("/api/auth/request-otp", {
        method: "POST",
        body: JSON.stringify({ email, role }),
      });
      if (result.devCode) {
        setDevCode(result.devCode);
        sessionStorage.setItem("skywatch_dev_otp", result.devCode);
      }
      setSeconds(45);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Resend failed");
    }
  }

  const circumference = 2 * Math.PI * 18;

  return (
    <div className="app-shell" data-role={role} style={{ display: "grid", placeItems: "center", padding: 24 }}>
      <AnimatePresence mode="wait">
        {success ? (
          <motion.div
            key="success"
            className="panel"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            style={{ textAlign: "center", padding: 48, position: "relative", zIndex: 1 }}
          >
            <div className="radar" style={{ margin: "0 auto 20px" }} aria-hidden="true" />
            <div className="eyebrow">IDENTITY CONFIRMED</div>
            <h1 className="page-title">Opening flight deck</h1>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            className="panel"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36 }}
            style={{ width: "min(560px, 100%)", position: "relative", zIndex: 1 }}
          >
            <div className="eyebrow">SIX DIGIT CHALLENGE / {role.toUpperCase()}</div>
            <h1 className="page-title" style={{ fontSize: 38 }}>Verify your code</h1>
            <p className="muted mono">Sent to {email}</p>

            {devCode && (
              <div className="badge badge-accent" style={{ marginBottom: 18 }}>
                DEV OTP {devCode}
              </div>
            )}

            <div className="row" style={{ gap: 8, margin: "26px 0" }}>
              {digits.map((digit, index) => (
                <motion.input
                  key={index}
                  ref={(element) => {
                    inputs.current[index] = element;
                  }}
                  className="otp-cell"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={6}
                  value={digit}
                  onChange={(event) => setDigit(index, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Backspace" && !digits[index] && index > 0) {
                      inputs.current[index - 1]?.focus();
                    }
                    if (event.key === "Enter") void verify();
                  }}
                  animate={digit ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  transition={{ duration: 0.18 }}
                  aria-label={`Digit ${index + 1}`}
                />
              ))}
            </div>

            {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

            <div className="spread" style={{ marginTop: 18 }}>
              <button className="btn btn-ghost" type="button" onClick={() => router.push("/login")}>
                ← Back
              </button>
              <div className="row">
                <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="var(--ink-line)" strokeWidth="2" />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - seconds / 45)}
                    transform="rotate(-90 22 22)"
                  />
                </svg>
                <button className="btn btn-sm" type="button" disabled={seconds > 0} onClick={() => void resend()}>
                  {seconds > 0 ? `Resend ${seconds}s` : "Resend"}
                </button>
                <button className="btn btn-solid" type="button" disabled={loading} onClick={() => void verify()}>
                  {loading ? "Checking…" : "Verify →"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }} className="mono">CHECKING CHALLENGE…</div>}>
      <VerifyForm />
    </Suspense>
  );
}
