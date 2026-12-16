import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell, ChevronDown, ChevronRight, CircleHelp, LogOut, Menu, Moon,
  Plus, Search, Settings2, Sun, X
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import { getRole, roles } from "../data/navigation.js";
import { useAuth } from "../context/AuthContext.jsx";

function Sidebar({ roleKey, role, user, isPreview, open, onClose }) {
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
              <div className="nav-label">{group.section}</div>
              {group.items.map(({ label, path, icon: Icon, badge, alert }) => (
                <NavLink key={path} to={`/workspace/${roleKey}/${path}`} onClick={onClose} className={({ isActive }) => `nav-item ${isActive ? "nav-active" : ""}`}>
                  <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
                  {badge && <span className={`nav-badge ${alert ? "badge-alert" : ""}`}>{badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link className="support-card" to="/"><span className="support-icon"><CircleHelp size={17} /></span><span><strong>Need a hand?</strong><small>Our team is here for you.</small></span><ChevronRight size={15} /></Link>
          <NavLink className="nav-item settings-link" to={`/workspace/${roleKey}/profile`}><Settings2 size={18} /><span>Settings & profile</span></NavLink>
          <div className="profile-row">
            <div className="profile-avatar">{initials}</div>
            <div className="profile-copy"><strong>{displayName}</strong><span>{role.title}</span></div>
            {isPreview ? <>
              <ChevronDown size={16} className="muted-icon" />
              <select className="profile-switch-select" aria-label="Switch workspace" value={roleKey} onChange={(event) => navigate(`/workspace/${event.target.value}/trace`)}>
                {Object.entries(roles).filter(([key]) => !["finance", "inspector"].includes(key)).map(([key, item]) => <option value={key} key={key}>{item.name}</option>)}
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
  const [mobileNav, setMobileNav] = useState(false);
  const [lightTheme, setLightTheme] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();
  const date = new Intl.DateTimeFormat("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date());
  const searchResults = useMemo(() => role.navigation.flatMap((group) => group.items)
    .filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 5), [role.navigation, search]);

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
    <div className={`app-shell ${lightTheme ? "theme-light" : "theme-dark"}`}>
      <Sidebar roleKey={roleKey} role={role} user={auth.user} isPreview={auth.isPreview} open={mobileNav} onClose={() => setMobileNav(false)} />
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
                    return <Link key={item.path} to={`/workspace/${roleKey}/${item.path}`} onClick={() => setSearchOpen(false)}><Icon size={16} /><span>{item.label}</span><ChevronRight size={14} /></Link>;
                  })}
                </div>
              )}
            </form>
          </div>
          <div className="topbar-right">
            <span className="today-date">{date}</span>
            {["admin", "collection"].includes(roleKey) && <button className="primary-button record-milk-button" onClick={() => navigate(`/workspace/${roleKey}/${collectionPath}`)}><Plus size={16} />Record milk</button>}
            <button className="topbar-icon notification-button" aria-label="Notifications"><Bell size={18} /><span className="notification-count">9+</span></button>
            <Link to={`/workspace/${roleKey}/profile`} className="topbar-user" aria-label={`${auth.user?.name || role.user} profile`}><span>{(auth.user?.name || role.user).split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span></Link>
            {!auth.isPreview && <button className="topbar-icon signout-button" onClick={() => auth.signOut().then(() => navigate("/login", { replace: true })).catch(() => navigate("/login", { replace: true }))} aria-label="Sign out"><LogOut size={17} /></button>}
            <button className="topbar-icon theme-toggle" onClick={() => setLightTheme((value) => !value)} aria-label={lightTheme ? "Switch to dark theme" : "Switch to light theme"}>{lightTheme ? <Sun size={18} /> : <Moon size={18} />}</button>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}
