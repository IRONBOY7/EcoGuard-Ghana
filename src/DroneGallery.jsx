import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, ShieldCheck } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./supabase";
import "./DroneGallery.css";

const CAPTURE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAGE_SIZE = 60;

function isValidObjectPath(row) {
  const parts = row.storage_path?.split("/");
  return (
    parts?.length === 3 &&
    parts[0] === row.uploaded_by &&
    /^[A-Za-z0-9_-]{1,80}$/.test(parts[1]) &&
    CAPTURE_ID_PATTERN.test(row.capture_id) &&
    parts[2] === `${row.capture_id}.jpg`
  );
}

export default function DroneGallery({ user, onSignIn }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(
    isSupabaseConfigured ? "Sign in required" : "Not configured"
  );
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const loadPage = useCallback(async (offset = 0, append = false) => {
    if (!isSupabaseConfigured || !supabase || !user) return;
    const currentRequestId = ++requestId.current;
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      setImages([]);
      setHasMore(false);
    }
    setError("");
    try {
      const { data: rows, error: queryError } = await supabase
        .from("drone_images")
        .select("capture_id, captured_at, device_id, storage_path, uploaded_by")
        .not("uploaded_by", "is", null)
        .order("captured_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (queryError) throw queryError;
      if (requestId.current !== currentRequestId) return;

      const signedImages = await Promise.all(
        (rows ?? []).map(async (row) => {
          if (!isValidObjectPath(row)) {
            throw new Error("A gallery record contains an invalid image path.");
          }
          const { data, error: signedUrlError } = await supabase.storage
            .from("drone-images")
            .createSignedUrl(row.storage_path, 60 * 60);
          if (signedUrlError) throw signedUrlError;
          if (!data?.signedUrl) throw new Error("Supabase did not return an image preview URL.");
          return { ...row, signedUrl: data.signedUrl };
        })
      );
      if (requestId.current !== currentRequestId) return;
      setImages((current) => append ? [...current, ...signedImages] : signedImages);
      setHasMore((rows ?? []).length === PAGE_SIZE);
      setConnectionStatus("Connected");
    } catch (loadError) {
      if (requestId.current !== currentRequestId) return;
      if (!append) setImages([]);
      setConnectionStatus("Connection error");
      setError(loadError.message || "Could not load drone imagery.");
    } finally {
      if (requestId.current === currentRequestId) {
        if (append) setLoadingMore(false);
        else setLoading(false);
      }
    }
  }, [user]);

  const loadImages = useCallback(() => loadPage(0), [loadPage]);
  const loadMore = useCallback(
    () => loadPage(images.length, true),
    [images.length, loadPage]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      requestId.current += 1;
      setImages([]);
      setLoading(false);
      setLoadingMore(false);
      setHasMore(false);
      setConnectionStatus("Not configured");
      return;
    }
    if (!user) {
      requestId.current += 1;
      setImages([]);
      setLoading(false);
      setLoadingMore(false);
      setHasMore(false);
      setConnectionStatus("Sign in required");
      return;
    }
    loadImages();
  }, [loadImages, user]);

  return (
    <section className="droneGallery pageSection">
      <header className="droneGalleryHeader">
        <div>
          <div className="eyebrow">FIELD IMAGERY</div>
          <h1>Drone imagery</h1>
          <p>Private field captures uploaded by authorized EcoGuard Pilot devices.</p>
          <span className={`droneGalleryConnection ${connectionStatus === "Connected" ? "connected" : ""}`}>
            {connectionStatus === "Connected" ? "Supabase connected" : `Supabase: ${connectionStatus}`}
          </span>
        </div>
        {user && (
          <button
            className="secondary droneGalleryRefresh"
            type="button"
            onClick={loadImages}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "spinning" : ""} />
            Refresh
          </button>
        )}
      </header>

      {!isSupabaseConfigured && (
        <div className="droneGalleryState" role="status">
          <ShieldCheck size={24} />
          <h2>Supabase setup required</h2>
          <p>
            Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the local
            environment or Vercel, then apply the project migration. No demo
            images are shown.
          </p>
        </div>
      )}

      {isSupabaseConfigured && !user && (
        <div className="droneGalleryState" role="status">
          <ShieldCheck size={24} />
          <h2>Sign in to view imagery</h2>
          <p>
            Drone images are private. Sign in with an authorized EcoGuard
            account to view captures you uploaded or imagery shared with your
            role.
          </p>
          <button className="primary" type="button" onClick={onSignIn}>
            Sign in
          </button>
        </div>
      )}

      {isSupabaseConfigured && user && loading && images.length === 0 && (
        <div className="droneGalleryState" role="status">
          <div className="droneGallerySpinner" />
          <p>Connecting to Supabase and loading private captures…</p>
        </div>
      )}

      {isSupabaseConfigured && user && error && (
        <div className="droneGalleryState droneGalleryError" role="alert">
          <h2>Could not load imagery</h2>
          <p>{error}</p>
          <button className="secondary" type="button" onClick={loadImages}>
            Try again
          </button>
        </div>
      )}

      {isSupabaseConfigured && user && !loading && !error && images.length === 0 && (
        <div className="droneGalleryState">
          <Camera size={28} />
          <h2>No captures yet</h2>
          <p>
            Supabase is connected. Images will appear after EcoGuard Pilot
            uploads a capture to the private drone-images bucket.
          </p>
        </div>
      )}

      {images.length > 0 && (
        <div className="droneGalleryGrid">
          {images.map((image) => (
            <article className="droneGalleryCard" key={image.capture_id}>
              <img
                src={image.signedUrl}
                alt={`Drone capture from ${image.device_id}`}
                loading="lazy"
              />
              <div className="droneGalleryCaption">
                <strong>{image.device_id}</strong>
                <time dateTime={image.captured_at}>
                  {new Date(image.captured_at).toLocaleString()}
                </time>
              </div>
            </article>
          ))}
        </div>
      )}

      {hasMore && (
        <div className="droneGalleryPagination">
          <button
            className="secondary"
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "Loading captures…" : "Load more captures"}
          </button>
        </div>
      )}
    </section>
  );
}
