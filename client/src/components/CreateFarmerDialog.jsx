import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function CreateFarmerDialog({ onClose, onSave }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [values, setValues] = useState({
    name: "",
    phone: "",
    county: "",
    ward: "",
    village: "",
    herdSize: "",
    collectionPoint: "",
  });
  const [facilities, setFacilities] = useState([]);
  const [loadingFacilities, setLoadingFacilities] = useState(isAdmin);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    apiRequest("/facilities?type=collection_point&limit=100")
      .then((rows) => { if (active) setFacilities((rows || []).filter((facility) => facility.status === "active")); })
      .catch((loadError) => { if (active) setError(`Could not load collection points: ${loadError.message}`); })
      .finally(() => { if (active) setLoadingFacilities(false); });
    return () => { active = false; };
  }, [isAdmin]);

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (isAdmin && !values.collectionPoint) {
      setError("Choose the collection point this farmer belongs to.");
      return;
    }

    const location = Object.fromEntries(
      ["county", "ward", "village"]
        .filter((key) => values[key].trim())
        .map((key) => [key, values[key].trim()]),
    );
    const body = {
      name: values.name.trim(),
      phone: values.phone.trim(),
      ...(Object.keys(location).length ? { location } : {}),
      ...(values.herdSize !== "" ? { herdSize: Number(values.herdSize) } : {}),
      ...(isAdmin ? { collectionPoint: values.collectionPoint } : {}),
    };

    setSubmitting(true);
    try {
      await onSave(body);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not register this farmer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-farmer-title">
        <div className="modal-header">
          <div>
            <span className="eyebrow">FARMER NETWORK</span>
            <h2 id="create-farmer-title">Register a farmer</h2>
            <p>Create their cooperative profile first. They can then request an account using this phone number.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        </div>
        <form onSubmit={submit}>
          <label className="form-field">Full name
            <input autoFocus required minLength={2} maxLength={120} autoComplete="name" value={values.name} onChange={(event) => update("name", event.target.value)} />
          </label>
          <label className="form-field">Mobile phone
            <input required type="tel" placeholder="07xx xxx xxx" pattern="(\+?254|0)[17]\d{8}" title="Enter a Kenyan mobile number, for example 0712345678." value={values.phone} onChange={(event) => update("phone", event.target.value)} />
          </label>
          {isAdmin && (
            <label className="form-field">Collection point
              <select required value={values.collectionPoint} onChange={(event) => update("collectionPoint", event.target.value)} disabled={loadingFacilities || !facilities.length}>
                <option value="">{loadingFacilities ? "Loading collection points…" : "Choose a collection point"}</option>
                {facilities.map((facility) => <option value={facility._id} key={facility._id}>{facility.name} ({facility.code})</option>)}
              </select>
            </label>
          )}
          <div className="form-row">
            <label className="form-field">County (optional)
              <input maxLength={60} value={values.county} onChange={(event) => update("county", event.target.value)} />
            </label>
            <label className="form-field">Village (optional)
              <input maxLength={60} value={values.village} onChange={(event) => update("village", event.target.value)} />
            </label>
          </div>
          <label className="form-field">Herd size (optional)
            <input type="number" min="0" max="5000" step="1" value={values.herdSize} onChange={(event) => update("herdSize", event.target.value)} />
          </label>
          <p className="onboarding-hint">Use the farmer’s own number; they must verify it by SMS before requesting account access.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button" disabled={submitting || (isAdmin && loadingFacilities)}>
              <Plus size={16} /> {submitting ? "Registering…" : "Create farmer profile"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
