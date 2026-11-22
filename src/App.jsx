import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Preferences from "./pages/Preferences";
import ProtectedRoute from "./components/ProtectedRoute";
import UpdatePassword from "./pages/UpdatePassword";
import Dashboard from "./pages/Dashboard";
import FictionDashboard from "./pages/fiction/FictionDashboard";
import EventExplorer from "./pages/fiction/EventExplorer";
import ClusterExplorer from "./pages/fiction/ClusterExplorer";
import ClusterDetail from "./pages/fiction/ClusterDetail";
import ScenarioSelector from "./pages/fiction/ScenarioSelector";
import StoryLibrary from "./pages/fiction/StoryLibrary";
import StoryReader from "./pages/fiction/StoryReader";
import EvaluationDashboard from "./pages/fiction/evaluation/EvaluationDashboard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/updatepassword" element={<UpdatePassword />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/preferences"
          element={
            <ProtectedRoute>
              <Preferences />
            </ProtectedRoute>
          }
        />

        {/* Elinity Fiction Engine & Evaluation Routes */}
        <Route path="/fiction" element={<FictionDashboard />} />
        <Route path="/fiction/events" element={<EventExplorer />} />
        <Route path="/fiction/clusters" element={<ClusterExplorer />} />
        <Route path="/fiction/clusters/:clusterId" element={<ClusterDetail />} />
        <Route path="/fiction/scenarios/:scenarioId" element={<ScenarioSelector />} />
        <Route path="/fiction/stories" element={<StoryLibrary />} />
        <Route path="/fiction/stories/:storyId" element={<StoryReader />} />
        <Route path="/fiction/evaluation" element={<EvaluationDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
