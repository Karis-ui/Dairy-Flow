import { ArrowRight, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Brand from "./Brand.jsx";

export default function PublicHeader({ shop = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Brand />
        <nav className={`public-nav ${menuOpen ? "public-nav-open" : ""}`} aria-label="Main navigation">
          {shop ? <><Link to="/#how-it-works">How it works</Link><Link to="/#our-network">Our network</Link><Link to="/">About DairyFlow</Link></> : <><a href="#how-it-works">How it works</a><a href="#our-network">Our network</a><Link to="/shop">Shop dairy</Link></>}
          <Link to="/register">Request access</Link>
          <Link className="public-nav-mobile-link" to="/login">Sign in to your workspace</Link>
        </nav>
        <div className="public-header-actions"><Link className="public-signin" to="/login">Sign in</Link><Link className="public-header-cta" to="/shop">Shop local dairy <ArrowRight size={15} /></Link></div>
        <button className="public-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "Close menu" : "Open menu"}>{menuOpen ? <X size={21} /> : <Menu size={21} />}</button>
      </div>
    </header>
  );
}
