import { useCallback, useState } from "react";
import { ArrowRight, Bell, Boxes, ClipboardCheck, CloudSun, Droplets, Factory, Milk, PackageCheck, Plus, Snowflake, Truck, Users, Wallet } from "lucide-react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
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
import { useAuth } from "../../context/AuthContext.jsx";
import { translate } from "../../data/localization.js";
import useApiData from "../../api/useApiData.js";
import { apiRequest } from "../../api/client.js";
import { dashboardActivity, dashboardMetrics, endpointForWorkspace, mapWorkspaceRows, summaryPath } from "../../api/workspaceData.js";

const IDENTITY = (value) => value;
const metricIcons = { "Milk collected": Droplets, "Milk received": Droplets, "Milk delivered": Droplets, "Active farmers": Users, "Transfers in transit": Truck, "Open alerts": Bell, "Tanks online": Snowflake, "Active batches": Factory, "Raw milk": Milk, "Open orders": PackageCheck, "Orders delivered": Truck, "Products available": Boxes, "Deliveries": Droplets, "Quality issues": ClipboardCheck, "Average fat": Milk };
const overviewSection = { admin: "collections", finance: "collections", inspector: "quality", farmer: "deliveries", collection: "intake", chilling: "temperature", processor: "production", retailer: "orders" };

