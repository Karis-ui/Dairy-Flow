import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { apiRequest } from "../api/client.js";

const roleOptions = [
  ["admin", "Admin"],
  ["facility_manager", "Facility manager"],
  ["finance", "Finance"],
  ["collection_clerk", "Collection clerk"],
  ["chilling_manager", "Chilling manager"],
  ["inspector", "Inspector"],
  ["processor", "Processor"],
  ["retailer", "Retailer"],
  ["farmer", "Farmer"],
];
const facilityTypeForRole = {
  collection_clerk: "collection_point",
  chilling_manager: "chilling_center",
  processor: "processor",
  retailer: "retailer",
};

export default function CreateUserDialog({ onClose, onSave }) {
  const [values, setValues] = useState({ name: "", email: "", phone: "", role: "inspector", facility: "", farmer: "" });
  const [facilities, setFacilities] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest("/facilities?limit=100"), apiRequest("/farmers?limit=100")])
      .then(([facilityRows, farmerRows]) => {
        if (!active) return;
        setFacilities(facilityRows || []);
        setFarmers(farmerRows || []);
      })
      .catch((loadError) => {
        if (active) setError(`Could not load facility and farmer options: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoadingLinks(false);
      });
    return () => { active = false; };
  }, []);

  const requiredFacilityType = facilityTypeForRole[values.role];
  const requiresFacility = Boolean(requiredFacilityType) || values.role === "facility_manager";
  const availableFacilities = useMemo(
    () => facilities.filter((facility) => !requiredFacilityType || facility.type === requiredFacilityType),
    [facilities, requiredFacilityType],
  );

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const body = {
      name: values.name.trim(),
      email: values.email.trim().toLowerCase(),
      role: values.role,
      ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
      ...(requiresFacility ? { facility: values.facility } : {}),
      ...(values.role === "farmer" ? { farmer: values.farmer } : {}),
    };
    if (requiresFacility && !body.facility) {
      setError(`Choose a facility for this role.`);
      return;
    }
    if (values.role === "farmer" && !body.farmer) {
      setError("Choose the farmer record linked to this account.");
      return;
    }
    try {
      await onSave(body);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not create this user.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-user-title">
        <div className="modal-header">
          <div>
            <span className="eyebrow">ADMINISTRATION</span>
            <h2 id="create-user-title">Add a user</h2>
            <p>A temporary password will be shown once after the account is created.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        </div>
        <form onSubmit={submit}>
          <label className="form-field">Full name
            <input autoFocus required value={values.name} onChange={(event) => update("name", event.target.value)} autoComplete="name" />
          </label>
          <label className="form-field">Email
            <input required type="email" value={values.email} onChange={(event) => update("email", event.target.value)} autoComplete="email" />
          </label>
          <label className="form-field">Phone {values.role === "facility_manager" ? "(required)" : "(optional)"}
            <input type="tel" required={values.role === "facility_manager"} value={values.phone} onChange={(event) => update("phone", event.target.value)} autoComplete="tel" />
          </label>
          <label className="form-field">Role
            <select value={values.role} onChange={(event) => update("role", event.target.value)}>
              {roleOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          {requiresFacility && (
            <label className="form-field">Facility
              <select required value={values.facility} onChange={(event) => update("facility", event.target.value)} disabled={loadingLinks || !availableFacilities.length}>
                <option value="">{loadingLinks ? "Loading facilities…" : "Choose a facility"}</option>
                {availableFacilities.map((facility) => <option value={facility._id} key={facility._id}>{facility.name} ({facility.code})</option>)}
              </select>
            </label>
          )}
          {values.role === "farmer" && (
            <label className="form-field">Farmer record
              <select required value={values.farmer} onChange={(event) => update("farmer", event.target.value)} disabled={loadingLinks || !farmers.length}>
                <option value="">{loadingLinks ? "Loading farmers…" : "Choose a farmer"}</option>
                {farmers.map((farmer) => <option value={farmer._id} key={farmer._id}>{farmer.name} ({farmer.memberNo})</option>)}
              </select>
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button" disabled={loadingLinks && (requiresFacility || values.role === "farmer")}>
              <Plus size={16} /> Create user
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
