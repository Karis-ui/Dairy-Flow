import { ArrowRight, Instagram, Linkedin, Milk } from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "./Brand.jsx";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-column"><Brand light /><p>A more connected dairy chain. Better for the people who make it, and the people who love it.</p><div className="footer-socials"><a href="#instagram" aria-label="Instagram"><Instagram size={16} /></a><a href="#linkedin" aria-label="LinkedIn"><Linkedin size={16} /></a></div></div>
        <div className="footer-link-group"><span>EXPLORE</span><Link to="/#how-it-works">How it works</Link><Link to="/#our-network">Our network</Link><Link to="/shop">Shop dairy</Link></div>
        <div className="footer-link-group"><span>YOUR WORKSPACE</span><Link to="/login">Farmers</Link><Link to="/login">Collection partners</Link><Link to="/login">Retailers & processors</Link></div>
        <div className="footer-newsletter"><span>GOOD THINGS, FRESHLY DELIVERED</span><p>Updates from the people growing a better dairy future.</p><Link to="/shop">Discover local dairy <ArrowRight size={15} /></Link></div>
      </div>
      <div className="footer-bottom"><span>© 2026 DairyFlow. All good things, from farm to fridge.</span><div><Link to="/#privacy">Privacy</Link><Link to="/#terms">Terms</Link><span><i /> Every drop matters</span></div></div>
    </footer>
  );
}
