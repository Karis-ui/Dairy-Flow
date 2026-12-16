import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export default function MetricCard({ title, value, unit, delta, deltaLabel = "vs. last month", icon: Icon, tone = "green", trend = "up" }) {
  const positive = trend === "up";
  return (
    <article className="stat-card">
      <div className="stat-top"><span>{title}</span><div className={`stat-icon ${tone}`}><Icon size={18} /></div></div>
      <div className="stat-value">{value}<small>{unit}</small></div>
      <div className="stat-foot"><span className={`delta ${positive ? "delta-positive" : "delta-negative"}`}>{positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{delta}</span><span className="delta-context">{deltaLabel}</span></div>
      <div className={`stat-sparkline ${tone}`} aria-hidden="true"><svg viewBox="0 0 120 30" preserveAspectRatio="none"><path d={positive ? "M1 24 C12 20 17 26 28 17 S44 15 54 18 S69 8 79 12 S91 4 101 10 S112 4 119 2" : "M1 5 C12 10 17 4 28 12 S44 12 54 9 S69 17 79 14 S91 24 101 17 S112 23 119 27"} /></svg></div>
    </article>
  );
}
