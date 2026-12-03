"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Member { _id: string; email: string; name: string; status: string; createdAt: string }

export default function TeamPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const data = await apiFetch<{ members: Member[] }>("/api/team");
    setMembers(data.members);
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiFetch("/api/team", { method: "POST", body: JSON.stringify({ email, name }) });
      setEmail("");
      setName("");
      setNotice("Invitation created — user is pending Admin approval.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    }
  }

  return (
    <div>
      <div className="eyebrow">INSTITUTION / TEAM</div>
      <h1 className="page-title" style={{ marginBottom: 6 }}>Your team</h1>
      <p className="muted" style={{ marginBottom: 24 }}>Invite colleagues. They remain pending until an Admin approves them.</p>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}
      {notice && <p className="mono" style={{ color: "var(--accent)" }}>{notice}</p>}

      <div className="split">
        <form className="panel" onSubmit={invite}>
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="name">Name</label>
            <input id="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="email">Email</label>
            <input id="email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button className="btn btn-solid" type="submit">+ Invite member</button>
        </form>

        <div className="panel">
          {members.map((member, index) => (
            <motion.div
              key={member._id}
              className="spread"
              style={{ padding: "12px 0", borderBottom: "1px solid var(--ink-line)" }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div>
                <div>{member.name}</div>
                <div className="mono muted" style={{ fontSize: 10 }}>{member.email}</div>
              </div>
              <span className={`badge ${member.status === "active" ? "badge-accent" : ""}`}>{member.status.toUpperCase()}</span>
            </motion.div>
          ))}
          {members.length === 0 && <p className="muted">No team members yet.</p>}
        </div>
      </div>
    </div>
  );
}
