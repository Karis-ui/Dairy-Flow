import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CollectionProvider } from "./context/CollectionContext.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ShopPage from "./pages/ShopPage.jsx";
import OperationsLayout from "./layouts/OperationsLayout.jsx";
import WorkspacePage from "./pages/workspace/WorkspacePage.jsx";
import "./styles.css";
import "./public.css";
import "./workspace.css";

export default function App() {
  return (
    <BrowserRouter>
      <CollectionProvider>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/workspace/:role" element={<OperationsLayout />}>
            <Route index element={<Navigate to="trace" replace />} />
            <Route path=":section" element={<WorkspacePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </CollectionProvider>
    </BrowserRouter>
  );
}
