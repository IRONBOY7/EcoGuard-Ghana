"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import type { Role } from "@/lib/types";

const GATES: { role: Role; title: string; copy: string; color: string }[] = [
  { role: "admin", title: "Admin", copy: "Fleet, access, audit", color: "#FFB020" },
  { role: "community", title: "Community", copy: "Shared feeds & reports", color: "#7FB069" },
  { role: "institution", title: "Institution", copy: "Multi-feed command deck", color: "#4C7DFF" },
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const reduceMotion = useReducedMotion();
  const initialRole = (params.get("role") as Role | null) || "admin";
  const [role, setRole] = useState<Role>(
    GATES.some((gate) => gate.role === initialRole) ? initialRole : "admin",
  );
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [devCode, setDevCode] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setDevCode("");
    setLoading(true);
    try {
      const result = await apiFetch<{ devCode?: string; role: Role }>("/api/auth/request-otp", {
        method: "POST",
        body: JSON.stringify({ email, role }),
      });
      if (result.devCode) sessionStorage.setItem("skywatch_dev_otp", result.devCode);
      setDevCode(result.devCode || "");
      router.push(`/verify?email=${encodeURIComponent(email)}&role=${result.role}`);
    } catch (err) {
      if (err instanceof ClientApiError && err.code === "COOLDOWN") {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Could not send code");
      }
      if (err instanceof ClientApiError && err.code === "RATE_LIMITED") setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-shell" data-role={role} style={{ display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ width: "min(880px, 100%)", position: "relative", zIndex: 1 }}>
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ textAlign: "center", marginBottom: 42 }}
        >
          <div className="eyebrow" style={{ fontSize: 11 }}>AERIAL OBSERVATORY / LIVE FEED NETWORK</div>
          <div className="brand" style={{ fontSize: "clamp(52px, 9vw, 92px)" }}>
            SKY<span>WATCH</span>
          </div>
          <p className="muted" style={{ maxWidth: 520, margin: "14px auto 0" }}>
            One live aerial view. Three ways to watch it. Choose your gate to begin.
          </p>
        </motion.div>

        <div className="row wrap" style={{ alignItems: "stretch", gap: 14 }}>
          {GATES.map((gate, index) => (
            <motion.button
              key={gate.role}
              type="button"
              className="gate"
              style={{ ["--gate-color" as string]: gate.color }}
              data-selected={role === gate.role}
              onClick={() => setRole(gate.role)}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : index * 0.06, duration: 0.34 }}
              whileHover={reduceMotion ? undefined : { y: -4 }}
            >
              <span className="mono muted" style={{ fontSize: 10, letterSpacing: "0.16em" }}>
                0{index + 1} / {gate.role.toUpperCase()}
              </span>
              <h3 style={{ marginTop: 18 }}>{gate.title}</h3>
              <p>{gate.copy}</p>
            </motion.button>
          ))}
        </div>

        <motion.form
          className="panel"
          onSubmit={submit}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: reduceMotion ? 0 : 0.18 }}
          style={{ marginTop: 22, maxWidth: 520, marginInline: "auto" }}
        >
          <div className="eyebrow">ENTER EMAIL / {role.toUpperCase()} GATE</div>
          <div className="row" style={{ alignItems: "flex-end", gap: 10 }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                className="input"
                type="email"
                required
                autoComplete="email"
                placeholder="you@organisation.org"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <button className="btn btn-solid" type="submit" disabled={loading}>
              {loading ? "Sending…" : "Send OTP →"}
            </button>
          </div>
          {error && <p className="mono" style={{ color: "var(--alert)", marginBottom: 0 }}>{error}</p>}
          {devCode && <p className="mono muted">Dev code: {devCode}</p>}
          <p className="mono muted" style={{ fontSize: 10, marginBottom: 0 }}>
            Passwordless · hashed OTP · 10 minute expiry · rate limited
          </p>
        </motion.form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }} className="mono">LOADING PORTAL…</div>}>
      <LoginForm />
    </Suspense>
  );
}
