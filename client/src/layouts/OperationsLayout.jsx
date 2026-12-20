import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell, ChevronDown, ChevronRight, CircleHelp, LogOut, Menu, Moon,
  Plus, Search, Settings2, Sun, X
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import { getRole, roles } from "../data/navigation.js";
import { translate } from "../data/localization.js";
import { useAuth } from "../context/AuthContext.jsx";

function Sidebar({ roleKey, role, user, locale, isPreview, open, onClose }) {
  const navigate = useNavigate();
  const displayName = user?.name || role.user;
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <>
      {open && <button className="mobile-scrim" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <Brand name="DairyTrace" />
          <button className="sidebar-close" onClick={onClose} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {role.navigation.map((group) => (
            <div className="nav-group" key={group.section}>
              <div className="nav-label">{translate(group.section, locale)}</div>
              {group.items.map(({ label, path, icon: Icon, badge, alert }) => (
                <NavLink key={path} to={`/workspace/${roleKey}/${path}`} onClick={onClose} className={({ isActive }) => `nav-item ${isActive ? "nav-active" : ""}`}>
                  <Icon size={18} strokeWidth={1.8} /><span>{translate(label, locale)}</span>
                  {badge && <span className={`nav-badge ${alert ? "badge-alert" : ""}`}>{badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link className="support-card" to="/"><span className="support-icon"><CircleHelp size={17} /></span><span><strong>{translate("Need a hand?", locale)}</strong><small>{translate("Our team is here for you.", locale)}</small></span><ChevronRight size={15} /></Link>
          <NavLink className="nav-item settings-link" to={`/workspace/${roleKey}/profile`}><Settings2 size={18} /><span>{translate("Settings & profile", locale)}</span></NavLink>
          <div className="profile-row">
            <div className="profile-avatar">{initials}</div>
            <div className="profile-copy"><strong>{displayName}</strong><span>{role.title}</span></div>
            {isPreview ? <>
              <ChevronDown size={16} className="muted-icon" />
              <select className="profile-switch-select" aria-label="Switch workspace" value={roleKey} onChange={(event) => navigate(`/workspace/${event.target.value}/trace`)}>
                {Object.entries(roles).filter(([key]) => !["finance", "inspector", "facilityManager"].includes(key)).map(([key, item]) => <option value={key} key={key}>{item.name}</option>)}
              </select>
            </> : null}
          </div>
        </div>
      </aside>
    </>
  );
}

export default function OperationsLayout() {
  const { role: roleKey = "admin" } = useParams();
  const role = getRole(roleKey);
  const auth = useAuth();
  const location = useLocation();
  const [mobileNav, setMobileNav] = useState(false);
  const [themePreference, setThemePreference] = useState(() => {
    const saved = window.localStorage.getItem("dairyflow.theme");
    return ["system", "light", "dark"].includes(saved) ? saved : "dark";
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true);
  const [locale, setLocaleState] = useState(() => auth.user?.locale || window.localStorage.getItem("dairyflow.locale") || "en");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();
  const darkTheme = themePreference === "dark" || (themePreference === "system" && systemDark);
  const updateThemePreference = useCallback((value) => {
    window.localStorage.setItem("dairyflow.theme", value);
    setThemePreference(value);
  }, []);
  const updateLocale = useCallback((value) => {
    window.localStorage.setItem("dairyflow.locale", value);
    setLocaleState(value);
  }, []);
  const date = new Intl.DateTimeFormat("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date());
  const searchResults = useMemo(() => role.navigation.flatMap((group) => group.items)
    .filter((item) => translate(item.label, locale).toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 5), [role.navigation, search, locale]);

  useEffect(() => {
    function handleShortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (auth.user?.locale && auth.user.locale !== locale) updateLocale(auth.user.locale);
  }, [auth.user?.locale, locale, updateLocale]);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;
    const handleChange = (event) => setSystemDark(event.matches);
    media.addEventListener?.("change", handleChange);
    return () => media.removeEventListener?.("change", handleChange);
  }, []);

  function submitSearch(event) {
    event.preventDefault();
    const traceCode = search.trim();
    if (/^(LOT|PL)-[\w-]+$/i.test(traceCode)) {
      navigate(`/workspace/${roleKey}/trace?code=${encodeURIComponent(traceCode)}`);
      setSearchOpen(false);
      return;
    }
    if (searchResults.length) {
      navigate(`/workspace/${roleKey}/${searchResults[0].path}`);
      setSearchOpen(false);
    }
  }

  const collectionPath = roleKey === "collection" ? "intake" : roleKey === "farmer" ? "deliveries" : roleKey === "chilling" ? "inbound" : roleKey === "processor" ? "receiving" : roleKey === "retailer" ? "catalog" : "collections";

  return (
    <div className={`app-shell ${darkTheme ? "theme-dark" : "theme-light"}`}>
      <Sidebar roleKey={roleKey} role={role} user={auth.user} locale={locale} isPreview={auth.isPreview} open={mobileNav} onClose={() => setMobileNav(false)} />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={21} /></button>
            <form className="global-search" role="search" onSubmit={submitSearch}>
              <Search size={17} />
              <input ref={searchRef} aria-label="Search pages and actions" value={search} onFocus={() => setSearchOpen(true)} onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)} onChange={(event) => setSearch(event.target.value)} placeholder="Search pages, lots, actions" />
              <kbd>⌘ K</kbd>
              {searchOpen && search && searchResults.length > 0 && (
                <div className="global-search-results">
                  {searchResults.map((item) => {
                    const Icon = item.icon;
                    return <Link key={item.path} to={`/workspace/${roleKey}/${item.path}`} onClick={() => setSearchOpen(false)}><Icon size={16} /><span>{translate(item.label, locale)}</span><ChevronRight size={14} /></Link>;
                  })}
                </div>
              )}
            </form>
          </div>
          <div className="topbar-right">
            <span className="today-date">{date}</span>
            {["admin", "collection"].includes(roleKey) && <button className="primary-button record-milk-button" onClick={() => navigate(`/workspace/${roleKey}/${collectionPath}`)}><Plus size={16} />{translate("Record milk", locale)}</button>}
            <button className="topbar-icon notification-button" aria-label="Notifications"><Bell size={18} /><span className="notification-count">9+</span></button>
            <Link to={`/workspace/${roleKey}/profile`} className="topbar-user" aria-label={`${auth.user?.name || role.user} profile`}><span>{(auth.user?.name || role.user).split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span></Link>
            {!auth.isPreview && <button className="topbar-icon signout-button" onClick={() => auth.signOut().then(() => navigate("/login", { replace: true })).catch(() => navigate("/login", { replace: true }))} aria-label="Sign out"><LogOut size={17} /></button>}
            <button className="topbar-icon theme-toggle" onClick={() => updateThemePreference(darkTheme ? "light" : "dark")} aria-label={darkTheme ? "Switch to light theme" : "Switch to dark theme"}>{darkTheme ? <Sun size={18} /> : <Moon size={18} />}</button>
          </div>
        </header>
        <div className="page-content">
          <div className="route-transition" key={location.pathname}>
            <Outlet context={{ themePreference, setThemePreference: updateThemePreference, locale, setLocale: updateLocale }} />
          </div>
        </div>
      </main>
    </div>
  );
}
