import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { apiRequest, setAccessToken } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { translate } from "../../data/localization.js";

const roleNames = {
  admin: "Admin",
  finance: "Finance",
  collection_clerk: "Collection clerk",
  chilling_manager: "Chilling manager",
  inspector: "Inspector",
  processor: "Processor",
  retailer: "Retailer",
  farmer: "Farmer",
};

const ruleGroups = [
  {
    key: "pricing",
    title: "Milk pricing",
    fields: [
      ["basePricePerL", "Base price per litre", 0, 500, 0.1],
      ["fatBaselinePct", "Fat baseline (%)", 0, 10, 0.1],
      ["fatAdjPerPoint", "Fat adjustment per point", 0, 100, 0.1],
      ["snfBaselinePct", "SNF baseline (%)", 0, 15, 0.1],
      ["snfAdjPerPoint", "SNF adjustment per point", 0, 100, 0.1],
      ["minPricePerL", "Minimum price per litre", 0, 500, 0.1],
      ["maxPricePerL", "Maximum price per litre", 0, 500, 0.1],
      ["coopLevyPct", "Cooperative levy (%)", 0, 25, 0.1],
      ["maxAdvanceRecoveryPct", "Maximum advance recovery (%)", 0, 100, 0.1],
    ],
  },
  {
    key: "quality",
    title: "Quality thresholds",
    fields: [
      ["minFatPct", "Minimum fat (%)", 0, 10, 0.1],
      ["minSnfPct", "Minimum SNF (%)", 0, 15, 0.1],
      ["maxAcidityPct", "Maximum acidity (%)", 0, 1, 0.01],
      ["maxIntakeTempC", "Maximum intake temperature (°C)", 0, 60, 0.1],
    ],
  },
  {
    key: "coldChain",
    title: "Cold-chain temperature limits",
    fields: [
      ["targetMaxC", "Target maximum (°C)", -5, 20, 0.1],
      ["alertMaxC", "Alert threshold (°C)", -5, 30, 0.1],
      ["criticalMaxC", "Critical threshold (°C)", -5, 40, 0.1],
    ],
  },
];

