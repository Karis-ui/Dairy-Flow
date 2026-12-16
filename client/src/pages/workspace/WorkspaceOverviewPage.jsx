import { useState } from "react";
import { ArrowRight, CloudSun, Factory, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import ActivityPanel from "../../components/ActivityPanel.jsx";
import AddCollectionDialog from "../../components/AddCollectionDialog.jsx";
import CollectionsTable from "../../components/CollectionsTable.jsx";
import MetricCard from "../../components/MetricCard.jsx";
import QualityPanel from "../../components/QualityPanel.jsx";
import VolumeChart from "../../components/VolumeChart.jsx";
import { useCollections } from "../../context/CollectionContext.jsx";
import { roleOverviewContent, sectionRows } from "../../data/workspaceContent.js";
import { getRole } from "../../data/navigation.js";
import WorkspaceTable from "./WorkspaceTable.jsx";

export default function WorkspaceOverviewPage({ roleKey }) {
  const role = getRole(roleKey);
  const config = roleOverviewContent[roleKey] || roleOverviewContent.admin;
  const { collections, addCollection } = useCollections();
  const [dialogOpen, setDialogOpen] = useState(false);
  const navigate = useNavigate();
  const actionPath = roleKey === "admin" ? "collections" : roleKey === "farmer" ? "deliveries" : roleKey === "retailer" ? "catalog" : roleKey === "processor" ? "receiving" : roleKey === "chilling" ? "inbound" : "intake";
  const actionLabel = roleKey === "farmer" ? "View deliveries" : roleKey === "retailer" ? "Browse products" : "New collection";

  return (
    <>
      <div className="welcome-row">
        <div><div className="eyebrow">{new Intl.DateTimeFormat("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()).toUpperCase()} <span className="weather"><CloudSun size={13} /> 21°C · Kiambu</span></div><h1>{config.greeting} <span>✳</span></h1><p>{config.summary}</p></div>
        <button className="primary-button add-button" onClick={() => roleKey === "admin" || roleKey === "collection" ? setDialogOpen(true) : navigate(`/workspace/${roleKey}/${actionPath}`)}><Plus size={17} />{actionLabel}</button>
      </div>
      <div className="stats-grid">{config.metrics.map(([title, value, unit, delta, tone, icon], index) => <MetricCard key={title} title={title} value={value} unit={unit} delta={delta} deltaLabel={index === 0 ? "compared to last period" : "this week"} tone={tone} icon={icon} trend={title === "Pending payouts" ? "down" : "up"} />)}</div>
      {roleKey === "admin" ? <>
        <div className="insights-grid"><VolumeChart /><QualityPanel /></div>
        <div className="lower-grid"><CollectionsTable collections={collections} onAdd={() => setDialogOpen(true)} /><ActivityPanel /></div>
        <div className="network-strip"><div className="network-summary"><div className="network-icon"><Factory size={18} /></div><div><strong>Your network at a glance</strong><span>Everything connected, every step accounted for.</span></div></div><div className="network-nodes"><span><i className="node-green" /> 12 collection points</span><b>·</b><span><i className="node-blue" /> 4 chilling centers</span><b>·</b><span><i className="node-amber" /> 3 processors</span><b>·</b><span><i className="node-purple" /> 28 retailers</span></div><Link to="/workspace/admin/partners" aria-label="Explore network"><ArrowRight size={17} /></Link></div>
      </> : <div className="role-dashboard-grid">
        <section className="panel role-focus-panel"><div className="panel-heading"><div><h2>{roleKey === "farmer" ? "Farm performance" : roleKey === "collection" ? "Collection activity" : roleKey === "chilling" ? "Cold-chain status" : roleKey === "processor" ? "Production at a glance" : "Store activity"}</h2><p>Your latest operational updates</p></div><Link className="text-link" to={`/workspace/${roleKey}/${actionPath}`}>View details <ArrowRight size={14} /></Link></div>
          {roleKey === "farmer" ? <div className="farmer-highlight"><div className="farmer-highlight-value">4,820 <span>litres this month</span></div><div className="farmer-progress"><i /></div><div className="farmer-highlight-note">You’re <strong>12% ahead</strong> of last month — keep it up!</div><div className="highlight-facts"><span>12 delivery days</span><span>96.8% quality pass</span><span>Next statement · Dec 20</span></div></div> : <WorkspaceTable columns={["ACTIVITY", "LOCATION / DETAIL", "UPDATED", "VOLUME / READING", "STATUS"]} rows={sectionRows[config.rows]} compact />}
        </section>
        <ActivityPanel />
      </div>}
      <footer className="page-footer"><span>© 2026 DairyFlow · Built for better dairy.</span><span><i className="connection-dot" /> All systems operational</span></footer>
      {dialogOpen && <AddCollectionDialog onClose={() => setDialogOpen(false)} onSave={addCollection} />}
    </>
  );
}
