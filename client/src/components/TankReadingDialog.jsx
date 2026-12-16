import { useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

export default function TankReadingDialog({ onClose, onSave }) {
  const [tanks, setTanks] = useState([]);
  const [tankId, setTankId] = useState("");
  const [temperature, setTemperature] = useState("3.8");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/tanks")
      .then((rows) => {
        if (!active) return;
        const options = Array.isArray(rows) ? rows : [];
        setTanks(options);
        setTankId(options[0]?._id || "");
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (!tankId || !Number.isFinite(Number(temperature))) {
      setError("Choose a tank and enter a valid temperature.");
      return;
    }
    try {
      await onSave(tankId, { tempC: Number(temperature) });
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not save this tank reading.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="tank-reading-title">
        <div className="modal-header"><div><span className="eyebrow">COLD-CHAIN SAFETY</span><h2 id="tank-reading-title">Log a temperature</h2><p>Record the latest reading for a connected tank.</p></div><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></div>
        <form onSubmit={submit}>
          <label className="form-field">Tank<select value={tankId} onChange={(event) => setTankId(event.target.value)}><option value="">{loading ? "Loading tanks…" : "Select a tank"}</option>{tanks.map((tank) => <option value={tank._id} key={tank._id}>{tank.facility?.name || "Facility"} · {tank.name}</option>)}</select></label>
          <label className="form-field">Temperature (°C)<input required type="number" min="-10" max="60" step="0.1" value={temperature} onChange={(event) => setTemperature(event.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {!loading && tanks.length === 0 && !error && <p className="login-preview-note">No tanks are available in this facility.</p>}
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={loading || tanks.length === 0}>Save reading</button></div>
        </form>
      </section>
    </div>
  );
}
