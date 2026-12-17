import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { apiRequest } from "../api/client.js";

const productName = (product) => product.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function CreateRetailerOrderDialog({ onClose, onCreated }) {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [processor, setProcessor] = useState("");
  const [quantities, setQuantities] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/catalog")
      .then((rows) => {
        if (!active) return;
        const available = Array.isArray(rows) ? rows : [];
        setCatalog(available);
        setProcessor(available[0]?.processor?._id || "");
      })
      .catch((requestError) => {
        if (active) setLoadError(requestError.message || "Could not load the product catalog.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const processors = useMemo(() => [...new Map(catalog
    .filter((item) => item.processor?._id)
    .map((item) => [item.processor._id, item.processor.name || item.processor._id])).entries()], [catalog]);
  const products = catalog.filter((item) => item.processor?._id === processor);
  const items = products
    .map((item) => ({ product: item.product, quantity: Number(quantities[`${item.product}:${item.unit}`] || 0), unit: item.unit }))
    .filter((item) => item.quantity > 0);

  async function submit(event) {
    event.preventDefault();
    if (!processor || !items.length) {
      setError("Choose a processor and add at least one product.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const order = await apiRequest("/orders", { method: "POST", body: { processor, items } });
      await onCreated(order);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not place this order.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="modal-card retailer-order-modal" role="dialog" aria-modal="true" aria-labelledby="retailer-order-title">
      <div className="modal-header"><div><span className="eyebrow">PURCHASE ORDER</span><h2 id="retailer-order-title">New order</h2><p>Select available products from one processor.</p></div><button className="icon-button" onClick={onClose} aria-label="Close order form"><X size={19} /></button></div>
      {loading ? <p className="retailer-order-message">Loading available products…</p> : loadError ? <p className="form-error" role="alert">{loadError}</p> : !catalog.length ? <p className="retailer-order-message">There are no products available to order right now.</p> : <form onSubmit={submit}>
        <label className="form-field">Processor<select value={processor} onChange={(event) => { setProcessor(event.target.value); setQuantities({}); }}>
          {processors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <div className="retailer-order-products">
          {products.map((item) => {
            const key = `${item.product}:${item.unit}`;
            return <label className="retailer-order-product" key={key}>
              <span><strong>{productName(item.product)}</strong><small>{item.available} {item.unit} available</small></span>
              <span className="retailer-order-quantity"><input aria-label={`${productName(item.product)} quantity in ${item.unit}`} type="number" min="0" max={item.available} step="any" value={quantities[key] || ""} onChange={(event) => setQuantities({ ...quantities, [key]: event.target.value })} /><small>{item.unit}</small></span>
            </label>;
          })}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <p className="retailer-order-message">The order total is calculated when you place the order. Payment is made directly through M-Pesa Paybill.</p>
        <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={saving || !products.length}><Plus size={16} />{saving ? "Placing order…" : "Place order"}</button></div>
      </form>}
      {!loading && !loadError && !catalog.length && <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Close</button></div>}
    </section>
  </div>;
}
