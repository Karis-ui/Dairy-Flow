import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, FileUp, Plus, X } from "lucide-react";
import { useParams } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import CreateUserDialog from "../../components/CreateUserDialog.jsx";

const inviteRoles = [
  { value: "collection_clerk", label: "Collection point operator", facilityType: "collection_point" },
  { value: "chilling_manager", label: "Chilling center operator", facilityType: "chilling_center" },
  { value: "processor", label: "Processing plant operator", facilityType: "processor" },
  { value: "retailer", label: "Retailer", facilityType: "retailer" },
  { value: "farmer", label: "Farmer", facilityType: "collection_point" },
];

export function parseInviteCsv(input) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"' && quoted && input[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }
  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2) throw new Error("The CSV must include a header and at least one person.");

  const headers = rows[0].map((header, index) => (index === 0 ? header.replace(/^\uFEFF/, "") : header).toLowerCase());
  const columns = ["name", "email", "phone"].map((header) => headers.indexOf(header));
  if (columns.some((index) => index < 0)) throw new Error("CSV headers must include name, email, and phone.");
  const users = rows.slice(1).map((cells) => ({
    name: cells[columns[0]] || "",
    email: (cells[columns[1]] || "").toLowerCase(),
    phone: cells[columns[2]] || "",
  }));
  if (users.length > 100) throw new Error("Upload no more than 100 people at a time.");
  if (users.some((person) => !person.name || !person.email || !person.phone)) {
    throw new Error("Every CSV row must include a name, email, and phone.");
  }
  return users;
}

const displayFacility = (user) => user.facility?.name || "—";
const displayStatus = (value) => String(value || "").replaceAll("_", " ");

