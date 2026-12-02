import { useEffect, useState } from "react";
import { KeyRound, Satellite, X } from "lucide-react";
import "./EarthEngineModal.css";

/**
 * Local Earth Engine project settings form. Earth Engine is not connected to
 * the current prototype; these values are stored in browser localStorage only.
 */
export default function EarthEngineModal({ initial, onClose, onConnect }) {
  const [own, setOwn] = useState(!!initial?.ownAccount);
  const [clientId, setClientId] = useState(initial?.clientId || "");
  const [projectId, setProjectId] = useState(initial?.projectId || "");
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const submit = () => {
    const id = clientId.trim();
    if (!own) {
      setError("Please confirm you created your own Earth Engine account first.");
      return;
    }
    if (!id) {
      setError("Your personal OAuth 2.0 Client ID is required.");
      return;
    }
    if (!/\.apps\.googleusercontent\.com$/.test(id)) {
      setError(
        "That doesn't look like an OAuth Client ID — it should end with .apps.googleusercontent.com."
      );
      return;
    }
    onConnect({ clientId: id, projectId: projectId.trim() });
  };

  return (
    <div
      className="eeOverlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Connect Google Earth Engine"
    >
      <div className="eeCard" onClick={(e) => e.stopPropagation()}>
        <button className="eeX" onClick={onClose} aria-label="Close">
          <X size={17} />
        </button>
        <div className="eeHead">
          <span className="eeBadge">
            <Satellite size={22} />
          </span>
          <h3>Earth Engine setup</h3>
        </div>
        <p className="eeNote">
          Google Earth Engine is <b>not connected</b> to this prototype. The
          map currently offers an EOX Sentinel-2 2025 annual cloudless mosaic
          (not live imagery), Esri imagery, and NASA daily MODIS. Saving the
          fields below only stores them in this browser; it does not
          authenticate with Earth Engine or run image analysis.
        </p>

        <div className="eeBox">
          <div className="eeBoxHead">
            <KeyRound size={15} /> Your own Earth Engine account
          </div>
          <p>
            Earth Engine is available for research and education. This prototype
            does not yet request Google sign-in or connect an Earth Engine app.
          </p>
          <a
            className="primary full"
            href="https://signup.earthengine.google.com/"
            target="_blank"
            rel="noreferrer"
          >
            Create my Own Earth Engine Account →
          </a>
          <label className="eeCheck">
            <input
              type="checkbox"
              checked={own}
              onChange={(e) => setOwn(e.target.checked)}
            />
            <span>
              I have my <b>own</b> Earth Engine account and understand this app
              does not connect to it yet.
            </span>
          </label>
        </div>

        <label className="eeField">
          Google OAuth 2.0 Client ID{" "}
          <span className="opt">(public identifier; saved locally only)</span>
          <input
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="1234567890-xxxx.apps.googleusercontent.com"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="eeField">
          Cloud Project ID <span className="opt">(optional)</span>
          <input
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder="my-earth-engine-project"
            autoComplete="off"
            spellCheck={false}
          />
        </label>

        {error && (
          <div className="eeErr" role="alert">
            {error}
          </div>
        )}

        <div className="eeBtns">
          <button className="primary" onClick={submit}>
            Save settings in this browser
          </button>
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
