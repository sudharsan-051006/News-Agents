import React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Tv,
  BookOpen,
  Globe2,
  FolderCog,
  ArrowLeft,
  Radio,
} from "lucide-react";
import BroadcastCenter from "../components/BroadcastCenter";
import Footer from "../components/Footer";
import "../styles/DashboardNav.css";

export default function BroadcastPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialVideoId = searchParams.get("video");

  return (
    <div className="news-dashboard" style={{ minHeight: "100vh", background: "#0a0a0a" }}>
      {/* Top Header */}
      <header className="app-header">
        <div className="app-header-inner">
          <button
            type="button"
            className="nav-brand"
            onClick={() => navigate("/dashboard")}
            aria-label="Elinity home"
          >
            <span className="brand-name">
              <span className="special-e" aria-label="E">
                <span></span>
                <span></span>
                <span></span>
              </span>
              linity
            </span>
          </button>

          <nav className="nav-links" aria-label="Main navigation">
            <Link to="/dashboard" className="nav-link">
              <LayoutDashboard size={16} strokeWidth={1.8} />
              <span>Dashboard</span>
            </Link>

            <button type="button" className="nav-link active">
              <Tv size={16} strokeWidth={1.8} />
              <span>Broadcast</span>
              <span className="nav-live-dot" />
            </button>
          </nav>

          <div className="nav-spacer" />

          <Link
            to="/dashboard"
            className="nav-icon-button"
            title="Return to Articles Feed"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, textDecoration: "none", color: "#ccc" }}
          >
            <ArrowLeft size={16} /> <span>Back to Feed</span>
          </Link>
        </div>
      </header>

      {/* Main Broadcast Theater Content */}
      <main style={{ padding: "0 0 40px", width: "100%" }}>
        <BroadcastCenter initialVideoId={initialVideoId} />
      </main>

      <Footer />
    </div>
  );
}