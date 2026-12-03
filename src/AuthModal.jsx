import { useState } from "react";
import { X } from "lucide-react";
import "./EarthEngineModal.css";
import {
  isSupabaseConfigured,
  registerUser,
  resendSignupConfirmation,
  signInUser,
} from "./supabase";

function friendlyError(err) {
  const details = `${err?.code || ""} ${err?.message || ""}`;
  if (/email_not_confirmed|email not confirmed/i.test(details))
    return "Confirm your email before signing in. Check your inbox or resend the confirmation email below.";
  if (/invalid.login.credentials|invalid.email.or.password|invalid_credentials/i.test(details))
    return "Incorrect email or password.";
  if (/user.already.registered|email.already.in.use|user_already_exists/i.test(details))
    return "An account with this email already exists — try signing in.";
  if (/invalid.email/i.test(details)) return "That email address looks invalid.";
  if (/over_email_send_rate_limit|email rate limit/i.test(details))
    return "Too many email requests. Wait a few minutes, then try again.";
  if (/database error saving new user|schema cache|relation .* does not exist/i.test(details))
    return "Account setup is incomplete. The EcoGuard Supabase database migrations must be applied before accounts can be created.";
  if (/network|fetch failed/i.test(details))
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
  const [success, setSuccess] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event?.preventDefault();
    setError("");
    setSuccess("");
    if (!isSupabaseConfigured) {
      setError("Supabase is not configured. Add the project URL and public anon key to .env.");
      return;
    }
    if (!email.trim() || (mode !== "login" && password.length < 6)) {
      setError("Enter a valid email and a password of 6+ characters.");
      return;
    }
    if (mode === "register" && !name.trim()) {
      setError("Please enter your name.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "register") {
        const cred = await registerUser(email.trim(), password, name.trim());
        if (cred.session) {
          onAuthed(cred.user);
        } else {
          const normalizedEmail = email.trim().toLowerCase();
          setConfirmationEmail(normalizedEmail);
          setSuccess(`Confirmation email sent to ${normalizedEmail}. Confirm your address before signing in.`);
        }
      } else {
        const cred = await signInUser(email.trim(), password);
        onAuthed(cred.user);
      }
    } catch (err) {
      setError(friendlyError(err));
      if (/email_not_confirmed|email not confirmed/i.test(`${err?.code || ""} ${err?.message || ""}`)) {
        setConfirmationEmail(email.trim().toLowerCase());
      }
    } finally {
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    if (!confirmationEmail || !isSupabaseConfigured) return;
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      await resendSignupConfirmation(confirmationEmail);
      setSuccess(`Confirmation email sent to ${confirmationEmail}. Check your inbox and spam folder.`);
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
          <h3>{mode === "login" ? "Sign in with email" : "Create account"}</h3>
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
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
                setSuccess("");
                setConfirmationEmail("");
              }}
              placeholder="you@authority.gov.gh"
              autoComplete="email"
              required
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
              required
              minLength={6}
            />
          </label>
          {error && (
            <div className="eeErr" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="authNote" role="status">
              {success}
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
          {confirmationEmail && (
            <button
              type="button"
              className="linkBtn"
              onClick={resendConfirmation}
              disabled={busy}
            >
              Resend confirmation email
            </button>
          )}
          {mode === "login" ? (
            <>
              No account yet?{" "}
              <button
                type="button"
                className="linkBtn"
                onClick={() => {
                  setMode("register");
                  setError("");
                  setSuccess("");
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
                  setSuccess("");
                }}
              >
                Sign in
              </button>
            </>
          )}
        </p>
        <p className="authFine">
          New accounts join as citizens. Authority and admin access is assigned
          by an administrator. You’ll stay signed in on this device; EcoGuard
          never saves your password.
        </p>
      </div>
    </div>
  );
}
