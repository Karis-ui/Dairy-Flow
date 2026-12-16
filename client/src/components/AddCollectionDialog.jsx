import { useState } from "react";
import { Plus, X } from "lucide-react";

export default function AddCollectionDialog({ onClose, onSave }) {
  const [form, setForm] = useState({ farmer: "", point: "", volume: "", quality: "Grade A" });
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!form.farmer.trim() || !form.point.trim() || !Number(form.volume) || Number(form.volume) <= 0) {
      setError("Enter a farmer, collection point, and a volume greater than zero.");
      return;
    }
    onSave(form);
    onClose();
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><div><span className="eyebrow">MILK INTAKE</span><h2 id="modal-title">Add a collection</h2><p>Record a new delivery from a farmer.</p></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <form onSubmit={submit}>
          <label className="form-field">Farmer name<input autoFocus placeholder="e.g. Peter Mwangi" value={form.farmer} onChange={(event) => setForm({ ...form, farmer: event.target.value })} /></label>
          <label className="form-field">Collection point<input placeholder="e.g. Kiambu Central" value={form.point} onChange={(event) => setForm({ ...form, point: event.target.value })} /></label>
          <div className="form-row">
            <label className="form-field">Volume (litres)<input type="number" min="0.1" step="0.1" placeholder="0.0" value={form.volume} onChange={(event) => setForm({ ...form, volume: event.target.value })} /></label>
            <label className="form-field">Initial grade<select value={form.quality} onChange={(event) => setForm({ ...form, quality: event.target.value })}><option>Grade A</option><option>Grade B</option></select></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Plus size={16} /> Save collection</button></div>
        </form>
      </section>
    </div>
  );
}
