import { Check, Snowflake, Truck, Wallet } from "lucide-react";
import { activityEvents } from "../data/collections.js";
import { Link } from "react-router-dom";

const icons = { snowflake: Snowflake, check: Check, truck: Truck, wallet: Wallet };

export default function ActivityPanel({ events }) {
  const activity = events || activityEvents;
  return (
    <section className="panel activity-panel">
      <div className="panel-heading"><div><h2>Recent activity</h2><p>What’s happening across your network</p></div><span className={`live-indicator ${events ? "" : "sample-indicator"}`}><i /> {events ? "SERVER" : "SAMPLE"}</span></div>
      <div className="activity-list">
        {activity.map(({ title, detail, time, tone, icon }) => {
          const Icon = icons[icon];
          return <div className="activity-item" key={title}><div className={`activity-icon ${tone}`}><Icon size={16} /></div><div className="activity-copy"><strong>{title}</strong><span>{detail}</span></div><time>{time}</time></div>;
        })}
        {!activity.length && <div className="empty-search">No recent server activity.</div>}
      </div>
      <Link className="view-all-button activity-link" to="/workspace/admin/reports">View activity log <span aria-hidden="true">→</span></Link>
    </section>
  );
}
