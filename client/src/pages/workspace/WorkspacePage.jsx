import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import AddCollectionDialog from "../../components/AddCollectionDialog.jsx";
import CreateFarmerDialog from "../../components/CreateFarmerDialog.jsx";
import MetricCard from "../../components/MetricCard.jsx";
import WorkspaceActionDialog from "../../components/WorkspaceActionDialog.jsx";
import CreateUserDialog from "../../components/CreateUserDialog.jsx";
import AccessManagementPage from "./AccessManagementPage.jsx";
import { useCollections } from "../../context/CollectionContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getRole } from "../../data/navigation.js";
import { actionFields, sectionContent, sectionRows } from "../../data/workspaceContent.js";
import useApiData from "../../api/useApiData.js";
import { apiRequest } from "../../api/client.js";
import { endpointForWorkspace, mapWorkspaceRows } from "../../api/workspaceData.js";
import WorkspaceOverviewPage from "./WorkspaceOverviewPage.jsx";
import WorkspaceTable from "./WorkspaceTable.jsx";
import TracePage from "./TracePage.jsx";
import QualityTestDialog from "../../components/QualityTestDialog.jsx";
import TankReadingDialog from "../../components/TankReadingDialog.jsx";
import SettingsPage from "./SettingsPage.jsx";
import CreateRetailerOrderDialog from "../../components/CreateRetailerOrderDialog.jsx";

const sectionMetrics = {
  collections: [["Collected today", "12,840", "L", "8.2% vs. yesterday", "green"], ["Deliveries", "86", "", "Across 12 points", "mint"], ["Awaiting chilling", "2,420", "L", "3 loads", "amber"], ["Average quality", "96.8", "%", "Above target", "blue"]],
  quality: [["Quality pass rate", "96.8", "%", "2.1% this month", "green"], ["Tests today", "142", "", "Across 12 points", "mint"], ["Grade A", "82.4", "%", "Of passing batches", "amber"], ["Needs review", "4", "batches", "Assigned to QA", "blue"]],
  "cold-chain": [["Centers online", "4", "of 4", "All connected", "green"], ["Average temperature", "3.8", "°C", "Within safe range", "mint"], ["Loads in transit", "3", "", "Live monitoring", "amber"], ["Alerts today", "1", "alert", "Ruiru Bulk Tank", "blue"]],
  payments: [["Ready to pay", "482,500", "KSh", "For 186 farmers", "green"], ["Processed today", "186,400", "KSh", "24 farmers", "mint"], ["Awaiting approval", "42", "statements", "Review required", "amber"], ["Next payout", "Dec 20", "", "Scheduled", "blue"]]
};

function PageHeading({ config, onAction, actionLabel }) {
  const Icon = config.icon;
  return <div className="section-page-heading"><div className="section-heading-copy"><div className="eyebrow">{config.eyebrow}</div><h1>{config.title}</h1><p>{config.description}</p></div>{actionLabel && <button className="primary-button" onClick={onAction}><Plus size={16} />{actionLabel}</button>}<span className="section-heading-icon"><Icon size={25} /></span></div>;
}

function ActionNotice({ message, onClose }) {
  if (!message) return null;
  return <div className="toast"><span>✓</span>{message}<button onClick={onClose} aria-label="Dismiss notification">×</button></div>;
}

