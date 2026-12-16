import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Check, Minus, Milk, Plus, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import PublicHeader from "../components/PublicHeader.jsx";
import { products } from "../data/products.js";

const categories = ["Everything", "Milk", "Cultured", "Yoghurt", "Butter & cream", "Cheese"];

function ProductArtwork({ product }) {
  return <div className={`product-art ${product.color}`} aria-hidden="true"><div className="art-shape art-shape-back" /><div className="art-pack"><span>{product.processor.split(" ")[0].toUpperCase()}</span><strong>{product.mark}</strong><i /><small>{product.size} · FRESH & LOCAL</small></div><div className="art-leaf art-leaf-one" /><div className="art-leaf art-leaf-two" /></div>;
}

function CheckoutDialog({ total, itemCount, onClose, onComplete }) {
  const [values, setValues] = useState({ name: "", phone: "", location: "" });
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!values.name.trim() || values.phone.trim().length < 9 || !values.location.trim()) {
      setError("Enter your name, a valid phone number, and delivery location.");
      return;
    }
    onComplete(values);
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="modal-card checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
      <div className="modal-header"><div><span className="eyebrow">FRESHNESS, ON ITS WAY</span><h2 id="checkout-title">Where should we bring it?</h2><p>{itemCount} items · KSh {total.toLocaleString("en-KE")}</p></div><button className="icon-button" onClick={onClose} aria-label="Close checkout"><X size={19} /></button></div>
      <form onSubmit={submit}><label className="form-field">Your name<input autoFocus value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} placeholder="e.g. Wanjiku Njoroge" /></label><label className="form-field">M-Pesa phone number<input type="tel" value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} placeholder="07XX XXX XXX" /></label><label className="form-field">Delivery location<input value={values.location} onChange={(event) => setValues({ ...values, location: event.target.value })} placeholder="Estate, street, or local shop" /></label>      <div className="checkout-payment-note"><span className="mpesa-mark">M</span><span><strong>M-Pesa checkout preview</strong><small>Payment and fulfilment connect when your backend is ready.</small></span></div>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Keep browsing</button><button type="submit" className="primary-button">Place preview order <ArrowRight size={15} /></button></div></form>
    </section>
  </div>;
}

function CartPanel({ cart, onChange, onCheckout, ordered }) {
  const items = products.filter((product) => cart[product.id]);
  const total = items.reduce((sum, product) => sum + product.price * cart[product.id], 0);
  const itemCount = items.reduce((sum, product) => sum + cart[product.id], 0);
  return <aside className="shop-cart" id="your-basket">
    <div className="cart-heading"><div><span className="section-kicker">YOUR LITTLE GOOD THINGS</span><h2>Your basket <span>{itemCount}</span></h2></div><ShoppingBag size={19} /></div>
    {ordered ? <div className="order-success"><span><Check size={23} /></span><h3>Your preview order is ready.</h3><p><strong>{ordered.id}</strong> was created for {ordered.name}, with delivery to {ordered.location}. This demo does not send an order to a live service.</p><button className="outline-button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Keep exploring</button></div> : items.length ? <>
      <div className="cart-items">{items.map((product) => <div className="cart-item" key={product.id}><div className={`cart-thumb ${product.color}`}><MilkMini /></div><div className="cart-item-copy"><strong>{product.name}</strong><span>{product.size} · KSh {product.price}</span><div className="quantity-control"><button aria-label={`Remove one ${product.name}`} onClick={() => onChange(product.id, -1)}><Minus size={12} /></button><span>{cart[product.id]}</span><button aria-label={`Add one ${product.name}`} onClick={() => onChange(product.id, 1)}><Plus size={12} /></button></div></div><strong className="cart-item-price">KSh {(product.price * cart[product.id]).toLocaleString("en-KE")}</strong></div>)}</div>
      <div className="cart-delivery-note"><span><Sparkles size={14} /></span>Freshness delivered by your local dairy partner.</div>
      <div className="cart-total"><span>Subtotal</span><strong>KSh {total.toLocaleString("en-KE")}</strong></div><div className="cart-total cart-delivery"><span>Local delivery</span><strong>Included</strong></div>
      <button className="primary-button checkout-button" onClick={onCheckout}>Continue to delivery <ArrowRight size={16} /></button><small className="cart-secure">No payment until your order arrives.</small>
    </> : <div className="cart-empty"><div><ShoppingBag size={21} /></div><h3>A little room for goodness.</h3><p>Add something fresh and local to your basket.</p><a href="#products">Browse the collection <ArrowDown size={14} /></a></div>}
  </aside>;
}

function MilkMini() {
  return <span className="mini-milk">M</span>;
}

