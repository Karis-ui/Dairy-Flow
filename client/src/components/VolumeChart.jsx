import { useState } from "react";
import { ChevronDown } from "lucide-react";

const chartValues = [52, 63, 47, 74, 65, 85, 68, 91, 73, 82, 61, 77, 95, 78, 89, 72, 99, 82, 68, 91, 77, 86, 71, 96, 80, 72, 88, 66, 94, 78];

export default function VolumeChart() {
  const [period, setPeriod] = useState("Last 30 days");
  const points = chartValues.map((value, index) => `${(index / (chartValues.length - 1)) * 600},${150 - value * 1.24}`).join(" ");
  return (
    <section className="panel volume-panel">
      <div className="panel-heading chart-heading">
        <div><h2>Milk volume</h2><p>Collection performance across your network</p></div>
        <div className="chart-controls"><span className="chart-legend"><i /> Volume collected</span><label className="period-select"><select value={period} onChange={(event) => setPeriod(event.target.value)}><option>Last 30 days</option><option>Last 7 days</option><option>This year</option></select><ChevronDown size={14} /></label></div>
      </div>
      <div className="chart-total"><strong>384,290 <small>L</small></strong><span className="delta delta-positive">↗ 8.2%</span><span className="delta-context">compared to previous period</span></div>
      <div className="chart-wrap">
        <div className="chart-axis"><span>16k</span><span>12k</span><span>8k</span><span>4k</span><span>0</span></div>
        <div className="chart-main">
          <div className="chart-grid"><i /><i /><i /><i /><i /></div>
          <svg className="volume-chart" viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="Milk volume trend across the last 30 days">
            <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2b795e" stopOpacity=".19" /><stop offset="100%" stopColor="#2b795e" stopOpacity="0" /></linearGradient></defs>
            <polygon points={`0,150 ${points} 600,150`} fill="url(#chartFill)" />
            <polyline points={points} fill="none" stroke="#2b795e" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="600" cy={150 - chartValues[chartValues.length - 1] * 1.24} r="5" fill="#fff" stroke="#2b795e" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="chart-x"><span>Nov 16</span><span>Nov 21</span><span>Nov 26</span><span>Dec 1</span><span>Dec 6</span><span>Dec 10</span><span>Dec 15</span></div>
        </div>
      </div>
    </section>
  );
}
