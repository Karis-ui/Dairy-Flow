import { MoreHorizontal, ShieldCheck } from "lucide-react";

export default function QualityPanel({ collections }) {
  const live = typeof collections?.rejectionRatePct === "number";
  const rejected = live ? collections.rejectionRatePct : 3.2;
  const passing = Math.max(0, 100 - rejected);
  const fat = collections?.avgFatPct;
  return (
    <section className="panel quality-panel">
      <div className="panel-heading"><div><h2>Milk quality</h2><p>{live ? "Collection results · last 14 days" : "Sample collection breakdown"}</p></div><button className="icon-button" aria-label="More quality options"><MoreHorizontal size={20} /></button></div>
      <div className="quality-content">
        <div className="donut-wrap"><div className="donut" style={live ? { background: `conic-gradient(#2b795e 0 ${passing}%, #e8b769 ${passing}% 100%)` } : undefined}><div className="donut-center"><strong>{passing.toFixed(1)}<span>%</span></strong><small>not rejected</small></div></div></div>
        <div className="quality-legend">
          <div><i className="legend-dot grade-a" /><span>Not rejected</span><strong>{passing.toFixed(1)}%</strong></div>
          <div><i className="legend-dot flagged" /><span>Rejected</span><strong>{rejected.toFixed(1)}%</strong></div>
          <div><i className="legend-dot grade-b" /><span>Avg. fat</span><strong>{fat == null ? "—" : `${fat}%`}</strong></div>
        </div>
      </div>
      <div className="quality-note"><ShieldCheck size={15} /><span>{live ? "Live quality summary from server data" : <>Quality comparison is <strong>sample data</strong></>}</span></div>
    </section>
  );
}