export default function ShopPage() {
  const [category, setCategory] = useState("Everything");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordered, setOrdered] = useState(null);
  const visibleProducts = useMemo(() => products.filter((product) => (category === "Everything" || product.category === category) && `${product.name} ${product.description} ${product.processor}`.toLowerCase().includes(query.toLowerCase())), [category, query]);
  const itemCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const total = products.reduce((sum, product) => sum + product.price * (cart[product.id] || 0), 0);

  function updateCart(productId, amount) {
    setOrdered(null);
    setCart((previous) => {
      const next = { ...previous, [productId]: Math.max(0, (previous[productId] || 0) + amount) };
      if (!next[productId]) delete next[productId];
      return next;
    });
  }

  function completeOrder(details) {
    setOrdered({ id: `DF-${Math.floor(10000 + Math.random() * 90000)}`, location: details.location, name: details.name });
    setCart({});
    setCheckoutOpen(false);
  }

  return <div className="public-site shop-site">
    <PublicHeader shop />
    <main>
      <section className="shop-hero"><div className="shop-hero-copy"><Link className="back-home-link" to="/"><ArrowLeft size={14} /> Back to our story</Link><span className="section-kicker">A LITTLE GOODNESS, CLOSE BY</span><h1>Fresh from here.<br /><em>Made for you.</em></h1><p>Meet the milk, yoghurt, and small-batch favourites made by the dairy people in your neighbourhood.</p><div className="shop-promises"><span><Check size={14} /> Local dairy makers</span><span><Check size={14} /> Fresh, traceable batches</span><span><Check size={14} /> Delivery included</span></div><a className="hero-primary" href="#products">Find your favourites <ArrowDown size={15} /></a></div><div className="shop-hero-art"><div className="shop-art-circle"><div className="shop-art-pack"><span>DAIRYFLOW</span><Milk size={31} /><strong>FRESH<br />DAILY</strong><small>from local farms</small></div></div><div className="shop-art-note"><span>✳</span><strong>Made nearby,<br />loved everywhere.</strong></div><div className="shop-art-caption">GOOD FOOD, GOOD PEOPLE</div></div></section>
      <section className="shop-main" id="products"><div className="shop-products-area"><div className="shop-intro-row"><div><span className="section-kicker">THE LOCAL DAIRY EDIT</span><h2>Everyday favourites,<br /><em>from people you know.</em></h2></div><button className="mobile-cart-jump" onClick={() => document.getElementById("your-basket")?.scrollIntoView({ behavior: "smooth" })}><ShoppingBag size={17} /> Basket {itemCount}</button></div><div className="product-controls"><div className="category-tabs" role="group" aria-label="Filter products by category">{categories.map((item) => <button key={item} className={category === item ? "category-active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><label className="shop-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find something lovely..." /></label></div><div className="product-grid">
        {visibleProducts.map((product) => <article className="product-card" key={product.id}><ProductArtwork product={product} /><div className="product-info"><div className="product-maker">{product.processor} <span><Check size={10} /> TRACEABLE</span></div><h3>{product.name}</h3><p>{product.description}</p><div className="product-buy-row"><div><strong>KSh {product.price}</strong><span> / {product.size}</span></div>{cart[product.id] ? <div className="product-quantity"><button aria-label={`Remove one ${product.name}`} onClick={() => updateCart(product.id, -1)}><Minus size={13} /></button><span>{cart[product.id]}</span><button aria-label={`Add one ${product.name}`} onClick={() => updateCart(product.id, 1)}><Plus size={13} /></button></div> : <button className="add-product-button" onClick={() => updateCart(product.id, 1)}><Plus size={15} /> Add</button>}</div></div></article>)}
      </div>{!visibleProducts.length && <div className="shop-no-results"><Search size={20} /><strong>Nothing on this shelf just yet.</strong><span>Try a different search or category.</span></div>}<div className="shop-origin-note"><span><ShieldCheckMini /></span><div><strong>Good dairy has a whole story.</strong><p>Every product here has a traceable route from local farm through careful processing to your neighbourhood.</p></div><Link to="/#how-it-works">See how it works <ArrowRight size={14} /></Link></div></div>
        <CartPanel cart={cart} onChange={updateCart} onCheckout={() => setCheckoutOpen(true)} ordered={ordered} />
      </section>
      <section className="shop-bottom-note"><span>GOODNESS, IN EVERY DROP</span><i>✳</i><span>LOCAL FARMS, LOCAL TABLES</span><i>✳</i><span>FRESHLY MADE WITH CARE</span></section>
    </main>
    <footer className="shop-footer"><Link to="/"><span>DF</span> DairyFlow</Link><span>Fresh milk, from people who care.</span><Link to="/login">I’m a dairy partner <ArrowRight size={14} /></Link></footer>
    {checkoutOpen && <CheckoutDialog total={total} itemCount={itemCount} onClose={() => setCheckoutOpen(false)} onComplete={completeOrder} />}
  </div>;
}

function ShieldCheckMini() {
  return <Check size={16} />;
}
