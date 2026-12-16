import { MoreHorizontal, ShieldCheck } from "lucide-react";

export default function QualityPanel() {
  return (
    <section className="panel quality-panel">
      <div className="panel-heading"><div><h2>Milk quality</h2><p>Today’s collection breakdown</p></div><button className="icon-button" aria-label="More quality options"><MoreHorizontal size={20} /></button></div>
      <div className="quality-content">
        <div className="donut-wrap"><div className="donut"><div className="donut-center"><strong>96.8<span>%</span></strong><small>pass rate</small></div></div></div>
        <div className="quality-legend">
          <div><i className="legend-dot grade-a" /><span>Grade A</span><strong>82.4%</strong></div>
          <div><i className="legend-dot grade-b" /><span>Grade B</span><strong>14.4%</strong></div>
          <div><i className="legend-dot flagged" /><span>Flagged</span><strong>3.2%</strong></div>
        </div>
      </div>
      <div className="quality-note"><ShieldCheck size={15} /><span>Quality is <strong>2.1% higher</strong> than last month</span></div>
    </section>
  );
}
