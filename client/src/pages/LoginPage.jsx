import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Leaf, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import { roles } from "../data/navigation.js";

export default function LoginPage() {
  const [role, setRole] = useState("admin");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();

  function signIn(event) {
    event.preventDefault();
    navigate(`/workspace/${role}/trace`);
  }

  return (
    <main className="login-page">
      <div className="login-side-art"><Brand light /><div className="login-art-copy"><span className="section-kicker">GOODNESS, IN EVERY DROP</span><h1>Every day,<br />a little more <em>connected.</em></h1><p>One place for your deliveries, your people, and the work that brings good dairy to every table.</p><div className="login-art-note"><Leaf size={17} /><span>Grown with care. Shared with care.</span></div></div><div className="login-art-decoration"><div /><div /><Milk size={120} /></div><div className="login-side-footer">© 2026 DairyFlow · Built for better dairy.</div></div>
      <section className="login-main"><Link className="login-back" to="/"><ArrowLeft size={15} /> Back to home</Link><div className="login-card"><div className="login-mobile-brand"><Brand /></div><span className="section-kicker">WELCOME BACK</span><h2>Your work starts here.</h2><p>Choose a workspace to preview its DairyFlow experience.</p><div className="login-preview-note">Demo UI only. Authentication and account data will connect to your backend.</div>
        <form onSubmit={signIn}>
          <label className="form-field">Workspace<select value={role} onChange={(event) => setRole(event.target.value)}>{Object.entries(roles).map(([key, item]) => <option value={key} key={key}>{item.name} — {item.category}</option>)}</select></label>
          <label className="form-field">Email address<input required type="email" placeholder="you@yourdairy.co.ke" /></label>
          <label className="form-field">Password<span className="password-field"><input required type={showPassword ? "text" : "password"} placeholder="Enter your password" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          <div className="login-options"><label><input type="checkbox" /> Remember me</label><button type="button" onClick={() => setNotice("Ask your organization administrator to help reset your password.")}>Forgot password?</button></div>
          {notice && <p className="login-notice" role="status">{notice}</p>}
          <button type="submit" className="primary-button login-submit">Continue to workspace <ArrowRight size={16} /></button>
        </form>
        <div className="login-secure"><ShieldCheck size={15} /> Your workspace is private and secure.</div>
        <div className="login-shop-link">Just looking for good dairy? <Link to="/shop">Visit the shop <ArrowRight size={14} /></Link></div>
      </div><div className="login-help">Need access? <a href="mailto:hello@dairyflow.co.ke">Talk to your cooperative administrator</a></div></section>
    </main>
  );
}
