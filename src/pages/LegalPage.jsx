import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Footer from "../components/Footer";

const cardStyle = {
  padding: "20px 22px",
  borderRadius: "12px",
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.08)",
};

const highlightCardStyle = {
  padding: "20px 22px",
  borderRadius: "12px",
  background: "rgba(225,29,46,0.06)",
  border: "1px solid rgba(225,29,46,0.28)",
};

const headingStyle = {
  fontSize: "17px",
  fontWeight: 600,
  color: "#ffffff",
  margin: "0 0 10px",
};

const listStyle = {
  margin: "8px 0 8px 18px",
  padding: 0,
  display: "grid",
  gap: "6px",
};

export default function LegalPage() {
  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#f3f4f6" }}>
      <header
        style={{
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          padding: "14px 20px",
          background: "rgba(10,10,10,0.92)",
          position: "sticky",
          top: 0,
          zIndex: 20,
          backdropFilter: "blur(10px)",
        }}
      >
        <div
          style={{
            maxWidth: "880px",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Link
            to="/dashboard"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              color: "#f3f4f6",
              textDecoration: "none",
              fontSize: "14px",
              fontWeight: 600,
            }}
          >
            <ArrowLeft size={16} /> Back to Elinity
          </Link>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              color: "#e11d2e",
              fontWeight: 600,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            <ShieldCheck size={14} /> Legal &amp; Terms
          </span>
        </div>
      </header>

      <main style={{ maxWidth: "880px", margin: "0 auto", padding: "36px 20px 64px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "8px", color: "#ffffff" }}>
          Elinity &ndash; Terms of Service &amp; AI Content Disclaimer
        </h1>
        <p style={{ fontSize: "13px", color: "#9ca3af", marginBottom: "16px" }}>
          <strong>Last updated: December 7, 2026</strong>
        </p>
        <p style={{ fontSize: "14px", lineHeight: 1.7, color: "#d1d5db", marginBottom: "28px" }}>
          Welcome to Elinity. By accessing or using Elinity, you agree to these Terms of Service.
          Please read them carefully before using the platform. If you do not agree with these terms,
          please discontinue using Elinity.
        </p>

        <section style={{ display: "grid", gap: "18px", lineHeight: 1.7, fontSize: "14px", color: "#d1d5db" }}>
          <div style={cardStyle}>
            <h2 style={headingStyle}>1. News Aggregation Platform</h2>
            <p>
              Elinity is a news aggregation and discovery platform that brings publicly available news
              feeds, topics, articles, and broadcasts together in one place.
            </p>
            <p>
              Elinity helps users discover and access information from multiple third-party publishers
              and sources. We may organize, categorize, summarize, and present information to improve
              content discovery.
            </p>
            <p style={{ marginBottom: 0 }}>
              Elinity does not claim ownership of original third-party news articles, headlines, images,
              videos, or other publisher content. Such materials remain the intellectual property of
              their respective owners.
            </p>
          </div>

          <div style={highlightCardStyle}>
            <h2 style={headingStyle}>2. AI-Generated Broadcasts, Summaries &amp; Articles</h2>
            <p>
              Elinity uses artificial intelligence and automated processing pipelines to generate news
              broadcasts, 60-second spotlight videos, summaries, visual content, and investigative-style
              articles.
            </p>
            <p>AI-generated content is provided for informational and educational purposes. Such content:</p>
            <ul style={listStyle}>
              <li>May contain factual errors, inaccuracies, fabricated details, or incomplete information.</li>
              <li>May misinterpret the context, meaning, or significance of original reporting.</li>
              <li>May omit important perspectives, qualifications, or developments.</li>
              <li>May contain errors in names, dates, figures, quotations, or translations.</li>
              <li>May present information in a simplified or synthesized format.</li>
            </ul>
            <p>
              AI-generated investigative articles are not necessarily the result of independent human
              investigation or original journalistic reporting.
            </p>
            <p>
              AI-generated images, videos, and narration may be illustrative or synthetic and should not
              automatically be interpreted as authentic recordings or representations of actual events.
            </p>
            <p>
              Users should verify important information, quotations, statistics, and claims against the
              original linked sources before relying on them or sharing them.
            </p>
            <p style={{ marginBottom: 0 }}>
              Elinity does not guarantee that AI-generated content is accurate, unbiased, complete, or
              up to date.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>3. Third-Party Links &amp; Attribution</h2>
            <p>
              Elinity may display links to external websites, publishers, RSS feeds, media platforms, and
              other third-party services.
            </p>
            <p>We aim to provide appropriate attribution and links to original publishers wherever possible.</p>
            <p>However:</p>
            <ul style={listStyle}>
              <li>Elinity does not own or control external websites.</li>
              <li>We do not endorse or guarantee the accuracy of third-party content.</li>
              <li>External websites may change, remove, or restrict their content without notice.</li>
              <li>External websites operate under their own terms, privacy policies, and practices.</li>
            </ul>
            <p style={{ marginBottom: 0 }}>
              Users access third-party websites at their own discretion and are responsible for reviewing
              the applicable terms and policies.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>4. User-Submitted Sources &amp; Interactions</h2>
            <p>
              Registered users may be permitted to add custom RSS feeds, follow topics, save stories,
              post comments, and interact with other platform features.
            </p>
            <p>By submitting content or sources, you confirm that:</p>
            <ul style={listStyle}>
              <li>You have the necessary rights or authorization to submit the material.</li>
              <li>Your submissions do not knowingly violate applicable laws or third-party rights.</li>
              <li>Your comments and interactions do not contain unlawful, abusive, defamatory, threatening, or malicious material.</li>
              <li>You will not use the platform to distribute malware, spam, or harmful links.</li>
            </ul>
            <p>You remain responsible for the content and sources you submit.</p>
            <p style={{ marginBottom: 0 }}>
              Elinity reserves the right to review, restrict, or remove user-submitted content that
              violates these Terms or applicable laws.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>5. User Accounts &amp; Security</h2>
            <p>Certain Elinity features may require users to create an account.</p>
            <p>Users are responsible for:</p>
            <ul style={listStyle}>
              <li>Providing accurate registration information.</li>
              <li>Maintaining the confidentiality of their account credentials.</li>
              <li>Protecting access to their registered email account.</li>
              <li>All activities performed through their accounts, subject to applicable law and circumstances beyond their reasonable control.</li>
            </ul>
            <p>Users must notify Elinity if they become aware of unauthorized access to their accounts.</p>
            <p style={{ marginBottom: 0 }}>
              Elinity may suspend or restrict accounts involved in misuse, abuse, security violations,
              or breaches of these Terms.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>6. Intellectual Property &amp; Copyright</h2>
            <p>Elinity respects intellectual property rights.</p>
            <p>
              The platform may contain third-party headlines, article references, images, videos,
              excerpts, logos, and other materials belonging to their respective publishers and copyright
              owners.
            </p>
            <p>Unless otherwise stated:</p>
            <ul style={listStyle}>
              <li>Third-party content remains the property of its respective owners.</li>
              <li>Elinity does not claim ownership of third-party articles or media.</li>
              <li>Platform branding, original interface elements, software, and Elinity-created materials belong to their respective rights holders.</li>
              <li>Users must not reproduce, redistribute, commercially exploit, or republish copyrighted material without appropriate authorization.</li>
            </ul>
            <p>
              If you believe that content displayed on Elinity infringes your copyright or other
              intellectual property rights, please contact us with relevant details and supporting
              information.
            </p>
            <p style={{ marginBottom: 0 }}>
              We will review legitimate complaints and take appropriate action where necessary, including
              restricting or removing the reported material when warranted.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>7. Acceptable Use Policy</h2>
            <p>Users agree not to:</p>
            <ul style={listStyle}>
              <li>Use Elinity for unlawful, fraudulent, or deceptive activities.</li>
              <li>Attempt unauthorized access to platform systems, databases, or other users&apos; accounts.</li>
              <li>Interfere with the availability, performance, or security of the platform.</li>
              <li>Upload malicious code, malware, or harmful links.</li>
              <li>Exploit platform features through abusive automated requests or excessive scraping.</li>
              <li>Misrepresent AI-generated content as verified original reporting.</li>
              <li>Submit content that infringes intellectual property or other legal rights.</li>
              <li>Harass, threaten, impersonate, or abuse other users.</li>
            </ul>
            <p style={{ marginBottom: 0 }}>
              Elinity may restrict access or take other appropriate action against users who violate
              these requirements.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>8. Third-Party Services &amp; RSS Feed Availability</h2>
            <p>
              Elinity relies on external RSS feeds, APIs, publishers, cloud infrastructure,
              authentication providers, AI services, and other third-party technologies.
            </p>
            <p>The availability and functionality of these services are outside our complete control.</p>
            <p>Consequently:</p>
            <ul style={listStyle}>
              <li>RSS feeds may become unavailable or change their structure.</li>
              <li>Publishers may modify or remove their content.</li>
              <li>External services may experience outages or impose usage restrictions.</li>
              <li>AI providers may change their models, pricing, availability, or policies.</li>
              <li>Some features may temporarily become unavailable due to third-party failures.</li>
            </ul>
            <p style={{ marginBottom: 0 }}>
              Elinity does not guarantee uninterrupted access to third-party content or services.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>9. Content Moderation &amp; Removal</h2>
            <p>
              Elinity aims to maintain a safe and useful environment for content discovery and user
              interaction.
            </p>
            <p>We reserve the right, subject to applicable law, to:</p>
            <ul style={listStyle}>
              <li>Remove comments or submissions that violate these Terms.</li>
              <li>Restrict or disable access to abusive or malicious RSS sources.</li>
              <li>Suspend accounts involved in repeated violations.</li>
              <li>Remove or restrict content following valid copyright complaints or legal requests.</li>
              <li>Take reasonable measures to protect the platform and its users.</li>
            </ul>
            <p style={{ marginBottom: 0 }}>
              We may take these actions when reasonably necessary, with or without prior notice where
              permitted by applicable law.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>10. No Professional Advice</h2>
            <p>
              All content available on Elinity is provided for general informational and educational
              purposes only.
            </p>
            <p>Nothing on the platform constitutes or should be interpreted as:</p>
            <ul style={listStyle}>
              <li>Financial or investment advice.</li>
              <li>Legal advice.</li>
              <li>Medical or healthcare advice.</li>
              <li>Professional consultation.</li>
              <li>A recommendation to buy, sell, or hold any financial instrument.</li>
            </ul>
            <p>
              Users should consult appropriately qualified professionals before making decisions that
              require specialized expertise.
            </p>
            <p style={{ marginBottom: 0 }}>
              Decisions made based on aggregated news, AI-generated summaries, broadcasts, or articles
              are the sole responsibility of the user, subject to applicable law.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>11. Limitation of Liability</h2>
            <p>
              Elinity is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis, to the
              extent permitted by applicable law.
            </p>
            <p>
              We make reasonable efforts to maintain the platform and improve content quality. However,
              we do not warrant that:
            </p>
            <ul style={listStyle}>
              <li>All information displayed is accurate or complete.</li>
              <li>AI-generated content is free from errors.</li>
              <li>External links and RSS feeds will remain available.</li>
              <li>The platform will operate without interruptions or technical issues.</li>
              <li>All content will be suitable for every user&apos;s needs.</li>
            </ul>
            <p>
              To the maximum extent permitted by applicable law, Elinity and its operators shall not be
              liable for indirect, incidental, or consequential losses arising from the use of the
              platform, reliance on AI-generated content, or unavailability of third-party services.
            </p>
            <p style={{ marginBottom: 0 }}>
              Nothing in these Terms excludes or limits liability that cannot legally be excluded or
              limited under applicable law.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>12. Service Availability &amp; Modifications</h2>
            <p>
              Elinity may introduce, modify, suspend, or discontinue platform features at any time.
            </p>
            <p>This may include changes to:</p>
            <ul style={listStyle}>
              <li>News feeds and content categories.</li>
              <li>AI-generated broadcasts and summaries.</li>
              <li>User account features.</li>
              <li>RSS feed functionality.</li>
              <li>Platform design and technical infrastructure.</li>
            </ul>
            <p style={{ marginBottom: 0 }}>
              We will make reasonable efforts to maintain service availability but do not guarantee
              uninterrupted or permanent access.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>13. Privacy &amp; Personal Information</h2>
            <p>Your use of Elinity is also subject to our Privacy Policy.</p>
            <p>
              The Privacy Policy explains how we collect, use, store, process, and protect personal
              information, including account information, user preferences, saved content, and platform
              interactions.
            </p>
            <p style={{ marginBottom: 0 }}>
              By using Elinity, you acknowledge that you should review the Privacy Policy to understand
              our data practices.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>14. Changes to These Terms</h2>
            <p>
              Elinity may update or revise these Terms of Service periodically to reflect changes in
              platform functionality, legal requirements, or operational practices.
            </p>
            <p>
              Any updated version will be published on this page with a revised &ldquo;Last
              updated&rdquo; date.
            </p>
            <p>
              Where required by applicable law, we will provide appropriate notice or obtain consent for
              material changes.
            </p>
            <p style={{ marginBottom: 0 }}>
              Your continued use of Elinity after updated terms become effective constitutes acceptance
              of the revised terms, where permitted by applicable law.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>15. Governing Law &amp; Jurisdiction</h2>
            <p>
              These Terms shall be governed by and interpreted in accordance with the laws of India.
            </p>
            <p style={{ marginBottom: 0 }}>
              Any disputes arising from the use of Elinity shall be subject to the jurisdiction of the
              competent courts in India, subject to applicable consumer protection laws and other
              mandatory legal requirements.
            </p>
          </div>

          <div style={cardStyle}>
            <h2 style={headingStyle}>16. Contact &amp; Legal Requests</h2>
            <p>
              For questions, concerns, copyright complaints, requests concerning AI-generated content,
              or legal inquiries, you may contact:
            </p>
            <p>
              <strong>Platform:</strong> Elinity
              <br />
              <strong>Website:</strong>{" "}
              <a href="https://elinity.in" style={{ color: "#e11d2e" }}>
                https://elinity.in
              </a>
              <br />
              <strong>Email:</strong>{" "}
              <a href="mailto:sudharsan05106@gmail.com" style={{ color: "#e11d2e" }}>
                sudharsan05106@gmail.com
              </a>
            </p>
            <p>
              For copyright complaints, please include the relevant content URL, identification of the
              copyrighted work, your contact information, and sufficient information to help us review
              the complaint.
            </p>
            <p style={{ marginBottom: 0 }}>
              We will review legitimate requests and respond as appropriate.
            </p>
          </div>

          <p
            style={{
              marginTop: "8px",
              paddingTop: "18px",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              fontWeight: 600,
              color: "#ffffff",
            }}
          >
            By using Elinity, you acknowledge that you have read and understood these Terms of Service
            and agree to use the platform responsibly.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