function formatDate(value, locale) {
  return value
    ? new Intl.DateTimeFormat(locale === "sw" ? "sw-KE" : "en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "—";
}

function AccountTab({ auth, locale, setLocale, themePreference, setThemePreference }) {
  const [languageError, setLanguageError] = useState("");
  const [savingLanguage, setSavingLanguage] = useState(false);
  const t = (value) => translate(value, locale);
  const user = auth.user || {};
  const facilityName = typeof user.facility === "object" ? user.facility?.name : user.facility;

  async function changeLanguage(value) {
    setLanguageError("");
    setSavingLanguage(true);
    try {
      if (auth.isAuthenticated) {
        await apiRequest("/auth/preferences", { method: "PATCH", body: { locale: value } });
        auth.updateUser({ locale: value });
      }
      setLocale(value);
    } catch (error) {
      setLanguageError(error.message || "Could not save your language preference.");
    } finally {
      setSavingLanguage(false);
    }
  }

  return (
    <>
      <div className="settings-grid">
        <section className="panel settings-panel">
          <div className="settings-panel-heading"><h2>{t("Profile")}</h2></div>
          <dl className="settings-profile-grid">
            <div><dt>{t("Name")}</dt><dd>{user.name || "Preview user"}</dd></div>
            <div><dt>{t("Email")}</dt><dd>{user.email || "—"}</dd></div>
            <div><dt>{t("Role")}</dt><dd>{t(roleNames[user.role] || "—")}</dd></div>
            <div><dt>{t("Facility")}</dt><dd>{facilityName || (user.farmer ? t("Farmer") : "—")}</dd></div>
          </dl>
        </section>

        <section className="panel settings-panel">
          <div className="settings-panel-heading"><h2>{t("Appearance and language")}</h2></div>
          <div className="settings-control">
            <h3>{t("Theme")}</h3>
            <div className="settings-segmented" role="group" aria-label={t("Theme")}>
              {[
                ["system", Monitor, "System"],
                ["light", Sun, "Light"],
                ["dark", Moon, "Dark"],
              ].map(([value, Icon, label]) => (
                <button type="button" className={themePreference === value ? "selected" : ""} aria-pressed={themePreference === value} key={value} onClick={() => setThemePreference(value)}>
                  <Icon size={17} />{t(label)}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-control">
            <h3>{t("Language")}</h3>
            <div className="settings-segmented" role="group" aria-label={t("Language")}>
              {[
                ["en", "English"],
                ["sw", "Kiswahili"],
              ].map(([value, label]) => (
                <button type="button" className={locale === value ? "selected" : ""} aria-pressed={locale === value} key={value} onClick={() => changeLanguage(value)} disabled={savingLanguage}>
                  {t(label)}
                </button>
              ))}
            </div>
            <p className="settings-help">{t("Kiswahili covers navigation, the dashboard and delivery entry. Other screens stay in English.")}</p>
            {languageError && <p className="settings-error" role="alert">{languageError}</p>}
          </div>
        </section>
      </div>
    </>
  );
}

function SecurityTab({ auth, locale }) {
  const t = (value) => translate(value, locale);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  async function changePassword(event) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    if (passwords.currentPassword === passwords.newPassword) {
      setPasswordError("Choose a new password that is different from the current one.");
      return;
    }
    setSavingPassword(true);
    try {
      const result = await apiRequest("/auth/change-password", {
        method: "POST",
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      });
      if (!result?.accessToken || !result.user) throw new Error("The server did not return the updated session.");
      setAccessToken(result.accessToken);
      auth.updateUser(result.user);
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordMessage("Password updated successfully.");
    } catch (error) {
      setPasswordError(error.message || "Could not update your password.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="settings-grid settings-security-grid">
      <section className="panel settings-panel">
        <div className="settings-panel-heading"><h2>{t("Change password")}</h2></div>
        <form className="settings-form" onSubmit={changePassword}>
          <label className="form-field">{t("Current password")}
            <input required type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} />
          </label>
          <label className="form-field">{t("New password")}
            <input required type="password" autoComplete="new-password" minLength={10} value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} />
          </label>
          <label className="form-field">{t("Confirm new password")}
            <input required type="password" autoComplete="new-password" minLength={10} value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} />
          </label>
          <p className="settings-help">Use at least 10 characters, including an uppercase letter, a lowercase letter, and a number.</p>
          {passwordError && <p className="settings-error" role="alert">{passwordError}</p>}
          {passwordMessage && <p className="settings-success" role="status">{passwordMessage}</p>}
          <button type="submit" className="primary-button" disabled={savingPassword}>{t("Update password")}</button>
        </form>
      </section>
      <SessionList auth={auth} locale={locale} />
    </div>
  );
}

function SessionList({ auth, locale }) {
  const t = (value) => translate(value, locale);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(auth.isAuthenticated);
  const [error, setError] = useState("");
  const [revoking, setRevoking] = useState("");

  useEffect(() => {
    if (!auth.isAuthenticated) return undefined;
    let active = true;
    apiRequest("/auth/sessions")
      .then((rows) => { if (active) setSessions(Array.isArray(rows) ? rows : []); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.isAuthenticated]);

  async function revoke(id) {
    setError("");
    setRevoking(id);
    try {
      await apiRequest(`/auth/sessions/${id}`, { method: "DELETE" });
      setSessions((current) => current.filter((session) => session._id !== id));
    } catch (requestError) {
      setError(requestError.message || "Could not revoke this session.");
    } finally {
      setRevoking("");
    }
  }

  return (
    <section className="panel settings-panel">
      <div className="settings-panel-heading"><h2>{t("Sessions")}</h2></div>
      <div className="settings-sessions">
        {!auth.isAuthenticated && <p className="settings-help">Sign in to view active sessions.</p>}
        {loading && <p className="settings-help">Loading active sessions…</p>}
        {!loading && auth.isAuthenticated && !sessions.length && !error && <p className="settings-help">No active sessions found.</p>}
        {sessions.map((session) => (
          <article className="settings-session" key={session._id}>
            <div>
              <strong>{session.current ? t("Current session") : session.userAgent || "Signed-in device"}</strong>
              <span>{session.current ? session.userAgent || "This device" : session.ip || "IP unavailable"} · {formatDate(session.lastUsedAt, locale)}</span>
            </div>
            {!session.current && <button type="button" className="outline-button" disabled={revoking === session._id} onClick={() => revoke(session._id)}>{t("Revoke")}</button>}
          </article>
        ))}
        {error && <p className="settings-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}

function SystemRulesTab({ locale }) {
  const t = (value) => translate(value, locale);
  const [rules, setRules] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/settings")
      .then((data) => { if (active) setRules(data); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function updateRule(group, key, value) {
    setRules((current) => ({
      ...current,
      [group]: { ...current[group], [key]: value === "" ? "" : Number(value) },
    }));
  }

  async function saveRules(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const payload = Object.fromEntries(ruleGroups.map(({ key, fields }) => [
        key,
        Object.fromEntries(fields.map(([field]) => [field, Number(rules[key][field])])),
      ]));
      const updated = await apiRequest("/settings", { method: "PUT", body: payload });
      setRules(updated);
      setMessage(t("System rules saved"));
    } catch (requestError) {
      setError(requestError.message || "Could not save system rules.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="settings-help" role="status">Loading system rules…</p>;
  if (!rules) return <p className="settings-error" role="alert">{error || "System rules are unavailable."}</p>;

  return (
    <form className="system-rules-form" onSubmit={saveRules}>
      <div className="settings-grid system-rules-grid">
        {ruleGroups.map(({ key, title, fields }) => (
          <section className="panel settings-panel system-rules-panel" key={key}>
            <div className="settings-panel-heading"><h2>{t(title)}</h2></div>
            <div className="system-rule-fields">
              {fields.map(([field, label, min, max, step]) => (
                <label className="form-field" key={field}>{t(label)}
                  <input type="number" min={min} max={max} step={step} required value={rules[key][field]} onChange={(event) => updateRule(key, field, event.target.value)} />
                </label>
              ))}
            </div>
          </section>
        ))}
      </div>
      {error && <p className="settings-error" role="alert">{error}</p>}
      {message && <p className="settings-success" role="status">{message}</p>}
      <button type="submit" className="primary-button" disabled={saving}>{t("Save rules")}</button>
    </form>
  );
}

export default function SettingsPage() {
  const auth = useAuth();
  const { themePreference, setThemePreference, locale, setLocale } = useOutletContext();
  const [activeTab, setActiveTab] = useState("account");
  const t = (value) => translate(value, locale);
  const tabs = [
    ["account", t("Account")],
    ["security", t("Security")],
    ...(auth.user?.role === "admin" ? [["rules", t("System rules")]] : []),
  ];

  return (
    <section className="settings-page">
      <header className="settings-page-heading">
        <h1>{t("Settings")}</h1>
        <p>{t("Signed in as")} {auth.user?.email || "preview workspace"}</p>
      </header>
      <div className="settings-tabs" role="tablist" aria-label={t("Settings")}>
        {tabs.map(([id, label]) => (
          <button type="button" role="tab" id={`settings-tab-${id}`} aria-controls="settings-tabpanel" aria-selected={activeTab === id} className={activeTab === id ? "active" : ""} key={id} onClick={() => setActiveTab(id)}>{label}</button>
        ))}
      </div>
      <div className="settings-tab-content" id="settings-tabpanel" role="tabpanel" aria-labelledby={`settings-tab-${activeTab}`} tabIndex={0}>
        {activeTab === "account" && <AccountTab auth={auth} locale={locale} setLocale={setLocale} themePreference={themePreference} setThemePreference={setThemePreference} />}
        {activeTab === "security" && <SecurityTab auth={auth} locale={locale} />}
        {activeTab === "rules" && auth.user?.role === "admin" && <SystemRulesTab locale={locale} />}
      </div>
    </section>
  );
}