export default function WorkspaceOverviewPage({ roleKey }) {
  const role = getRole(roleKey);
  const config = roleOverviewContent[roleKey] || roleOverviewContent.admin;
  const { locale } = useOutletContext();
  const t = (value) => translate(value, locale);
  const { collections, addCollection } = useCollections();
  const { isAuthenticated } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const navigate = useNavigate();
  const actionPath = roleKey === "admin" ? "collections" : roleKey === "farmer" ? "deliveries" : roleKey === "retailer" ? "catalog" : roleKey === "processor" ? "receiving" : roleKey === "chilling" ? "inbound" : "intake";
  const actionLabel = roleKey === "farmer" ? "View deliveries" : roleKey === "retailer" ? "Browse products" : "New collection";
  const summary = useApiData(summaryPath(roleKey), null, IDENTITY);
  const dashboardRowsPath = endpointForWorkspace(roleKey, overviewSection[roleKey]);
  const fallbackDashboardRows = roleKey === "admin"
    ? collections
    : sectionRows[config.rows] || [];
  const mapDashboardRows = useCallback((data) => {
    if (roleKey === "admin") {
      return (Array.isArray(data) ? data : []).map((item) => ({
        id: item.code,
        farmer: item.farmer?.name || "—",
        point: item.facility?.name || "—",
        volume: item.volumeL,
        quality: item.status === "accepted" ? "Grade A" : item.status === "rejected" ? "Grade B" : "Pending",
        time: item.collectedAt ? new Intl.DateTimeFormat("en-KE", { hour: "2-digit", minute: "2-digit" }).format(new Date(item.collectedAt)) : "—",
        status: item.status?.replaceAll("_", " ") || "Pending",
      }));
    }
    return mapWorkspaceRows(data, overviewSection[roleKey], roleKey);
  }, [roleKey]);
  const dashboardRows = useApiData(dashboardRowsPath, fallbackDashboardRows, mapDashboardRows);
  const liveMetrics = (summary.data ? dashboardMetrics(summary.data, roleKey) : config.metrics)
    .map(([title, value, unit, delta, tone, icon]) => [t(title), value, t(unit), t(delta), tone, icon || metricIcons[title], title]);
  const activityEvents = summary.data ? dashboardActivity(summary.data) : null;

  return (
    <>
      <div className="welcome-row">
        <div><div className="eyebrow">{new Intl.DateTimeFormat(locale === "sw" ? "sw-KE" : "en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()).toUpperCase()} <span className="weather"><CloudSun size={13} /> 21°C · Kiambu</span></div><h1>{t(config.greeting)} <span>✳</span></h1><p>{t(config.summary)}</p></div>
        <button className="primary-button add-button" onClick={() => roleKey === "admin" || roleKey === "collection" ? setDialogOpen(true) : navigate(`/workspace/${roleKey}/${actionPath}`)}><Plus size={17} />{t(actionLabel)}</button>
      </div>
      <div className="stats-grid">{liveMetrics.map(([title, value, unit, delta, tone, icon, metricKey], index) => <MetricCard key={metricKey} title={title} value={value} unit={unit} delta={delta} deltaLabel={summary.data ? delta : index === 0 ? "compared to last period" : "this week"} tone={tone} icon={icon || Droplets} trend={metricKey === "Pending payouts" ? "down" : "up"} />)}</div>
      {roleKey === "admin" ? <>
        <div className="insights-grid"><VolumeChart collections={summary.data?.collections} /><QualityPanel collections={summary.data?.collections} /></div>
        <div className="lower-grid"><CollectionsTable collections={dashboardRows.data} onAdd={() => setDialogOpen(true)} /><ActivityPanel events={activityEvents} /></div>
        <div className="network-strip"><div className="network-summary"><div className="network-icon"><Factory size={18} /></div><div><strong>{t("Your network at a glance")}</strong><span>{summary.data ? t("Partner totals are illustrative until the API exposes network counts.") : t("Everything connected, every step accounted for.")}</span></div></div><div className="network-nodes"><span><i className="node-green" /> 12 {t("collection points")}</span><b>·</b><span><i className="node-blue" /> 4 {t("chilling centers")}</span><b>·</b><span><i className="node-amber" /> 3 {t("processors")}</span><b>·</b><span><i className="node-purple" /> 28 {t("retailers")}</span></div><Link to="/workspace/admin/partners" aria-label={t("Explore network")}><ArrowRight size={17} /></Link></div>
      </> : <div className="role-dashboard-grid">
        <section className="panel role-focus-panel"><div className="panel-heading"><div><h2>{t(roleKey === "farmer" ? "Farm performance" : roleKey === "collection" ? "Collection activity" : roleKey === "chilling" ? "Cold-chain status" : roleKey === "processor" ? "Production at a glance" : "Store activity")}</h2><p>{t("Your latest operational updates")}</p></div><Link className="text-link" to={`/workspace/${roleKey}/${actionPath}`}>{t("View details")} <ArrowRight size={14} /></Link></div>
          {roleKey === "farmer" ? <div className="farmer-highlight"><div className="farmer-highlight-value">{summary.data?.last30d?.volumeL ?? "4,820"} <span>{t("litres in the last 30 days")}</span></div><div className="farmer-progress"><i /></div><div className="farmer-highlight-note">{t("Delivery and quality details are available in your farm records.")}</div><div className="highlight-facts"><span>{summary.data?.last30d?.lots ?? 12} {t("delivery days")}</span><span>{summary.data?.last30d?.rejected ?? 0} {t("rejected deliveries")}</span><span>{summary.data?.farmer?.collectionPoint?.name || t("Collection point assigned")}</span></div></div> : <WorkspaceTable columns={["ACTIVITY", "LOCATION / DETAIL", "UPDATED", "VOLUME / READING", "STATUS"].map(t)} rows={dashboardRows.data} compact />}
        </section>
        <ActivityPanel events={activityEvents} />
      </div>}
      {(summary.error || dashboardRows.error) && <div className="api-fallback-notice" role="status">{summary.error || dashboardRows.error}</div>}
      <footer className="page-footer"><span>© 2026 DairyFlow · Built for better dairy.</span><span><i className="connection-dot" /> All systems operational</span></footer>
      {dialogOpen && <AddCollectionDialog onClose={() => setDialogOpen(false)} onSave={async (form) => {
        if (isAuthenticated) {
          await apiRequest("/collections", { method: "POST", body: form });
          dashboardRows.reload();
          summary.reload();
        } else {
          addCollection(form);
        }
      }} />}
    </>
  );
}