export default function WorkspacePage() {
  const { role: roleKey = "admin", section = "overview" } = useParams();
  const role = getRole(roleKey);
  const config = sectionContent[roleKey]?.[section] || (section === "profile" ? sectionContent.farmer.profile : null);
  const { collections, addCollection } = useCollections();
  const { isAuthenticated } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [tankReadingOpen, setTankReadingOpen] = useState(false);
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [farmerDialogOpen, setFarmerDialogOpen] = useState(false);
  const [retailerOrderOpen, setRetailerOrderOpen] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [paymentPolling, setPaymentPolling] = useState(false);
  const [paymentPollError, setPaymentPollError] = useState("");
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  useEffect(() => { setCreatedUser(null); }, [section]);
  const initialRows = useMemo(() => config ? (section === "collections" || section === "intake" ? collections.map((item) => ({ name: item.id, location: `${item.farmer} · ${item.point}`, category: item.time, volume: `${item.volume} L`, status: item.status })) : sectionRows[config.rows] || []) : [], [config, section, collections]);
  const apiPath = endpointForWorkspace(roleKey, section);
  const mapRows = useCallback((data) => mapWorkspaceRows(data, section, roleKey), [section, roleKey]);
  const apiRows = useApiData(apiPath, initialRows, mapRows);
  const [extraRows, setExtraRows] = useState([]);
  const rows = [...extraRows, ...(apiRows.data || initialRows)];

  useEffect(() => {
    if (!createdOrder?._id || !paymentPolling) return undefined;
    let active = true;
    async function refreshPayment() {
      try {
        const orders = await apiRequest("/orders?limit=100");
        if (!active) return;
        const latest = (Array.isArray(orders) ? orders : []).find((order) => order._id === createdOrder._id);
        if (latest) {
          setCreatedOrder(latest);
          setPaymentPollError("");
          if (latest.payment?.status === "paid" || latest.payment?.status === "failed") setPaymentPolling(false);
        }
      } catch (error) {
        if (active) setPaymentPollError(error.message || "Could not refresh payment status.");
      }
    }
    const interval = window.setInterval(refreshPayment, 5000);
    refreshPayment();
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [createdOrder?._id, paymentPolling]);

  if (roleKey === "facilityManager" && section !== "users" && section !== "profile") {
    return <Navigate to="/workspace/facilityManager/users" replace />;
  }
  if (section === "users" && isAuthenticated && ["admin", "facilityManager"].includes(roleKey)) {
    return <AccessManagementPage />;
  }
  if (section === "trace") return <TracePage />;
  if (section === "overview") return <WorkspaceOverviewPage roleKey={roleKey} />;
  if (section === "profile") return <SettingsPage />;
  if (["users", "audit"].includes(section) && roleKey !== "admin") return <Navigate to={`/workspace/${roleKey}/overview`} replace />;
  if (!config) return <Navigate to={`/workspace/${roleKey}/overview`} replace />;

  const metrics = sectionMetrics[section] || [["Items in view", "18", "", "Updated today", "green"], ["Activity today", "42", "", "Across your network", "mint"], ["Needs attention", "2", "", "Review recommended", "amber"], ["Performance", "96.8", "%", "On track", "blue"]];
  const actionLabel = config.action;

  function saveAction(form) {
    if (isAuthenticated) {
      throw new Error("This action is not connected to a live endpoint yet. No changes were saved.");
    }
    setExtraRows((previous) => [{ name: form.name.trim(), location: (form.location || form.detail || "Just added").trim(), category: (form.category || "Just now").trim(), volume: (form.volume || form.amount || "—").toString().trim(), status: form.status || "New" }, ...previous]);
    setNotice(`${actionLabel} saved to this preview`);
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function saveCollection(form) {
    if (isAuthenticated) {
      await apiRequest("/collections", { method: "POST", body: form });
      apiRows.reload();
      setNotice("Milk collection recorded successfully");
    } else {
      addCollection(form);
      setNotice("Milk collection recorded in this preview");
    }
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function saveQualityTest(form) {
    await apiRequest("/quality", { method: "POST", body: form });
    apiRows.reload();
    setNotice("Quality test recorded successfully");
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function saveTankReading(tankId, form) {
    await apiRequest(`/tanks/${tankId}/readings`, { method: "POST", body: form });
    apiRows.reload();
    setNotice("Temperature reading recorded successfully");
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function saveUser(form) {
    const result = await apiRequest("/users", { method: "POST", body: form });
    if (!result?.user || !result.temporaryPassword) {
      throw new Error("The server did not return the new user's temporary password.");
    }
    setCreatedUser({ name: result.user.name, email: result.user.email, password: result.temporaryPassword });
    apiRows.reload();
  }

  async function saveFarmer(form) {
    const farmer = await apiRequest("/farmers", { method: "POST", body: form });
    apiRows.reload();
    setNotice(`${farmer.name} registered. They can now request account access at /register using ${farmer.phone}.`);
    window.setTimeout(() => setNotice(""), 6000);
  }

  async function handleRowAction(row) {
    if (section !== "alerts" || !row.id || !isAuthenticated) return;
    await apiRequest(`/alerts/${row.id}/ack`, { method: "POST" });
    apiRows.reload();
    setNotice("Alert acknowledged");
    window.setTimeout(() => setNotice(""), 3000);
  }

  function handleAction() {
    if (roleKey === "retailer" && section === "orders") {
      if (isAuthenticated) setRetailerOrderOpen(true);
      else setNotice("Sign in as a retailer to place an order");
    } else if (section === "users") {
      if (isAuthenticated) setUserDialogOpen(true);
      else setNotice("Sign in as an administrator to add users");
    }
    else if (section === "farmers") {
      if (isAuthenticated && ["admin", "collection"].includes(roleKey)) setFarmerDialogOpen(true);
      else setNotice("Sign in as a collection point operator or administrator to register farmers");
    }
    else if (section === "collections" || section === "intake") setDialogOpen(true);
    else if (section === "quality" && isAuthenticated && ["admin", "collection", "inspector"].includes(roleKey)) setQualityOpen(true);
    else if (["cold-chain", "temperature"].includes(section) && isAuthenticated && ["admin", "chilling"].includes(roleKey)) setTankReadingOpen(true);
    else if (roleKey === "retailer" && ["catalog", "deliveries"].includes(section)) navigate("/shop");
    else if (section === "reports" && actionLabel === "Export report") {
      if (isAuthenticated) {
        setNotice("Live report export is not available from the server yet. No sample report was downloaded.");
        window.setTimeout(() => setNotice(""), 3000);
        return;
      }
      const csv = ["Report,Coverage,Volume,Status", ...rows.map((row) => [row.name, row.location, row.volume, row.status].map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))].join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "dairyflow-report.csv";
      link.click();
      URL.revokeObjectURL(url);
      setNotice("Report downloaded");
      window.setTimeout(() => setNotice(""), 3000);
    } else setActionOpen(true);
  }

  async function handleOrderCreated(order) {
    if (!order?._id || !order?.code || !Number.isFinite(order?.totalMinor)) {
      throw new Error("The server did not return the order code, ID, and total needed for payment.");
    }
    setCreatedOrder(order);
    setPaymentPollError("");
    setPaymentPolling(order.payment?.status !== "paid" && order.payment?.status !== "failed");
    apiRows.reload();
  }

  function resumePaymentChecks() {
    setPaymentPollError("");
    setPaymentPolling(true);
  }

  return <>
    <div className="section-page"><PageHeading config={config} onAction={handleAction} actionLabel={actionLabel} />
      {createdUser && <div className="admin-credential-notice" role="status">
        <div><strong>User created: {createdUser.name} ({createdUser.email})</strong><span>Save this temporary password now; it will not be shown again.</span><code>{createdUser.password}</code></div>
        <button type="button" onClick={() => setCreatedUser(null)} aria-label="Dismiss temporary password">×</button>
      </div>}
      <div className="stats-grid section-metrics">{(isAuthenticated && apiPath && !apiRows.isFallback ? [
        ["Records in view", String(apiRows.data.length), "", "From the server", "green"],
        ["Active records", String(apiRows.data.filter((row) => /active|accepted|available|on track|delivered/i.test(row.status)).length), "", "Current results", "mint"],
        ["Needs attention", String(apiRows.data.filter((row) => /attention|rejected|open|warning/i.test(row.status)).length), "", "Current results", "amber"],
        ["Loaded records", String(apiRows.data.length), "", "Current results", "blue"],
      ] : metrics).map(([title, value, unit, delta, tone], index) => <MetricCard key={title} title={title} value={value} unit={unit} delta={delta} deltaLabel={index === 0 ? "this reporting period" : "live network data"} tone={tone} icon={config.icon} />)}</div>
      <div className="section-context-strip"><div><strong>{role.name}</strong><span>{apiRows.error || (isAuthenticated && apiPath ? apiRows.loading ? "Loading live workspace data…" : apiRows.isFallback ? "No server data returned; showing local sample data." : "Showing data from the DairyFlow server." : isAuthenticated ? "This section is not connected to a server endpoint yet; showing sample data." : "Showing local sample data for preview.")}</span></div><Link to={`/workspace/${roleKey}/overview`}>Back to overview <ArrowRight size={14} /></Link></div>
      {roleKey === "retailer" && section === "orders" && createdOrder && <section className="retailer-payment-card" aria-live="polite">
        <div className="retailer-payment-heading"><div><span className="eyebrow">ORDER PAYMENT</span><h2>{createdOrder.code}</h2></div><strong>KSh {new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(createdOrder.totalMinor / 100)}</strong></div>
        <p>Pay via M-Pesa Paybill using <strong>{createdOrder.code}</strong> as the account number (BillRefNumber). Make the payment directly in M-Pesa; there is no in-app pay-now step.</p>
        {createdOrder.payment?.status === "reconciled" ? <p className="retailer-payment-reconciled" role="status">Payment received — pending verification. An administrator will resolve the verification.</p> : createdOrder.payment?.status === "paid" ? <p className="retailer-payment-paid" role="status">Payment received.</p> : createdOrder.payment?.status === "failed" ? <div className="retailer-payment-retry"><p role="status">Payment failed. You can retry by making another Paybill payment with the same account number.</p><button className="outline-button" onClick={resumePaymentChecks}>I’ve paid again — check status</button></div> : <p className="retailer-payment-pending" role="status">Waiting for M-Pesa payment confirmation…</p>}
        {paymentPollError && <p className="retailer-payment-error" role="alert">Could not refresh payment status: {paymentPollError}</p>}
      </section>}
      <WorkspaceTable title={config.title} description={config.description} columns={config.columns} rows={rows} onRowAction={section === "alerts" && isAuthenticated ? handleRowAction : undefined} />
      <footer className="page-footer"><span>© 2026 DairyFlow · Built for better dairy.</span><span><i className="connection-dot" /> All systems operational</span></footer>
    </div>
    {dialogOpen && <AddCollectionDialog onClose={() => setDialogOpen(false)} onSave={saveCollection} />}
    {farmerDialogOpen && <CreateFarmerDialog onClose={() => setFarmerDialogOpen(false)} onSave={saveFarmer} />}
    {qualityOpen && <QualityTestDialog onClose={() => setQualityOpen(false)} onSave={saveQualityTest} />}
    {tankReadingOpen && <TankReadingDialog onClose={() => setTankReadingOpen(false)} onSave={saveTankReading} />}
    {userDialogOpen && <CreateUserDialog onClose={() => setUserDialogOpen(false)} onSave={saveUser} />}
    {retailerOrderOpen && <CreateRetailerOrderDialog onClose={() => setRetailerOrderOpen(false)} onCreated={handleOrderCreated} />}
    {actionOpen && <WorkspaceActionDialog title={actionLabel} fields={actionFields[`${roleKey}.${section}`]} onClose={() => setActionOpen(false)} onSave={saveAction} />}
    <ActionNotice message={notice} onClose={() => setNotice("")} />
  </>;
}
