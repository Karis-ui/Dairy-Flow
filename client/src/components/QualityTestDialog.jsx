import { useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

export default function QualityTestDialog({ onClose, onSave }) {
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ lot: "", fatPct: "3.5", snfPct: "8.5", acidityPct: "0.15", temperatureC: "20" });

  useEffect(() => {
    let active = true;
    apiRequest("/collections?status=pending_test&limit=100")
      .then((rows) => { if (active) setLots(Array.isArray(rows) ? rows : []); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (!form.lot) {
      setError("Choose a pending milk lot.");
      return;
    }
    try {
      await onSave({
        lot: form.lot,
        stage: "intake",
        measurements: {
          fatPct: Number(form.fatPct),
          snfPct: Number(form.snfPct),
          acidityPct: Number(form.acidityPct),
          temperatureC: Number(form.temperatureC),
        },
      });
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not save this quality test.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="quality-test-title">
        <div className="modal-header"><div><span className="eyebrow">QUALITY ASSURANCE</span><h2 id="quality-test-title">Record quality test</h2><p>Test an intake lot that is awaiting its first result.</p></div><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></div>
        <form onSubmit={submit}>
          <label className="form-field">Pending lot<select value={form.lot} onChange={(event) => setForm({ ...form, lot: event.target.value })}><option value="">{loading ? "Loading pending lots…" : "Select a lot"}</option>{lots.map((lot) => <option value={lot._id} key={lot._id}>{lot.code} · {lot.farmer?.name || "Farmer"} · {lot.volumeL} L</option>)}</select></label>
          <div className="form-row">
            <label className="form-field">Fat (%)<input type="number" min="0" max="15" step="0.01" value={form.fatPct} onChange={(event) => setForm({ ...form, fatPct: event.target.value })} /></label>
            <label className="form-field">SNF (%)<input type="number" min="0" max="15" step="0.01" value={form.snfPct} onChange={(event) => setForm({ ...form, snfPct: event.target.value })} /></label>
          </div>
          <div className="form-row">
            <label className="form-field">Acidity (%)<input type="number" min="0" max="1" step="0.01" value={form.acidityPct} onChange={(event) => setForm({ ...form, acidityPct: event.target.value })} /></label>
            <label className="form-field">Temperature (°C)<input type="number" min="-5" max="60" step="0.1" value={form.temperatureC} onChange={(event) => setForm({ ...form, temperatureC: event.target.value })} /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {!loading && lots.length === 0 && !error && <p className="login-preview-note">There are no pending lots available for testing.</p>}
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={loading || lots.length === 0}>Save quality test</button></div>
        </form>
      </section>
    </div>
  );
}
