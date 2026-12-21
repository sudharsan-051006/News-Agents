import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ProtectedRoute from "./components/ProtectedRoute";
import GuestRoute from "./components/GuestRoute";
import UpdatePassword from "./pages/UpdatePassword";
import Dashboard from "./pages/Dashboard";
import TrendingAgentsPage from "./pages/TrendingAgentsPage";
import InvestigativeArticlePage from "./pages/InvestigativeArticlePage";
import LegalPage from "./pages/LegalPage";
import InterestsPage from "./pages/InterestsPage";
import NewspaperPage from "./pages/NewspaperPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route
          path="/login"
          element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          }
        />
        <Route path="/signup" element={<Signup />} />
        <Route path="/updatepassword" element={<UpdatePassword />} />
        <Route path="/how-trending-works" element={<TrendingAgentsPage />} />
        <Route path="/trending-agents" element={<Navigate to="/how-trending-works" replace />} />
        <Route path="/article/:id" element={<InvestigativeArticlePage />} />
        <Route path="/legal" element={<LegalPage />} />
        <Route path="/terms" element={<Navigate to="/legal" replace />} />

        <Route path="/dashboard" element={<Dashboard />} />
        <Route
          path="/interests"
          element={
            <ProtectedRoute>
              <InterestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/newspaper"
          element={
            <ProtectedRoute>
              <NewspaperPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/newspaper/:id"
          element={
            <ProtectedRoute>
              <NewspaperPage />
            </ProtectedRoute>
          }
        />

        <Route path="/broadcast" element={<Navigate to="/dashboard?view=broadcast" replace />} />
        <Route path="/live" element={<Navigate to="/dashboard?view=broadcast" replace />} />

        <Route path="/preferences" element={<Navigate to="/dashboard" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
