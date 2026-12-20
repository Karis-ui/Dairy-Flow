import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Leaf, Milk, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import { roles, workspaceRoleForUser } from "../data/navigation.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [role, setRole] = useState(searchParams.get("role") || "admin");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const auth = useAuth();

  function signIn(event) {
    event.preventDefault();
    setSubmitting(true);
    setNotice("");
    const form = new FormData(event.currentTarget);
    auth.signIn(form.get("email"), form.get("password"))
      .then((user) => navigate(`/workspace/${workspaceRoleForUser(user.role)}/trace`, { replace: true }))
      .catch((error) => setNotice(error.message || "Unable to sign in. Please try again."))
      .finally(() => setSubmitting(false));
  }

  return (
    <main className="login-page">
      <div className="login-side-art"><Brand light /><div className="login-art-copy"><span className="section-kicker">GOODNESS, IN EVERY DROP</span><h1>Every day,<br />a little more <em>connected.</em></h1><p>One place for your deliveries, your people, and the work that brings good dairy to every table.</p><div className="login-art-note"><Leaf size={17} /><span>Grown with care. Shared with care.</span></div></div><div className="login-art-decoration"><div /><div /><Milk size={120} /></div><div className="login-side-footer">© 2026 DairyFlow · Built for better dairy.</div></div>
      <section className="login-main"><Link className="login-back" to="/"><ArrowLeft size={15} /> Back to home</Link><div className="login-card"><div className="login-mobile-brand"><Brand /></div><span className="section-kicker">WELCOME BACK</span><h2>Your work starts here.</h2><p>Sign in with your DairyFlow account to open your workspace.</p><div className="login-preview-note">Use your server account for live data, or open a local sample preview.</div>
        <form onSubmit={signIn}>
          <label className="form-field">Email address<input name="email" required type="email" placeholder="you@yourdairy.co.ke" /></label>
          <label className="form-field">Password<span className="password-field"><input name="password" required type={showPassword ? "text" : "password"} placeholder="Enter your password" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          <div className="login-options"><label><input type="checkbox" /> Remember me</label><button type="button" onClick={() => setNotice("Ask your organization administrator to help reset your password.")}>Forgot password?</button></div>
          {notice && <p className="login-notice" role="status">{notice}</p>}
          <button type="submit" className="primary-button login-submit" disabled={submitting}>{submitting ? "Signing in…" : "Continue to workspace"} <ArrowRight size={16} /></button>
        </form>
        <div className="login-preview-action">
          <label className="form-field">Preview workspace<select value={role} onChange={(event) => setRole(event.target.value)}>{Object.entries(roles).filter(([key]) => !["finance", "inspector", "facilityManager"].includes(key)).map(([key, item]) => <option value={key} key={key}>{item.name} — {item.category}</option>)}</select></label>
          <button type="button" className="outline-button" onClick={() => { auth.startPreview(role); navigate(`/workspace/${role}/trace`, { replace: true }); }}>Open sample preview</button>
        </div>
        <div className="login-secure"><ShieldCheck size={15} /> Your workspace is private and secure.</div>
        <div className="login-shop-link">Just looking for good dairy? <Link to="/shop">Visit the shop <ArrowRight size={14} /></Link></div>
      </div>      <div className="login-help">Need access? <Link to="/register">Request access</Link> or ask your facility manager for an invitation.</div></section>
    </main>
  );
}
