import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Preferences from "./pages/Preferences";
import ProtectedRoute from "./components/ProtectedRoute";
import GuestRoute from "./components/GuestRoute";
import UpdatePassword from "./pages/UpdatePassword";
import Dashboard from "./pages/Dashboard";
import TrendingAgentsPage from "./pages/TrendingAgentsPage";
import BroadcastPage from "./pages/BroadcastPage";
import InvestigativeArticlePage from "./pages/InvestigativeArticlePage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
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

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/broadcast"
          element={
            <ProtectedRoute>
              <BroadcastPage />
            </ProtectedRoute>
          }
        />
        <Route path="/live" element={<Navigate to="/broadcast" replace />} />

        <Route
          path="/preferences"
          element={
            <ProtectedRoute>
              <Preferences />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
