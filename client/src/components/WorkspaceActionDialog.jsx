import { useState } from "react";
import { Plus, X } from "lucide-react";

const defaultFields = [
  { key: "name", label: "Name or reference", placeholder: "Enter a name or reference" },
  { key: "detail", label: "Location or details", placeholder: "Add a location or short description" },
  { key: "amount", label: "Volume or value", placeholder: "Optional" }
];

export default function WorkspaceActionDialog({ title, fields = defaultFields, onClose, onSave }) {
  const [values, setValues] = useState({ name: "", detail: "", amount: "" });
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const requiredField = fields.find((field) => field.key === "name") || fields[0];
    if (!values[requiredField.key]?.trim()) {
      setError("Enter a name or reference to continue.");
      return;
    }
    const submission = { ...values };
    fields.filter((field) => field.type === "select").forEach((field) => {
      submission[field.key] ||= field.options[0];
    });
    try {
      await onSave(submission);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not save this action.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="workspace-action-title">
        <div className="modal-header"><div><span className="eyebrow">WORKSPACE ACTION</span><h2 id="workspace-action-title">{title}</h2><p>Changes are kept in this UI preview session.</p></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <form onSubmit={submit}>
          {fields.map((field, index) => <label className="form-field" key={field.key}>{field.label}{field.type === "select" ? <select required={field.key === "status"} value={values[field.key] || field.options[0]} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}>{field.options.map((option) => <option key={option}>{option}</option>)}</select> : <input autoFocus={index === 0} required={field.key === "name"} type={field.type || "text"} min={field.type === "number" ? "0" : undefined} step={field.type === "number" ? "any" : undefined} value={values[field.key] || ""} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} placeholder={field.placeholder} />}</label>)}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Plus size={16} /> Save changes</button></div>
        </form>
      </section>
    </div>
  );
}
