import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useOutletContext } from "react-router-dom";
import { translate } from "../data/localization.js";

export default function AddCollectionDialog({ onClose, onSave }) {
  const { isAuthenticated } = useAuth();
  const { locale } = useOutletContext();
  const t = (value) => translate(value, locale);
  const [form, setForm] = useState({ farmerId: "", facilityId: "", farmer: "", point: "", volume: "", quality: "Grade A", session: "morning" });
  const [error, setError] = useState("");
  const [farmers, setFarmers] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    setLoadingOptions(true);
    Promise.all([apiRequest("/farmers?limit=100"), apiRequest("/facilities?type=collection_point&limit=100")])
      .then(([farmerRows, facilityRows]) => {
        if (active) {
          setFarmers(Array.isArray(farmerRows) ? farmerRows : []);
          setFacilities(Array.isArray(facilityRows) ? facilityRows : []);
        }
      })
      .catch((requestError) => {
        if (active) setError(`Could not load farmer and collection point options: ${requestError.message}`);
      })
      .finally(() => { if (active) setLoadingOptions(false); });
    return () => { active = false; };
  }, [isAuthenticated]);

  async function submit(event) {
    event.preventDefault();
    if (isAuthenticated && (!form.farmerId || !form.facilityId)) {
      setError(t("Choose a farmer and collection point."));
      return;
    }
    if ((!isAuthenticated && (!form.farmer.trim() || !form.point.trim())) || !Number(form.volume) || Number(form.volume) <= 0) {
      setError(t("Enter a farmer, collection point, and a volume greater than zero."));
      return;
    }
    try {
      await onSave(isAuthenticated ? {
        farmerId: form.farmerId,
        facilityId: form.facilityId,
        volumeL: Number(form.volume),
        session: form.session,
      } : form);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not save this collection.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><div><span className="eyebrow">{t("MILK INTAKE")}</span><h2 id="modal-title">{t("Add a collection")}</h2><p>{t("Record a new delivery from a farmer.")}</p></div><button className="icon-button" onClick={onClose} aria-label={t("Close dialog")}><X size={19} /></button></div>
        <form onSubmit={submit}>
          {isAuthenticated ? <>
            <label className="form-field">{t("Farmer")}<select autoFocus value={form.farmerId} onChange={(event) => setForm({ ...form, farmerId: event.target.value })}><option value="">{loadingOptions ? t("Loading farmers…") : t("Select a farmer")}</option>{farmers.map((farmer) => <option value={farmer._id} key={farmer._id}>{farmer.name} · {farmer.memberNo}</option>)}</select></label>
            <label className="form-field">{t("Collection point")}<select value={form.facilityId} onChange={(event) => setForm({ ...form, facilityId: event.target.value })}><option value="">{loadingOptions ? t("Loading collection points…") : t("Select a collection point")}</option>{facilities.map((facility) => <option value={facility._id} key={facility._id}>{facility.name}</option>)}</select></label>
          </> : <>
            <label className="form-field">{t("Farmer name")}<input autoFocus placeholder="e.g. Peter Mwangi" value={form.farmer} onChange={(event) => setForm({ ...form, farmer: event.target.value })} /></label>
            <label className="form-field">{t("Collection point")}<input placeholder="e.g. Kiambu Central" value={form.point} onChange={(event) => setForm({ ...form, point: event.target.value })} /></label>
          </>}
          <div className="form-row">
            <label className="form-field">{t("Volume (litres)")}<input type="number" min="0.1" step="0.1" placeholder="0.0" value={form.volume} onChange={(event) => setForm({ ...form, volume: event.target.value })} /></label>
            {isAuthenticated ? <label className="form-field">{t("Session")}<select value={form.session} onChange={(event) => setForm({ ...form, session: event.target.value })}><option value="morning">{t("Morning")}</option><option value="evening">{t("Evening")}</option></select></label> : <label className="form-field">{t("Initial grade")}<select value={form.quality} onChange={(event) => setForm({ ...form, quality: event.target.value })}><option>{t("Grade A")}</option><option>{t("Grade B")}</option></select></label>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>{t("Cancel")}</button><button type="submit" className="primary-button"><Plus size={16} /> {t("Save collection")}</button></div>
        </form>
      </section>
    </div>
  );
}
