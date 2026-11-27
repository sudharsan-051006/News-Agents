import React from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  Cpu,
  Globe2,
  TrendingUp,
  Activity,
  ChevronUp,
  ShieldCheck,
  Terminal,
  Newspaper,
  BookOpen,
  Bookmark,
  Layers,
  ArrowUpRight,
} from "lucide-react";
import "../styles/Footer.css";

export default function Footer({ onCategorySelect }) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="elinity-footer" aria-label="Site footer">
      <div className="elinity-footer-inner">
        {/* Top summary brand block */}
        <div className="footer-top-grid">
          <div className="footer-brand-col">
            <Link to="/dashboard" className="footer-brand-logo" aria-label="Elinity Home">
              <span className="brand-name">
                <span className="special-e" aria-label="E">
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
                linity
              </span>
            </Link>
            <p className="footer-brand-desc">
              Autonomous multi-agent news radar tracking global trend velocity,
              corroborating primary sources, and synthesizing verified insights across 19+ newsrooms.
            </p>
          </div>

          {/* Navigation links */}
          <div className="footer-links-col">
            <h4 className="footer-col-title">Platform</h4>
            <ul className="footer-links-list">
              <li>
                <Link to="/dashboard">
                  <Layers size={14} /> Dashboard Feed
                </Link>
              </li>
              <li>
                <Link to="/how-trending-works">
                  <Sparkles size={14} /> How Trending Works
                </Link>
              </li>
              <li>
                <Link to="/dashboard">
                  <BookOpen size={14} /> RSS Journals
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div className="footer-divider" />

        {/* Bottom bar */}
        <div className="footer-bottom-bar">
          <div className="footer-copyright">
            <span>© {new Date().getFullYear()} Elinity Intelligence Platform.</span>
            <span className="footer-tagline">Engineered for curious minds.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
