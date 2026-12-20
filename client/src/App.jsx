import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { CollectionProvider } from "./context/CollectionContext.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegistrationPage from "./pages/RegistrationPage.jsx";
import AcceptInvitationPage from "./pages/AcceptInvitationPage.jsx";
import ShopPage from "./pages/ShopPage.jsx";
import OperationsLayout from "./layouts/OperationsLayout.jsx";
import WorkspacePage from "./pages/workspace/WorkspacePage.jsx";
import { workspaceRoleForUser } from "./data/navigation.js";
import "./styles.css";
import "./public.css";
import "./workspace.css";

function WorkspaceGate({ children }) {
  const auth = useAuth();
  const location = useLocation();
  const { role } = useParams();

  if (auth.status === "loading") return <div className="auth-loading" role="status">Restoring your session…</div>;
  if (auth.status === "guest") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (auth.isAuthenticated) {
    const userRole = workspaceRoleForUser(auth.user.role);
    if (role !== userRole) return <Navigate to={`/workspace/${userRole}/trace`} replace />;
  }
  return children;
}

function PublicRouteTransition({ children }) {
  const location = useLocation();
  return <div className="public-route-transition" key={location.pathname}>{children}</div>;
}

function WorkspaceHomeRedirect() {
  const { role } = useParams();
  return <Navigate to={role === "facilityManager" ? "users" : "trace"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CollectionProvider>
          <Routes>
            <Route path="/" element={<PublicRouteTransition><HomePage /></PublicRouteTransition>} />
            <Route path="/login" element={<PublicRouteTransition><LoginPage /></PublicRouteTransition>} />
            <Route path="/register" element={<PublicRouteTransition><RegistrationPage /></PublicRouteTransition>} />
            <Route path="/accept-invitation" element={<PublicRouteTransition><AcceptInvitationPage /></PublicRouteTransition>} />
            <Route path="/shop" element={<PublicRouteTransition><ShopPage /></PublicRouteTransition>} />
            <Route path="/workspace/:role" element={<WorkspaceGate><OperationsLayout /></WorkspaceGate>}>
              <Route index element={<WorkspaceHomeRedirect />} />
              <Route path=":section" element={<WorkspacePage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </CollectionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
