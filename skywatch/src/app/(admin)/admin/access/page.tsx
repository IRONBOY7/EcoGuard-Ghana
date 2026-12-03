"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";

interface Stream { _id: string; label: string }
interface Org { _id: string; name: string }
interface Grant { _id: string; streamId: string; subjectType: string; subjectId: string }

export default function AccessPage() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [institutions, setInstitutions] = useState<Org[]>([]);
  const [communities, setCommunities] = useState<Org[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [subjectType, setSubjectType] = useState<"institution" | "community">("institution");
  const [subjectId, setSubjectId] = useState("");
  const [streamId, setStreamId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [s, i, c, g] = await Promise.all([
      apiFetch<{ streams: Stream[] }>("/api/admin/streams"),
      apiFetch<{ orgs: Org[] }>("/api/admin/orgs?type=institution"),
      apiFetch<{ orgs: Org[] }>("/api/admin/orgs?type=community"),
      apiFetch<{ grants: Grant[] }>("/api/admin/access"),
    ]);
    setStreams(s.streams);
    setInstitutions(i.orgs);
    setCommunities(c.orgs);
    setGrants(g.grants);
    setStreamId((current) => current || s.streams[0]?._id || "");
    setSubjectId((current) => current || i.orgs[0]?._id || "");
  }, []);

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, [load]);

  function subjects() {
    return subjectType === "institution" ? institutions : communities;
  }

  async function grant(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiFetch("/api/admin/access", {
        method: "POST",
        body: JSON.stringify({ streamId, subjectType, subjectId }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grant failed");
    }
  }

  async function revoke(item: Grant) {
    setError("");
    try {
      await apiFetch("/api/admin/access", {
        method: "DELETE",
        body: JSON.stringify({
          streamId: item.streamId,
          subjectType: item.subjectType,
          subjectId: item.subjectId,
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed");
    }
  }

  const labelFor = (type: string, id: string) => {
    const list = type === "institution" ? institutions : communities;
    return list.find((item) => item._id === id)?.name || id;
  };
  const streamLabel = (id: string) => streams.find((item) => item._id === id)?.label || id;

  return (
    <div>
      <div className="eyebrow">ADMIN / ACCESS</div>
      <h1 className="page-title" style={{ marginBottom: 6 }}>Access map</h1>
      <p className="muted" style={{ marginBottom: 24 }}>Grant a feed to an organisation. Every change is audited.</p>
      {error && <p className="mono" style={{ color: "var(--alert)" }}>{error}</p>}

      <form className="panel" onSubmit={grant} style={{ marginBottom: 20 }}>
        <div className="grid grid-cards">
          <div className="field">
            <label htmlFor="stream">Stream</label>
            <select id="stream" className="select" required value={streamId} onChange={(e) => setStreamId(e.target.value)}>
              <option value="">Select stream</option>
              {streams.map((stream) => <option key={stream._id} value={stream._id}>{stream.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="subject-type">Subject type</label>
            <select id="subject-type" className="select" value={subjectType} onChange={(e) => { setSubjectType(e.target.value as "institution" | "community"); setSubjectId(""); }}>
              <option value="institution">Institution</option>
              <option value="community">Community</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="subject">Subject</label>
            <select id="subject" className="select" required value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Select {subjectType}</option>
              {subjects().map((org) => <option key={org._id} value={org._id}>{org.name}</option>)}
            </select>
          </div>
        </div>
        <button className="btn btn-solid" type="submit" style={{ marginTop: 18 }}>+ Grant access</button>
      </form>

      <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
        <table className="data-table">
          <thead><tr><th>Stream</th><th>Subject</th><th>Type</th><th /></tr></thead>
          <tbody>
            {grants.map((item, index) => (
              <motion.tr key={item._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: index * 0.04 }}>
                <td>{streamLabel(item.streamId)}</td>
                <td>{labelFor(item.subjectType, item.subjectId)}</td>
                <td className="mono muted">{item.subjectType.toUpperCase()}</td>
                <td><button className="btn btn-sm btn-danger" type="button" onClick={() => void revoke(item)}>Revoke</button></td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      {grants.length === 0 && <p className="muted">No grants yet.</p>}
    </div>
  );
}