export default function AccessManagementPage() {
  const { role: roleKey } = useParams();
  const auth = useAuth();
  const isManager = roleKey === "facilityManager";
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [inviteRole, setInviteRole] = useState("");
  const [facilityId, setFacilityId] = useState(auth.user?.facility?.id || "");
  const [singleInvitee, setSingleInvitee] = useState({ name: "", email: "", phone: "" });
  const [csvInvitees, setCsvInvitees] = useState([]);
  const [csvName, setCsvName] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [confirmDisableId, setConfirmDisableId] = useState(null);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const [userRows, registrationRows] = await Promise.all([
      apiRequest("/users?limit=100"),
      apiRequest("/users/registrations"),
    ]);
    setUsers(userRows || []);
    setRequests(registrationRows || []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest("/users?limit=100"),
      apiRequest("/users/registrations"),
      isManager ? Promise.resolve([]) : apiRequest("/auth/registration-options"),
    ])
      .then(([userRows, registrationRows, facilityRows]) => {
        if (!active) return;
        setUsers(userRows || []);
        setRequests(registrationRows || []);
        setFacilities(facilityRows || []);
      })
      .catch((loadError) => { if (active) setError(`Could not load user access: ${loadError.message}`); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isManager]);

  const selectedFacility = isManager
    ? auth.user?.facility
    : facilities.find((facility) => facility._id === facilityId);
  const availableRoles = useMemo(
    () => inviteRoles.filter((item) => !selectedFacility || item.facilityType === selectedFacility.type),
    [selectedFacility],
  );
  useEffect(() => {
    if (!availableRoles.some((item) => item.value === inviteRole)) setInviteRole(availableRoles[0]?.value || "");
  }, [availableRoles, inviteRole]);

  async function reviewRequest(id, decision) {
    setError("");
    setNotice("");
    let result;
    try {
      result = await apiRequest(`/users/registrations/${id}/${decision}`, { method: "POST" });
    } catch (reviewError) {
      setError(reviewError.message || `Could not ${decision} this request.`);
      return;
    }
    setNotice(result?.notificationSent === false
      ? `Request ${decision === "approve" ? "approved" : "declined"}, but the SMS could not be delivered.`
      : `Request ${decision === "approve" ? "approved" : "declined"}.`);
    try {
      await refresh();
    } catch (refreshError) {
      setError(`The request was processed, but the list could not refresh: ${refreshError.message}`);
    }
  }

  async function loadCsv(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      if (file.size > 1_000_000) throw new Error("CSV files must be smaller than 1 MB.");
      const parsed = parseInviteCsv(await file.text());
      setCsvInvitees(parsed);
      setCsvName(file.name);
      setResults([]);
    } catch (parseError) {
      setError(parseError.message);
      setCsvInvitees([]);
      setCsvName("");
    } finally {
      event.target.value = "";
    }
  }

  async function sendInvitations(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setResults([]);
    const invitees = csvInvitees.length ? csvInvitees : [singleInvitee];
    setSubmitting(true);
    try {
      const created = await apiRequest("/users/invitations", {
        method: "POST",
        body: {
          role: inviteRole,
          ...(isManager ? {} : { facility: facilityId }),
          users: invitees,
        },
      });
      setResults(created || []);
      const sentCount = (created || []).filter((item) => item.status === "sent").length;
      setNotice(`${sentCount} of ${invitees.length} invitation${invitees.length === 1 ? "" : "s"} sent by SMS.`);
      setCsvInvitees([]);
      setCsvName("");
      setSingleInvitee({ name: "", email: "", phone: "" });
    } catch (inviteError) {
      setError(inviteError.message || "Could not send invitations.");
    } finally {
      setSubmitting(false);
    }
  }

  async function createAccount(form) {
    const result = await apiRequest("/users", { method: "POST", body: form });
    if (!result?.user || !result.temporaryPassword) throw new Error("The server did not return the temporary password.");
    setCreatedCredentials({ name: result.user.name, email: result.user.email, password: result.temporaryPassword });
    try {
      await refresh();
    } catch (refreshError) {
      setNotice(`Account created, but the user list could not refresh: ${refreshError.message}`);
    }
  }

  async function setUserStatus(user, status) {
    setError("");
    setNotice("");
    setUpdatingUserId(user._id);
    try {
      await apiRequest(`/users/${user._id}`, { method: "PATCH", body: { status } });
      setUsers((current) => current.map((item) => item._id === user._id ? { ...item, status } : item));
      setConfirmDisableId(null);
      setNotice(`${user.name}’s account is ${status === "active" ? "active" : "disabled"}.`);
    } catch (statusError) {
      setError(statusError.message || `Could not ${status === "active" ? "enable" : "disable"} this account.`);
    } finally {
      setUpdatingUserId(null);
    }
  }

  function canManageUser(user) {
    if (user._id === auth.user?.id) return false;
    if (isManager && ["admin", "finance", "inspector", "facility_manager"].includes(user.role)) return false;
    return true;
  }

  return (
    <div className="section-page access-management">
      <div className="section-page-heading">
        <div className="section-heading-copy">
          <div className="eyebrow">ADMINISTRATION</div>
          <h1>User management</h1>
          <p>Review access requests and invite people to the right facility.</p>
        </div>
        {!isManager && <button className="primary-button" onClick={() => setDialogOpen(true)}><Plus size={16} /> Add account</button>}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="access-notice" role="status">{notice}</p>}
      {createdCredentials && <div className="admin-credential-notice" role="status">
        <div><strong>Account created: {createdCredentials.name} ({createdCredentials.email})</strong><span>Copy this temporary password now; it will not be shown again.</span><code>{createdCredentials.password}</code></div>
        <button type="button" onClick={() => setCreatedCredentials(null)} aria-label="Dismiss temporary password"><X size={16} /></button>
      </div>}

      <section className="access-panel">
        <div className="access-panel-heading"><div><span className="eyebrow">PENDING</span><h2>Access requests</h2></div><span className="access-count">{requests.length}</span></div>
        {loading ? <p>Loading requests…</p> : requests.length ? (
          <div className="access-request-list">
            {requests.map((request) => (
              <article className="access-request" key={request._id}>
                <div><strong>{request.name}</strong><span>{request.email} · {request.phone}</span><small>{displayStatus(request.role)} · {displayFacility(request)}</small></div>
                <div className="access-actions">
                  <button className="access-approve" onClick={() => reviewRequest(request._id, "approve")}><Check size={15} /> Approve</button>
                  <button className="access-reject" onClick={() => reviewRequest(request._id, "reject")}><X size={15} /> Decline</button>
                </div>
              </article>
            ))}
          </div>
        ) : <p className="access-empty">No pending requests.</p>}
      </section>

      <section className="access-panel">
        <div className="access-panel-heading"><div><span className="eyebrow">TEAM ACCESS</span><h2>Invite people</h2></div></div>
        <p>Invitations are delivered by SMS and expire after seven days. The recipient’s phone receives a one-time activation link.</p>
        <form className="access-invite-form" onSubmit={sendInvitations}>
          <label className="form-field">Role
            <select required value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} disabled={!availableRoles.length}>
              {availableRoles.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
            </select>
          </label>
          {!isManager && <label className="form-field">Facility
            <select required value={facilityId} onChange={(event) => setFacilityId(event.target.value)}>
              <option value="">Choose a facility</option>
              {facilities.map((facility) => <option value={facility._id} key={facility._id}>{facility.name} ({facility.code})</option>)}
            </select>
          </label>}
          {csvInvitees.length ? (
            <div className="access-csv-ready">
              <FileUp size={18} /><span><strong>{csvName}</strong><small>{csvInvitees.length} people ready to invite</small></span>
              <button type="button" onClick={() => { setCsvInvitees([]); setCsvName(""); }}>Use one invite</button>
            </div>
          ) : (
            <div className="access-invite-fields">
              <label className="form-field">Full name<input required value={singleInvitee.name} onChange={(event) => setSingleInvitee({ ...singleInvitee, name: event.target.value })} /></label>
              <label className="form-field">Email<input required type="email" value={singleInvitee.email} onChange={(event) => setSingleInvitee({ ...singleInvitee, email: event.target.value })} /></label>
              <label className="form-field">Mobile phone<input required type="tel" placeholder="07xx xxx xxx" value={singleInvitee.phone} onChange={(event) => setSingleInvitee({ ...singleInvitee, phone: event.target.value })} /></label>
            </div>
          )}
          <label className="access-upload">
            <FileUp size={16} /> Upload CSV for bulk invites
            <input type="file" accept=".csv,text/csv" onChange={loadCsv} />
          </label>
          <p className="onboarding-hint">CSV headers: <code>name,email,phone</code> (up to 100 people).</p>
          <button type="submit" className="primary-button access-invite-submit" disabled={submitting || !inviteRole || (!isManager && !facilityId)}>
            {submitting ? "Sending…" : `Send ${csvInvitees.length || 1} invitation${csvInvitees.length === 1 ? "" : "s"}`}
          </button>
        </form>
        {results.length > 0 && <ul className="access-invite-results">{results.map((result) => <li key={`${result.email}-${result.status}`} className={result.status}><strong>{result.name}</strong> — {result.status === "sent" ? "SMS sent" : result.reason}</li>)}</ul>}
      </section>

      <section className="access-panel">
        <div className="access-panel-heading"><div><span className="eyebrow">ACCOUNTS</span><h2>Users</h2></div><span className="access-count">{users.length}</span></div>
        {loading ? <p>Loading users…</p> : users.length ? (
          <div className="access-user-list">
            {users.map((user) => <article className="access-user" key={user._id}>
              <div><strong>{user.name}</strong><span>{user.email}</span></div>
              <span>{displayStatus(user.role)}</span>
              <span>{displayFacility(user)}</span>
              <span className={`access-user-status ${user.status}`}>{displayStatus(user.status)}</span>
              <div className="access-user-actions">
                {canManageUser(user) && user.status === "active" && confirmDisableId === user._id ? (
                  <>
                    <span>Disable this account?</span>
                    <button type="button" className="access-disable-confirm" disabled={updatingUserId === user._id} onClick={() => setUserStatus(user, "disabled")}>
                      {updatingUserId === user._id ? "Disabling…" : "Confirm"}
                    </button>
                    <button type="button" className="access-user-cancel" disabled={updatingUserId === user._id} onClick={() => setConfirmDisableId(null)}>Cancel</button>
                  </>
                ) : canManageUser(user) && user.status === "active" ? (
                  <button type="button" className="access-user-disable" aria-label={`Disable ${user.name}`} onClick={() => setConfirmDisableId(user._id)}>Disable</button>
                ) : canManageUser(user) ? (
                  <button type="button" className="access-user-enable" aria-label={`Enable ${user.name}`} disabled={updatingUserId === user._id} onClick={() => setUserStatus(user, "active")}>
                    {updatingUserId === user._id ? "Enabling…" : "Enable"}
                  </button>
                ) : <span className="access-current-account">{user._id === auth.user?.id ? "You" : "Managed by system admin"}</span>}
              </div>
            </article>)}
          </div>
        ) : <p className="access-empty">No accounts have been added to this facility yet.</p>}
      </section>
      {dialogOpen && <CreateUserDialog onClose={() => setDialogOpen(false)} onSave={createAccount} />}
    </div>
  );
}
