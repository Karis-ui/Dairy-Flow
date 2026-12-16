import { Milk } from "lucide-react";
import { Link } from "react-router-dom";

export default function Brand({ light = false, name = "dairyflow" }) {
  return (
    <Link className={`brand-lockup ${light ? "brand-light" : ""}`} to="/" aria-label="DairyFlow home">
      <span className="brand-mark"><Milk size={21} strokeWidth={2.2} /><i>.</i></span>
      <span className="brand-name">{name}<span>®</span></span>
    </Link>
  );
}
