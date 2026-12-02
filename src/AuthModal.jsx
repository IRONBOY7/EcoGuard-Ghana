import { useState } from "react";
import { X } from "lucide-react";
import "./EarthEngineModal.css";
import {
  isSupabaseConfigured,
  registerUser,
  signInUser,
} from "./supabase";

function friendlyError(err) {
  const code = err?.code || err?.message || "";
  if (/invalid.login.credentials|invalid.email.or.password/i.test(code))
    return "Incorrect email or password.";
  if (/user.already.registered|email.already.in.use/i.test(code))
    return "An account with this email already exists — try signing in.";
  if (/invalid.email/i.test(code)) return "That email address looks invalid.";
  if (/network|fetch failed/i.test(code))
    return "Network error — check your connection and retry.";
  return err?.message || "Authentication failed.";
}

/**
 * Authority/citizen sign-in. Registration creates a `citizen` profile;
 * authority/admin roles are assigned by an administrator afterwards.
 */
export default function AuthModal({ notice, onClose, onAuthed }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event?.preventDefault();
    setError("");
    if (!isSupabaseConfigured) {
      setError("Supabase is not configured. Add the project URL and public anon key to .env.");
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and a password of 6+ characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "register") {
        if (!name.trim()) {
          setError("Please enter your name.");
          setBusy(false);
          return;
        }
        const cred = await registerUser(email.trim(), password, name.trim());
        if (cred.session) {
          onAuthed(cred.user);
        } else {
          setError("Check your email to confirm your account, then sign in.");
        }
      } else {
        const cred = await signInUser(email.trim(), password);
        onAuthed(cred.user);
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="eeOverlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sign in"
    >
      <div className="eeCard" onClick={(e) => e.stopPropagation()}>
        <button className="eeX" onClick={onClose} aria-label="Close">
          <X size={17} />
        </button>
        <div className="eeHead">
          <h3>{mode === "login" ? "Authority sign-in" : "Create account"}</h3>
        </div>
        {!isSupabaseConfigured && (
          <p className="authNote" role="status">
            Supabase setup is required before accounts can be created or used.
          </p>
        )}
        {notice && <p className="authNote">{notice}</p>}
        <form onSubmit={submit}>
          {mode === "register" && (
            <label className="eeField">
              Full name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ama Mensah"
                autoComplete="name"
              />
            </label>
          )}
          <label className="eeField">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@authority.gov.gh"
              autoComplete="email"
            />
          </label>
          <label className="eeField">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>
          {error && (
            <div className="eeErr" role="alert">
              {error}
            </div>
          )}
          <div className="eeBtns">
            <button className="primary" type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
            <button className="ghost" type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
        <p className="authSwitch">
          {mode === "login" ? (
            <>
              No account yet?{" "}
              <button
                type="button"
                className="linkBtn"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Create one
              </button>
            </>
          ) : (
            <>
              Already registered?{" "}
              <button
                type="button"
                className="linkBtn"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
              >
                Sign in
              </button>
            </>
          )}
        </p>
        <p className="authFine">
          New accounts join as citizens. Authority and admin access is assigned
          by an administrator.
        </p>
      </div>
    </div>
  );
}
