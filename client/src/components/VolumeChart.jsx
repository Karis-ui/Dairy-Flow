import { useState } from "react";
import { ChevronDown } from "lucide-react";

const chartValues = [52, 63, 47, 74, 65, 85, 68, 91, 73, 82, 61, 77, 95, 78, 89, 72, 99, 82, 68, 91, 77, 86, 71, 96, 80, 72, 88, 66, 94, 78];

export default function VolumeChart({ collections }) {
  const [period, setPeriod] = useState("Last 30 days");
  const liveTrend = Array.isArray(collections?.trend) && collections.trend.length > 0 ? collections.trend : null;
  const values = liveTrend ? liveTrend.map((item) => item.volumeL || 0) : chartValues;
  const maxValue = Math.max(...values, 1);
  const points = values.map((value, index) => `${(index / Math.max(values.length - 1, 1)) * 600},${150 - (value / maxValue) * 130}`).join(" ");
  const total = liveTrend ? collections.totalL : 384290;
  const labels = liveTrend
    ? [0, Math.floor(liveTrend.length / 4), Math.floor(liveTrend.length / 2), Math.floor(liveTrend.length * .75), liveTrend.length - 1]
      .map((index) => new Intl.DateTimeFormat("en-KE", { month: "short", day: "numeric" }).format(new Date(liveTrend[index].date)))
    : ["Nov 16", "Nov 21", "Nov 26", "Dec 1", "Dec 6", "Dec 10", "Dec 15"];
  return (
    <section className="panel volume-panel">
      <div className="panel-heading chart-heading">
        <div><h2>Milk volume</h2><p>{liveTrend ? "Daily collection · last 14 days" : "Collection performance · sample data"}</p></div>
        {!liveTrend && <div className="chart-controls"><span className="chart-legend"><i /> Volume collected</span><label className="period-select"><select value={period} onChange={(event) => setPeriod(event.target.value)}><option>Last 30 days</option><option>Last 7 days</option><option>This year</option></select><ChevronDown size={14} /></label></div>}
      </div>
      <div className="chart-total"><strong>{new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(total || 0)} <small>L</small></strong>{liveTrend ? <span className="delta-context">{collections.todayL || 0} L today · {collections.yesterdayL || 0} L yesterday</span> : <><span className="delta delta-positive">↗ 8.2%</span><span className="delta-context">sample comparison</span></>}</div>
      <div className="chart-wrap">
        <div className="chart-axis"><span>{Math.round(maxValue).toLocaleString("en-KE")}</span><span>{Math.round(maxValue * .75).toLocaleString("en-KE")}</span><span>{Math.round(maxValue * .5).toLocaleString("en-KE")}</span><span>{Math.round(maxValue * .25).toLocaleString("en-KE")}</span><span>0</span></div>
        <div className="chart-main">
          <div className="chart-grid"><i /><i /><i /><i /><i /></div>
          <svg className="volume-chart" viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label={liveTrend ? "Milk volume trend across the last 14 days from the server" : "Sample milk volume trend"}>
            <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2b795e" stopOpacity=".19" /><stop offset="100%" stopColor="#2b795e" stopOpacity="0" /></linearGradient></defs>
            <polygon points={`0,150 ${points} 600,150`} fill="url(#chartFill)" />
            <polyline points={points} fill="none" stroke="#2b795e" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="600" cy={150 - (values[values.length - 1] / maxValue) * 130} r="5" fill="#fff" stroke="#2b795e" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="chart-x">{labels.map((label, index) => <span key={`${label}-${index}`}>{label}</span>)}</div>
        </div>
      </div>
    </section>
  );
}
