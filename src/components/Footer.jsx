import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  ChevronUp,
  Layers,
  ShieldCheck,
  Sparkles,
  Tv,
} from "lucide-react";
import "../styles/Footer.css";

const PLATFORM_LINKS = [
  { to: "/dashboard", label: "Dashboard feed", icon: Layers },
  { to: "/broadcast", label: "Broadcast", icon: Tv },
  { to: "/how-trending-works", label: "How trending works", icon: Sparkles },
  { to: "/legal", label: "Legal & Privacy", icon: ShieldCheck },
];

function FooterLinks({ title, links }) {
  return (
    <nav className="ef-col" aria-label={title}>
      <h4 className="ef-col-title">{title}</h4>
      <ul className="ef-links">
        {links.map(({ to, label, icon: Icon }) => (
          <li key={label}>
            <Link to={to} className="ef-link">
              <Icon size={15} strokeWidth={1.8} />
              <span>{label}</span>
              <ArrowUpRight size={13} className="ef-link-arrow" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Footer() {
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <footer className="ef" aria-label="Site footer">
      <div className="ef-inner">
        <div className="ef-grid">
          <div className="ef-brand">
            <Link to="/dashboard" className="ef-logo" aria-label="Elinity home">
              <span className="ef-logo-e" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              linity
            </Link>
            <p className="ef-desc">
              An autonomous multi-agent news radar. It tracks how fast stories are moving,
              corroborates them against primary sources and turns the result into verified,
              readable briefings across many newsrooms.
            </p>
          </div>

          <FooterLinks title="Platform" links={PLATFORM_LINKS} />
        </div>

        <div className="ef-bottom">
          <p className="ef-copy">
            © {new Date().getFullYear()} Elinity Intelligence Platform.
            <span className="ef-tagline"> Engineered for curious minds.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}