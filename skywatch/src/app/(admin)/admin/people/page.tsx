"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface UserRow {
  _id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  orgId?: string | null;
}
interface OrgRow { _id: string; name: string; status: string }

export default function PeoplePage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [institutions, setInstitutions] = useState<OrgRow[]>([]);
  const [communities, setCommunities] = useState<OrgRow[]>([]);
  const [error, setError] = useState("");
  const [orgChoice, setOrgChoice] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [u, i, c] = await Promise.all([
      apiFetch<{ users: UserRow[] }>("/api/admin/users"),
      apiFetch<{ orgs: OrgRow[] }>("/api/admin/orgs?type=institution"),
      apiFetch<{ orgs: OrgRow[] }>("/api/admin/orgs?type=community"),
    ]);
    setUsers(u.users);
    setInstitutions(i.orgs);
    setCommunities(c.orgs);
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function update(user: UserRow, status: "active" | "suspended") {
    setError("");
    try {
      const orgId = orgChoice[user._id] || user.orgId;
      await apiFetch("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ id: user._id, status, ...(orgId ? { orgId } : {}) }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function setOrgStatus(type: "institution" | "community", org: OrgRow, status: "active" | "suspended") {
    setError("");
    try {
      await apiFetch("/api/admin/orgs", {
        method: "PATCH",
        body: JSON.stringify({ type, id: org._id, status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  const orgsFor = (role: string) => (role === "institution" ? institutions : communities);

  return (
    <div>
      <div className="eyebrow">ADMIN / PEOPLE</div>
      <h1 className="page-title" style={{ marginBottom: 6 }}>Approvals</h1>
      <p className="muted" style={{ marginBottom: 24 }}>Users and organisations awaiting a decision.</p>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        <section className="panel">
          <div className="eyebrow">ORGANISATIONS</div>
          {[
            { type: "institution" as const, rows: institutions },
            { type: "community" as const, rows: communities },
          ].map((group) => (
            <div key={group.type}>
              <div className="mono muted" style={{ fontSize: 10, margin: "12px 0 6px", letterSpacing: "0.14em" }}>
                {group.type.toUpperCase()}S
              </div>
              {group.rows.map((org, index) => (
                <motion.div
                  key={org._id}
                  className="spread"
                  style={{ padding: "10px 0", borderBottom: "1px solid var(--ink-line)" }}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div>
                    <div>{org.name}</div>
                    <div className="mono muted" style={{ fontSize: 10 }}>{org.status.toUpperCase()}</div>
                  </div>
                  <div className="row">
                    <button className="btn btn-sm" type="button" onClick={() => void setOrgStatus(group.type, org, "active")}>Approve</button>
                    <button className="btn btn-sm btn-danger" type="button" onClick={() => void setOrgStatus(group.type, org, "suspended")}>Suspend</button>
                  </div>
                </motion.div>
              ))}
            </div>
          ))}
        </section>

        <section className="panel">
          <div className="eyebrow">USERS</div>
          {users.map((user, index) => (
            <motion.div
              key={user._id}
              style={{ padding: "12px 0", borderBottom: "1px solid var(--ink-line)" }}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.04 }}
            >
              <div className="spread">
                <div>
                  <div>{user.name}</div>
                  <div className="mono muted" style={{ fontSize: 10 }}>{user.email} / {user.role.toUpperCase()} / {user.status.toUpperCase()}</div>
                </div>
                <span className={`badge ${user.status === "active" ? "badge-accent" : ""}`}>{user.status}</span>
              </div>
              {user.role !== "admin" && (
                <div className="row" style={{ marginTop: 10 }}>
                  <select
                    className="select"
                    aria-label={`Assign organisation for ${user.email}`}
                    value={orgChoice[user._id] || user.orgId || ""}
                    onChange={(event) => setOrgChoice({ ...orgChoice, [user._id]: event.target.value })}
                  >
                    <option value="">No organisation</option>
                    {orgsFor(user.role).map((org) => <option key={org._id} value={org._id}>{org.name}</option>)}
                  </select>
                  <button className="btn btn-sm" type="button" onClick={() => void update(user, "active")}>Approve</button>
                  <button className="btn btn-sm btn-danger" type="button" onClick={() => void update(user, "suspended")}>Suspend</button>
                </div>
              )}
            </motion.div>
          ))}
        </section>
      </div>
    </div>
  );
}
