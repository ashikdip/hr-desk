// ─────────────────────────────────────────────────────────────────────────────
// HRDesk.jsx — Main application component
// Self-service HR information desk for Bangladesh and Finland operations.
// Supports two roles (Employee / HR Staff) with separate UX flows.
// Employee: conversational AI chat backed by Anthropic claude-sonnet-4
// HR Staff: ticket queue + knowledge base
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useRef, useEffect } from "react";

// ── GLOBAL STYLES ─────────────────────────────────────────────────────────────
// Injected via <style> tag; scoped to this component tree.
// Uses Google Fonts: Syne (headings), Figtree (body), DM Mono (labels/code).
const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600&family=Figtree:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Figtree', ui-sans-serif, Arial, sans-serif; background: #fff; color: #212121; }
::placeholder { color: #93939f; }
input, textarea, button { font-family: inherit; outline: none; }
textarea { resize: vertical; }
button { cursor: pointer; }
input[type="password"] { letter-spacing: 0.1em; }
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-thumb { background: #d9d9dd; border-radius: 4px; }
`;

// ── COLOR PALETTE ─────────────────────────────────────────────────────────────
// Follows Cohere design system: deep green primary, stone surfaces, coral accent.
const C = {
  primary:    "#17171c",   // Near-black — primary actions, headings
  deepGreen:  "#003c33",   // Brand green — nav bar, avatar bg, active states
  canvas:     "#ffffff",   // Page background
  softStone:  "#eeece7",   // Sidebar/surface background
  paleGreen:  "#edfce9",   // Selected state highlight
  hairline:   "#d9d9dd",   // Borders, dividers
  muted:      "#93939f",   // Placeholder, secondary labels
  bodyMuted:  "#616161",   // Body text (secondary)
  ink:        "#212121",   // Body text (primary)
  coral:      "#ff7759",   // Accent — step labels, category tags
  error:      "#b30000",   // Login error state
};

// ── DEMO CREDENTIALS ──────────────────────────────────────────────────────────
// Hardcoded for demo purposes. In production, replace with real auth (OAuth/SSO).
const CREDENTIALS = {
  employee: { username: "employee01", password: "Emp@2026" },
  hr:       { username: "hrstaff01",  password: "HR@2026"  },
};

// ── MOCK EMPLOYEE PROFILES ────────────────────────────────────────────────────
// Injected into the AI system prompt so the assistant can answer personal queries
// (leave balance, payday, manager name, etc.) without a live HR database.
// In production, fetch this from your HRIS/ERP API on login.
const EMPLOYEE_PROFILE = {
  bangladesh: {
    name: "Tariqul Islam", id: "EMP-BD-0042", dept: "Operations",
    position: "Senior Associate", joined: "March 2022",
    annualLeave: 7, sickLeave: 3,
    nextPayday: "June 7, 2026", salary: "BDT 85,000/month",
    manager: "Nafisa Rahman", team: "Supply Chain", initials: "TI",
  },
  finland: {
    name: "Emilia Virtanen", id: "EMP-FI-0017", dept: "Product",
    position: "Software Developer", joined: "September 2021",
    annualLeave: 22, sickLeave: "Per TES",
    nextPayday: "May 31, 2026", salary: "EUR 4,800/month",
    manager: "Mikael Leinonen", team: "Platform Engineering",
    tes: "Technology Industries", initials: "EV",
  },
};

// ── MOCK HR STAFF PROFILES ────────────────────────────────────────────────────
const HR_PROFILE = {
  bangladesh: { name: "Nafisa Rahman",  id: "HR-BD-001", initials: "NR" },
  finland:    { name: "Petra Mäkinen",  id: "HR-FI-001", initials: "PM" },
};

// ── QUICK QUESTION SHORTCUTS ──────────────────────────────────────────────────
// Shown in the employee sidebar. Each button auto-sends the text into the chat.
const QUICK_QUESTIONS = [
  "What is my current leave balance?",
  "When is my next payday?",
  "How do I apply for annual leave?",
  "I need IT support — my laptop won't connect to VPN",
  "What is my notice period if I resign?",
  "Can I carry forward unused annual leave?",
];

// ── MOCK TICKET DATA ──────────────────────────────────────────────────────────
// Displayed in the HR staff ticket queue. In production, this comes from your
// ticketing system (Jira, ServiceNow, Freshdesk, etc.).
const MOCK_TICKETS = [
  { id: "TKT-001", from: "Tariqul Islam",   dept: "Operations", country: "BD", subject: "Leave carry-forward eligibility",   status: "open",    date: "2 May 2026",  priority: "medium" },
  { id: "TKT-002", from: "Emilia Virtanen", dept: "Product",    country: "FI", subject: "Parental leave application process", status: "open",    date: "3 May 2026",  priority: "high"   },
  { id: "TKT-003", from: "Ahmed Rafi",      dept: "Finance",    country: "BD", subject: "Overtime pay — weekend shifts",      status: "pending", date: "1 May 2026",  priority: "low"    },
  { id: "TKT-004", from: "Petra Mäkinen",   dept: "Design",     country: "FI", subject: "TyEL deduction query on payslip",   status: "pending", date: "30 Apr 2026", priority: "medium" },
  { id: "TKT-005", from: "Shahidul Hoque",  dept: "IT",         country: "BD", subject: "Laptop replacement request",         status: "resolved", date: "28 Apr 2026", priority: "low"   },
];

// ── FAQ KNOWLEDGE BASE ────────────────────────────────────────────────────────
// Static HR policy content per country. Answers cite the relevant labor law act.
// HR staff can browse this in the Knowledge Base tab.
// Employee AI fallback: AI first checks profile context, then draws on this content.
// To add/edit FAQs: add an entry to the relevant country → category array.
const FAQ = {
  bangladesh: {
    "Leave Policy": [
      { id: "bd-l1", q: "How many annual leaves am I entitled to?",
        a: "Under the Bangladesh Labour Act 2006, permanent employees earn 10 days of paid annual leave per year after completing one year of service. Unused leave can be carried forward up to 3 years." },
      { id: "bd-l2", q: "How many sick leaves are allowed per year?",
        a: "Employees are entitled to 14 days of paid sick leave per year. A medical certificate is required for absences exceeding 2 consecutive days." },
      { id: "bd-l3", q: "What is the maternity leave policy?",
        a: "Female employees are entitled to 16 weeks of paid maternity leave (8 weeks pre/post delivery) under the Bangladesh Labour Act. Requires 6 months of prior continuous service." },
      { id: "bd-l4", q: "How do I apply for leave?",
        a: "Submit a request to your line manager at least 3 working days in advance. Emergency leave must be communicated immediately and formally documented within 24 hours." },
    ],
    "Payroll & Salary": [
      { id: "bd-p1", q: "When is salary paid each month?",
        a: "Salaries are credited by the 7th working day of each month. If that date falls on a public holiday, payment is processed on the preceding working day." },
      { id: "bd-p2", q: "How is overtime calculated?",
        a: "Overtime is paid at double the basic hourly rate for hours worked beyond 8/day or 48/week, per the Bangladesh Labour Act 2006. Maximum overtime is 2 hours/day and must be pre-approved." },
      { id: "bd-p3", q: "What deductions appear on my payslip?",
        a: "Standard deductions: provident fund (if applicable), income tax withheld per NBR slabs, and any approved salary advances. All items are individually itemized." },
    ],
    "Employment Contract": [
      { id: "bd-c1", q: "What is the probation period?",
        a: "Standard probation is 3–6 months as specified in your appointment letter. HR notifies you in writing of confirmation or extension at least 2 weeks before the probation end date." },
      { id: "bd-c2", q: "What notice period is required for resignation?",
        a: "Notice requirements are defined in your contract, typically 30–90 days. Both parties may mutually agree in writing to a shorter period." },
    ],
    "Resignation & Offboarding": [
      { id: "bd-r1", q: "How do I formally resign?",
        a: "Submit a written resignation to your line manager with a copy to HR, clearly stating your last working day. HR acknowledges within 2 working days and initiates the exit process." },
      { id: "bd-r2", q: "What is the exit clearance process?",
        a: "Complete the clearance form covering: IT asset return, finance settlement, and departmental sign-off. Final settlement is processed within 30 working days of your last day." },
    ],
    "IT Support": [
      { id: "bd-it1", q: "How do I raise an IT support request?",
        a: "Contact IT helpdesk at it-support@company.com or ext. 2100. For urgent issues (outage, security incident), call directly. Standard requests resolved within 2 business days." },
      { id: "bd-it2", q: "What is the equipment replacement policy?",
        a: "Laptops are replaced on a 3-year cycle or upon verified hardware failure. Submit a replacement request via the IT portal with a fault description. Manager approval required outside the cycle." },
    ],
  },
  finland: {
    "Leave Policy": [
      { id: "fi-l1", q: "How many annual leave days am I entitled to?",
        a: "Under the Annual Holidays Act (Vuosilomalaki 162/2005): after one full year, 2.5 days/month = 30 days/year. First year: 2 days/month = 24 days. Holiday accrual year runs April–March." },
      { id: "fi-l2", q: "What is the sick leave policy?",
        a: "Your applicable TES specifies full pay during illness, typically 1–3 months. After that, Kela pays sickness allowance. Notify your supervisor on the first day of absence." },
      { id: "fi-l3", q: "What is the parental leave entitlement?",
        a: "Since the August 2022 reform: each parent receives 160 days of parental leave (~5.3 months). Single parents receive 320 days. Payable by Kela, usable until the child turns 2." },
      { id: "fi-l4", q: "What is holiday pay (lomaraha)?",
        a: "Lomaraha is typically 50% of your holiday salary for the summer portion taken. Standard in most TES agreements but not universally statutory. Check your applicable collective agreement." },
    ],
    "Salary & Benefits": [
      { id: "fi-s1", q: "Which collective agreement (TES) applies to me?",
        a: "Your TES depends on your industry sector. Your employment contract must reference the applicable TES. Contact HR if your TES is not specified." },
      { id: "fi-s2", q: "How does TyEL (earnings-related pension) work?",
        a: "TyEL deductions from gross salary: ~7.15% (under 53) or ~8.65% (ages 53–62). Your employer also contributes. All deductions accrue your Finnish earnings-related pension." },
      { id: "fi-s3", q: "How does the tax card (verokortti) work?",
        a: "Your withholding rate is on your verokortti issued by the Finnish Tax Administration (Vero.fi). Submit it to your employer at the start of employment. Without it, 60% withholding applies." },
    ],
    "Employment Contract": [
      { id: "fi-c1", q: "What is the probation period (koeaika)?",
        a: "Maximum 6 months per the Employment Contracts Act. Either party may terminate during koeaika without stated grounds or notice. Termination must not be based on discriminatory reasons." },
      { id: "fi-c2", q: "What is my notice period if I resign?",
        a: "Per Employment Contracts Act: under 1 year = 14 days; 1–4 years = 1 month; 4–8 years = 2 months; 8–12 years = 3 months; over 12 years = 4 months." },
    ],
    "Work Permits": [
      { id: "fi-w1", q: "What work permit do non-EU employees need?",
        a: "Most non-EU/EEA nationals need a residence permit for an employed person (työntekijän oleskelulupa) from Migri. Processing typically takes 1–3 months. Apply early." },
      { id: "fi-w2", q: "Can my family join me in Finland?",
        a: "Yes, via family reunification residence permit from Migri. You must meet an income threshold. HR can provide a supporting letter if needed." },
    ],
    "IT Support": [
      { id: "fi-it1", q: "How do I raise an IT support request?",
        a: "Contact IT helpdesk at it-support@company.com or ext. 2100. Remote support available via Teams. Standard requests resolved within 2 business days." },
      { id: "fi-it2", q: "What is the equipment replacement policy?",
        a: "Laptops replaced on a 3-year cycle or upon verified hardware failure. Submit via IT portal with a fault description. Manager approval required outside the cycle." },
    ],
  },
};

// ── UI STRING TRANSLATIONS ────────────────────────────────────────────────────
// All visible UI labels in English and Finnish.
// Pattern: T[lang].key — resolved at render time via the `t` alias.
const T = {
  en: {
    selectCountry: "Where are you based?",
    selectRole: "Select your role",
    employee: "Employee", hrStaff: "HR Staff",
    loginTitle: "Welcome back",
    username: "Username", password: "Password",
    loginBtn: "Sign in", loginError: "Incorrect credentials. Please try again.",
    logout: "Sign out", back: "Back",
    chatPlaceholder: "Ask me anything about HR, payroll, leave, or IT...",
    send: "Send", quickActions: "Quick questions",
    myProfile: "My profile", leaveBalance: "Leave balance",
    annual: "Annual", sick: "Sick", nextPay: "Next payday",
    ticketQueue: "Ticket queue", knowledgeBase: "Knowledge base",
    open: "Open", pending: "Pending", resolved: "Resolved",
    high: "High", medium: "Medium", low: "Low",
    submitTicket: "Submit ticket", ticketTitle: "Submit HR Ticket",
    ticketName: "Full name", ticketId: "Employee ID",
    ticketDept: "Department", ticketMsg: "Describe your question or issue",
    ticketBtn: "Submit", ticketOk: "Ticket submitted. HR will respond within 2 business days.",
    cancel: "Cancel", searchPlaceholder: "Search HR questions...",
    categories: "Categories", allTopics: "All Topics",
    noResults: "No results found for", switchCountry: "Switch country",
    noAnswer: "Didn't find your answer?", thinking: "Thinking...",
    demoBox: "Demo credentials",
  },
  fi: {
    selectCountry: "Missä olet?",
    selectRole: "Valitse roolisi",
    employee: "Työntekijä", hrStaff: "HR-henkilöstö",
    loginTitle: "Tervetuloa takaisin",
    username: "Käyttäjätunnus", password: "Salasana",
    loginBtn: "Kirjaudu", loginError: "Virheelliset tunnukset. Yritä uudelleen.",
    logout: "Kirjaudu ulos", back: "Takaisin",
    chatPlaceholder: "Kysy HR:stä, palkasta, lomista tai IT-tuesta...",
    send: "Lähetä", quickActions: "Pikakysymykset",
    myProfile: "Profiilini", leaveBalance: "Lomajäännös",
    annual: "Vuosiloma", sick: "Sairasloma", nextPay: "Seuraava palkanmaksu",
    ticketQueue: "Tikettijono", knowledgeBase: "Tietopohja",
    open: "Avoin", pending: "Odottaa", resolved: "Ratkaistu",
    high: "Korkea", medium: "Keskitaso", low: "Matala",
    submitTicket: "Lähetä tiketti", ticketTitle: "Lähetä HR-tiketti",
    ticketName: "Koko nimi", ticketId: "Henkilöstönumero",
    ticketDept: "Osasto", ticketMsg: "Kuvaile kysymyksesi tai ongelmasi",
    ticketBtn: "Lähetä", ticketOk: "Tiketti lähetetty. HR vastaa 2 arkipäivän kuluessa.",
    cancel: "Peruuta", searchPlaceholder: "Hae HR-kysymyksiä...",
    categories: "Kategoriat", allTopics: "Kaikki aiheet",
    noResults: "Ei tuloksia haulle", switchCountry: "Vaihda maa",
    noAnswer: "Etkö löytänyt vastausta?", thinking: "Ajatellaan...",
    demoBox: "Demo-tunnukset",
  },
};

// ── AI SYSTEM PROMPT BUILDER ──────────────────────────────────────────────────
// Constructs the system prompt injected into every Anthropic API call.
// Injects the employee's live profile data so the AI can answer personal queries.
// Scoped to country labor law context to prevent cross-country policy confusion.
function buildSystemPrompt(country, profile) {
  const loc = country === "bangladesh" ? "Bangladesh" : "Finland";
  return `You are an AI HR and IT helpdesk assistant for ${profile.name} at a company operating in ${loc}.

Employee profile:
- Employee ID: ${profile.id}
- Department: ${profile.dept}
- Position: ${profile.position}
- Joined: ${profile.joined}
- Annual leave balance: ${profile.annualLeave} days remaining
- Sick leave: ${profile.sickLeave}
- Next payday: ${profile.nextPayday}
- Salary: ${profile.salary}
- Manager: ${profile.manager}
- Team: ${profile.team}${profile.tes ? "\n- Collective agreement (TES): " + profile.tes : ""}

Scope of assistance:
1. HR policy and ${loc} labor law — cite relevant acts where applicable
2. Leave — confirm balance from profile, explain application process
3. Payroll — confirm payday date, explain deductions
4. IT support — basic triage, escalation: it-support@company.com or ext. 2100
5. Benefits, contracts, workplace conduct, work permits

Rules:
- Keep responses concise (under 150 words unless detail is essential)
- Be warm but professional
- If something needs escalation, suggest submitting a support ticket
- Do not invent company policies beyond the profile data provided`;
}

// ── SHARED: LANGUAGE TOGGLE ───────────────────────────────────────────────────
// Renders the EN/FI pill toggle. Used in both nav bar and login screens.
function LangToggle({ lang, setLang, dark = false }) {
  return (
    <div style={{ display: "flex", gap: 1, background: dark ? "rgba(255,255,255,0.08)" : C.softStone, borderRadius: 32, padding: 2 }}>
      {["en", "fi"].map(l => (
        <button key={l} onClick={() => setLang(l)} style={{
          background: lang === l ? (dark ? "rgba(255,255,255,0.18)" : C.canvas) : "transparent",
          border: "none", borderRadius: 32, padding: "3px 11px",
          fontSize: 10, color: dark ? "#fff" : (lang === l ? C.ink : C.muted),
          opacity: dark && lang !== l ? 0.55 : 1,
          cursor: "pointer", fontWeight: lang === l ? 500 : 400,
        }}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}

// ── SHARED: NAV BAR ───────────────────────────────────────────────────────────
// Top navigation bar used on all logged-in screens.
// Shows brand logo, title, optional country/role chip, lang toggle, and sign-out.
function Nav({ title, subtitle, lang, setLang, onLogout }) {
  return (
    <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 20px", height: 52, background: C.deepGreen, color: "#fff", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {/* Brand mark */}
        <div style={{ width: 26, height: 26, background: "rgba(255,255,255,0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 11, fontWeight: 600, fontFamily: "Syne,sans-serif" }}>HR</span>
        </div>
        <span style={{ fontSize: 13, fontWeight: 500, fontFamily: "Syne,sans-serif" }}>{title}</span>
        {/* Context chip: shows country flag + role */}
        {subtitle && (
          <span style={{ background: "rgba(255,255,255,0.1)", borderRadius: 32, padding: "2px 10px", fontSize: 10, fontFamily: "DM Mono,monospace" }}>
            {subtitle}
          </span>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <LangToggle lang={lang} setLang={setLang} dark />
        {onLogout && (
          <button onClick={onLogout} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.18)", color: "rgba(255,255,255,0.75)", borderRadius: 32, padding: "4px 14px", fontSize: 11, cursor: "pointer" }}>
            Sign out
          </button>
        )}
      </div>
    </nav>
  );
}

// ── SHARED: TICKET MODAL ──────────────────────────────────────────────────────
// Slide-over modal for ticket submission. Used by both employee and HR screens.
// Required fields: name + message. Optional: employee ID, department.
// On submit, shows success state for 3 seconds then self-closes.
function TicketModal({ t, ticket, setTicket, ticketSent, onSubmit, onClose }) {
  const valid = ticket.name && ticket.msg;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.48)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 24 }}>
      <div style={{ background: C.canvas, borderRadius: 22, padding: 28, width: "100%", maxWidth: 440, boxShadow: "0 24px 64px rgba(0,0,0,0.18)" }}>
        {ticketSent ? (
          // Success state — auto-closes after 3s (controlled by parent)
          <div style={{ textAlign: "center", padding: "28px 0" }}>
            <div style={{ fontSize: 34, marginBottom: 12 }}>✅</div>
            <p style={{ fontSize: 14, fontWeight: 500, color: C.deepGreen, fontFamily: "Syne,sans-serif" }}>{t.ticketOk}</p>
          </div>
        ) : (
          <>
            <h3 style={{ fontSize: 18, fontFamily: "Syne,sans-serif", fontWeight: 600, color: C.primary, marginBottom: 20 }}>{t.ticketTitle}</h3>
            {/* Full name — required */}
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: "block", fontSize: 9, color: C.muted, marginBottom: 4, fontFamily: "DM Mono,monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>{t.ticketName}</label>
              <input value={ticket.name} onChange={e => setTicket(p => ({ ...p, name: e.target.value }))}
                style={{ width: "100%", padding: "9px 12px", border: `1px solid ${C.hairline}`, borderRadius: 8, fontSize: 13, color: C.ink }} />
            </div>
            {/* Employee ID + Department — optional, 2-col grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
              {[{ k: "id", l: t.ticketId }, { k: "dept", l: t.ticketDept }].map(f => (
                <div key={f.k}>
                  <label style={{ display: "block", fontSize: 9, color: C.muted, marginBottom: 4, fontFamily: "DM Mono,monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>{f.l}</label>
                  <input value={ticket[f.k]} onChange={e => setTicket(p => ({ ...p, [f.k]: e.target.value }))}
                    style={{ width: "100%", padding: "9px 12px", border: `1px solid ${C.hairline}`, borderRadius: 8, fontSize: 13, color: C.ink }} />
                </div>
              ))}
            </div>
            {/* Message — required */}
            <div style={{ marginBottom: 18 }}>
              <label style={{ display: "block", fontSize: 9, color: C.muted, marginBottom: 4, fontFamily: "DM Mono,monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>{t.ticketMsg}</label>
              <textarea rows={3} value={ticket.msg} onChange={e => setTicket(p => ({ ...p, msg: e.target.value }))}
                style={{ width: "100%", padding: "9px 12px", border: `1px solid ${C.hairline}`, borderRadius: 8, fontSize: 13, color: C.ink }} />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={onClose} style={{ flex: 1, padding: "10px", background: C.softStone, border: "none", borderRadius: 32, fontSize: 12, color: C.ink }}>{t.cancel}</button>
              <button onClick={onSubmit} disabled={!valid} style={{
                flex: 2, padding: "10px", fontSize: 12, fontWeight: 500, border: "none", borderRadius: 32,
                background: valid ? C.primary : C.hairline, color: valid ? "#fff" : C.muted, cursor: valid ? "pointer" : "default",
              }}>{t.ticketBtn}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function HRDesk() {
  // ── App-level state ──────────────────────────────────────────────────────────
  const [screen, setScreen]     = useState("country"); // country → role → login → employee|hr
  const [country, setCountry]   = useState(null);      // "bangladesh" | "finland"
  const [role, setRole]         = useState(null);      // "employee" | "hr"
  const [lang, setLang]         = useState("en");      // "en" | "fi"

  // ── Login state ──────────────────────────────────────────────────────────────
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState(false);

  // ── Chat state (employee screen only) ───────────────────────────────────────
  const [messages, setMessages]   = useState([]);   // [{role:"user"|"assistant", content:string}]
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null); // Scroll anchor — keeps chat pinned to latest message

  // ── HR staff screen state ────────────────────────────────────────────────────
  const [hrTab, setHrTab]             = useState("tickets"); // "tickets" | "kb"
  const [activeCategory, setActiveCategory] = useState(null);
  const [expandedFaqId, setExpandedFaqId]   = useState(null);
  const [searchQuery, setSearchQuery]       = useState("");

  // ── Ticket modal state (shared) ──────────────────────────────────────────────
  const [showTicket, setShowTicket] = useState(false);
  const [ticket, setTicket]         = useState({ name: "", id: "", dept: "", msg: "" });
  const [ticketSent, setTicketSent] = useState(false);

  // ── Derived values ────────────────────────────────────────────────────────────
  const t          = T[lang];                                     // Active translation object
  const profile    = country ? EMPLOYEE_PROFILE[country] : null; // Active employee profile
  const hrProfile  = country ? HR_PROFILE[country] : null;       // Active HR profile
  const faqData    = country ? FAQ[country] : {};                 // Active FAQ dataset
  const categories = Object.keys(faqData);

  // Auto-scroll chat to bottom whenever messages change
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, chatLoading]);

  // ── FAQ search ────────────────────────────────────────────────────────────────
  // Searches across all categories for query matches in question or answer text.
  const searchResults = searchQuery.length > 1
    ? categories.flatMap(cat =>
        (faqData[cat] || [])
          .filter(f => f.q.toLowerCase().includes(searchQuery.toLowerCase()) || f.a.toLowerCase().includes(searchQuery.toLowerCase()))
          .map(f => ({ ...f, category: cat }))
      )
    : [];

  // Determine which FAQs to display: search results > category filter > popular (2 per category)
  const displayFAQs = searchQuery.length > 1 ? searchResults
    : activeCategory ? (faqData[activeCategory] || [])
    : categories.flatMap(cat => (faqData[cat] || []).slice(0, 2).map(f => ({ ...f, category: cat })));

  // ── AUTH: Login handler ───────────────────────────────────────────────────────
  // Validates credentials against CREDENTIALS constant.
  // On success: seeds the welcome message and routes to the correct screen.
  const handleLogin = () => {
    const cred = CREDENTIALS[role];
    if (loginUser === cred.username && loginPass === cred.password) {
      setLoginError(false);
      if (role === "employee") {
        const p = EMPLOYEE_PROFILE[country];
        const firstName = p.name.split(" ")[0];
        const countryLabel = country === "bangladesh" ? "Bangladesh" : "Finland";
        setMessages([{
          role: "assistant",
          content: `Hi ${firstName}! I'm your HR assistant. I can help with your leave balance, payroll, IT support, and HR policy questions for ${countryLabel}. What do you need today?`,
        }]);
        setScreen("employee");
      } else {
        setScreen("hr");
      }
    } else {
      setLoginError(true);
    }
  };

  // ── CHAT: Send message to Anthropic API ───────────────────────────────────────
  // Accepts optional `text` arg (from quick-action buttons); otherwise uses chatInput state.
  // Appends user message immediately, then awaits AI response before re-enabling input.
  const sendMessage = async (text) => {
    const msg = (text || chatInput).trim();
    if (!msg || chatLoading) return;
    setChatInput("");
    const updated = [...messages, { role: "user", content: msg }];
    setMessages(updated);
    setChatLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 400,
          system: buildSystemPrompt(country, profile),
          // Full conversation history is sent each call — Anthropic API is stateless
          messages: updated.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.content?.find(b => b.type === "text")?.text
        || "I couldn't retrieve a response. Please try again or submit a ticket.";
      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Connection error. Please submit a ticket for HR assistance." }]);
    }
    setChatLoading(false);
  };

  // ── TICKET: Submit handler ────────────────────────────────────────────────────
  // Validates required fields, sets sent state, resets form after 3 seconds.
  const submitTicket = () => {
    if (!ticket.name || !ticket.msg) return;
    setTicketSent(true);
    setTimeout(() => { setShowTicket(false); setTicketSent(false); setTicket({ name: "", id: "", dept: "", msg: "" }); }, 3000);
  };

  // ── RESET: Full sign-out ──────────────────────────────────────────────────────
  // Returns to country selection screen and clears all state.
  const resetAll = () => {
    setScreen("country"); setCountry(null); setRole(null);
    setLoginUser(""); setLoginPass(""); setLoginError(false);
    setMessages([]); setChatInput(""); setChatLoading(false);
    setHrTab("tickets"); setActiveCategory(null); setExpandedFaqId(null); setSearchQuery("");
    setShowTicket(false); setTicketSent(false);
  };

  // ── SCREEN: Step 1 — Country selection ───────────────────────────────────────
  if (screen === "country") return (
    <>
      <style>{GLOBAL_CSS}</style>
      <div style={{ minHeight: "100vh", background: C.canvas, display: "flex", flexDirection: "column" }}>
        {/* Top accent bar */}
        <div style={{ height: 5, background: C.deepGreen }} />

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 40px", borderBottom: `1px solid ${C.hairline}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, background: C.deepGreen, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ color: "#fff", fontSize: 11, fontWeight: 600, fontFamily: "Syne,sans-serif" }}>HR</span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 500, color: C.ink, fontFamily: "Syne,sans-serif" }}>HR Desk</span>
          </div>
          <LangToggle lang={lang} setLang={setLang} />
        </div>

        {/* Country cards */}
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
          <div style={{ width: "100%", maxWidth: 440 }}>
            <p style={{ fontSize: 10, fontFamily: "DM Mono,monospace", letterSpacing: "0.12em", color: C.coral, textTransform: "uppercase", marginBottom: 10 }}>Step 1 of 3</p>
            <h1 style={{ fontSize: 40, fontFamily: "Syne,sans-serif", fontWeight: 600, color: C.primary, letterSpacing: "-0.8px", lineHeight: 1.1, marginBottom: 28 }}>{t.selectCountry}</h1>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                { v: "bangladesh", l: "Bangladesh", flag: "🇧🇩", sub: "BD operations" },
                { v: "finland",    l: "Finland",    flag: "🇫🇮", sub: "FI operations" },
              ].map(c => (
                <button key={c.v} onClick={() => { setCountry(c.v); setScreen("role"); }} style={{
                  border: `1.5px solid ${C.hairline}`, background: C.canvas,
                  borderRadius: 14, padding: "22px 18px", textAlign: "left", cursor: "pointer",
                }}>
                  <div style={{ fontSize: 28, marginBottom: 10 }}>{c.flag}</div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: C.primary, marginBottom: 2 }}>{c.l}</div>
                  <div style={{ fontSize: 11, color: C.muted, fontFamily: "DM Mono,monospace" }}>{c.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );

  // ── SCREEN: Step 2 — Role selection ──────────────────────────────────────────
  if (screen === "role") return (
    <>
      <style>{GLOBAL_CSS}</style>
      <div style={{ minHeight: "100vh", background: C.canvas, display: "flex", flexDirection: "column" }}>
        <div style={{ height: 5, background: C.deepGreen }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 40px", borderBottom: `1px solid ${C.hairline}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => setScreen("country")} style={{ background: C.softStone, border: "none", borderRadius: 32, padding: "5px 14px", fontSize: 12, cursor: "pointer", color: C.ink }}>← {t.back}</button>
            <span style={{ fontSize: 12, color: C.muted, fontFamily: "DM Mono,monospace" }}>{country === "bangladesh" ? "🇧🇩 Bangladesh" : "🇫🇮 Finland"}</span>
          </div>
          <LangToggle lang={lang} setLang={setLang} />
        </div>

        {/* Role cards */}
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
          <div style={{ width: "100%", maxWidth: 440 }}>
            <p style={{ fontSize: 10, fontFamily: "DM Mono,monospace", letterSpacing: "0.12em", color: C.coral, textTransform: "uppercase", marginBottom: 10 }}>Step 2 of 3</p>
            <h1 style={{ fontSize: 40, fontFamily: "Syne,sans-serif", fontWeight: 600, color: C.primary, letterSpacing: "-0.8px", lineHeight: 1.1, marginBottom: 28 }}>{t.selectRole}</h1>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                { v: "employee", l: t.employee, icon: "👤", desc: "Access HR chat, payslips, leave" },
                { v: "hr",       l: t.hrStaff,  icon: "🗂️", desc: "Manage tickets, policies" },
              ].map(r => (
                <button key={r.v} onClick={() => { setRole(r.v); setScreen("login"); }} style={{
                  border: `1.5px solid ${C.hairline}`, background: C.canvas,
                  borderRadius: 14, padding: "22px 18px", textAlign: "left", cursor: "pointer",
                }}>
                  <div style={{ fontSize: 24, marginBottom: 10 }}>{r.icon}</div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: C.primary, marginBottom: 4 }}>{r.l}</div>
                  <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.4 }}>{r.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );

  // ── SCREEN: Step 3 — Login ────────────────────────────────────────────────────
  if (screen === "login") return (
    <>
      <style>{GLOBAL_CSS}</style>
      <div style={{ minHeight: "100vh", background: C.canvas, display: "flex", flexDirection: "column" }}>
        <div style={{ height: 5, background: C.deepGreen }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 40px", borderBottom: `1px solid ${C.hairline}` }}>
          <button onClick={() => setScreen("role")} style={{ background: C.softStone, border: "none", borderRadius: 32, padding: "5px 14px", fontSize: 12, cursor: "pointer", color: C.ink }}>← {t.back}</button>
          <span style={{ fontSize: 11, color: C.muted, fontFamily: "DM Mono,monospace" }}>{country === "bangladesh" ? "🇧🇩" : "🇫🇮"} {role === "hr" ? t.hrStaff : t.employee}</span>
        </div>

        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
          <div style={{ width: "100%", maxWidth: 380 }}>
            <p style={{ fontSize: 10, fontFamily: "DM Mono,monospace", letterSpacing: "0.12em", color: C.coral, textTransform: "uppercase", marginBottom: 10 }}>Step 3 of 3</p>
            <h1 style={{ fontSize: 36, fontFamily: "Syne,sans-serif", fontWeight: 600, color: C.primary, letterSpacing: "-0.6px", marginBottom: 28 }}>{t.loginTitle}</h1>

            {/* Username field */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 9, color: C.muted, marginBottom: 5, fontFamily: "DM Mono,monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>{t.username}</label>
              <input value={loginUser} onChange={e => setLoginUser(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleLogin()}
                style={{ width: "100%", padding: "11px 14px", border: `1px solid ${loginError ? C.error : C.hairline}`, borderRadius: 8, fontSize: 14, color: C.ink }} />
            </div>

            {/* Password field */}
            <div style={{ marginBottom: loginError ? 8 : 20 }}>
              <label style={{ display: "block", fontSize: 9, color: C.muted, marginBottom: 5, fontFamily: "DM Mono,monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>{t.password}</label>
              <input type="password" value={loginPass} onChange={e => setLoginPass(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleLogin()}
                style={{ width: "100%", padding: "11px 14px", border: `1px solid ${loginError ? C.error : C.hairline}`, borderRadius: 8, fontSize: 14, color: C.ink }} />
            </div>

            {/* Inline error message */}
            {loginError && <p style={{ fontSize: 12, color: C.error, marginBottom: 16 }}>{t.loginError}</p>}

            <button onClick={handleLogin} style={{ width: "100%", padding: "13px", background: C.primary, color: "#fff", border: "none", borderRadius: 32, fontSize: 14, fontWeight: 500, cursor: "pointer", marginBottom: 20 }}>
              {t.loginBtn} →
            </button>

            {/* Demo credentials box — visible for demo purposes; remove in production */}
            <div style={{ background: C.softStone, borderRadius: 10, padding: "14px 16px" }}>
              <p style={{ fontSize: 10, fontFamily: "DM Mono,monospace", color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>{t.demoBox}</p>
              <div style={{ fontSize: 12, color: C.bodyMuted, lineHeight: 1.7 }}>
                <p>Employee: <span style={{ fontFamily: "DM Mono,monospace", color: C.ink }}>employee01</span> / <span style={{ fontFamily: "DM Mono,monospace", color: C.ink }}>Emp@2026</span></p>
                <p>HR Staff: <span style={{ fontFamily: "DM Mono,monospace", color: C.ink }}>hrstaff01</span> / <span style={{ fontFamily: "DM Mono,monospace", color: C.ink }}>HR@2026</span></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  // ── SCREEN: Employee — Conversational HR chat ─────────────────────────────────
  if (screen === "employee") return (
    <>
      <style>{GLOBAL_CSS}</style>
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: C.canvas }}>
        <Nav title="HR Desk" lang={lang} setLang={setLang} onLogout={resetAll}
          subtitle={`${country === "bangladesh" ? "🇧🇩" : "🇫🇮"} ${t.employee}`} />

        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

          {/* ── Employee Sidebar ────────────────────────────────────────────── */}
          <aside style={{ width: 220, background: C.softStone, borderRight: `1px solid ${C.hairline}`, display: "flex", flexDirection: "column", flexShrink: 0, overflowY: "auto" }}>

            {/* Profile card */}
            <div style={{ padding: "16px 14px 8px" }}>
              <p style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: "0.12em", fontFamily: "DM Mono,monospace", marginBottom: 10 }}>{t.myProfile}</p>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <div style={{ width: 36, height: 36, background: C.deepGreen, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: 12, fontWeight: 500, color: "#fff", fontFamily: "Syne,sans-serif" }}>{profile.initials}</span>
                </div>
                <div>
                  <p style={{ fontSize: 12, fontWeight: 500, color: C.ink, lineHeight: 1.2 }}>{profile.name}</p>
                  <p style={{ fontSize: 10, color: C.muted, fontFamily: "DM Mono,monospace" }}>{profile.id}</p>
                </div>
              </div>

              {/* Leave balance widget */}
              <div style={{ background: C.canvas, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.hairline}`, marginBottom: 10 }}>
                <p style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "DM Mono,monospace", marginBottom: 6 }}>{t.leaveBalance}</p>
                <div style={{ display: "flex", gap: 10 }}>
                  <div>
                    <p style={{ fontSize: 18, fontWeight: 500, color: C.deepGreen, fontFamily: "Syne,sans-serif" }}>{profile.annualLeave}</p>
                    <p style={{ fontSize: 9, color: C.muted }}>{t.annual}</p>
                  </div>
                  <div style={{ width: 1, background: C.hairline }} />
                  <div>
                    <p style={{ fontSize: 18, fontWeight: 500, color: C.ink, fontFamily: "Syne,sans-serif" }}>{typeof profile.sickLeave === "number" ? profile.sickLeave : "—"}</p>
                    <p style={{ fontSize: 9, color: C.muted }}>{t.sick}</p>
                  </div>
                </div>
              </div>

              {/* Next payday widget */}
              <div style={{ background: C.canvas, borderRadius: 8, padding: "10px 12px", border: `1px solid ${C.hairline}`, marginBottom: 12 }}>
                <p style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "DM Mono,monospace", marginBottom: 4 }}>{t.nextPay}</p>
                <p style={{ fontSize: 12, fontWeight: 500, color: C.ink }}>{profile.nextPayday}</p>
              </div>

              {/* Dept / manager */}
              <div style={{ fontSize: 11, color: C.bodyMuted, lineHeight: 1.6 }}>
                <p>{profile.dept} · {profile.position}</p>
                <p style={{ color: C.muted, fontSize: 10 }}>→ {profile.manager}</p>
              </div>
            </div>

            {/* Quick-question shortcut buttons */}
            <div style={{ padding: "0 14px 14px", marginTop: 4 }}>
              <p style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: "0.12em", fontFamily: "DM Mono,monospace", marginBottom: 8 }}>{t.quickActions}</p>
              {QUICK_QUESTIONS.map((q, i) => (
                <button key={i} onClick={() => sendMessage(q)} style={{
                  display: "block", width: "100%", textAlign: "left",
                  background: "transparent", border: `1px solid ${C.hairline}`,
                  borderRadius: 8, padding: "7px 10px", fontSize: 11, color: C.ink,
                  cursor: "pointer", marginBottom: 5, lineHeight: 1.35,
                }}>{q}</button>
              ))}
            </div>

            {/* Ticket escalation CTA — pinned to sidebar bottom */}
            <div style={{ marginTop: "auto", padding: "12px 14px", borderTop: `1px solid ${C.hairline}` }}>
              <button onClick={() => setShowTicket(true)} style={{ width: "100%", background: C.primary, color: "#fff", border: "none", borderRadius: 32, padding: "9px", fontSize: 12, fontWeight: 500, cursor: "pointer" }}>
                {t.submitTicket}
              </button>
            </div>
          </aside>

          {/* ── Chat panel ──────────────────────────────────────────────────── */}
          <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

            {/* Message list — scrollable */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
              {messages.map((m, i) => (
                <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 14 }}>
                  {/* Assistant avatar */}
                  {m.role === "assistant" && (
                    <div style={{ width: 28, height: 28, background: C.deepGreen, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginRight: 8, marginTop: 2 }}>
                      <span style={{ fontSize: 10, fontWeight: 600, color: "#fff", fontFamily: "Syne,sans-serif" }}>HR</span>
                    </div>
                  )}
                  {/* Message bubble — user: dark right-aligned; assistant: stone left-aligned */}
                  <div style={{
                    maxWidth: "72%", padding: "11px 15px",
                    borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    background: m.role === "user" ? C.primary : C.softStone,
                    color: m.role === "user" ? "#fff" : C.ink,
                    fontSize: 13, lineHeight: 1.6,
                  }}>{m.content}</div>
                </div>
              ))}

              {/* Typing indicator — shown while API call is in flight */}
              {chatLoading && (
                <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 14 }}>
                  <div style={{ width: 28, height: 28, background: C.deepGreen, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginRight: 8, marginTop: 2 }}>
                    <span style={{ fontSize: 10, fontWeight: 600, color: "#fff", fontFamily: "Syne,sans-serif" }}>HR</span>
                  </div>
                  <div style={{ padding: "11px 15px", borderRadius: "16px 16px 16px 4px", background: C.softStone, color: C.muted, fontSize: 13, fontStyle: "italic" }}>
                    {t.thinking}
                  </div>
                </div>
              )}
              {/* Invisible div used as scroll target */}
              <div ref={chatEndRef} />
            </div>

            {/* Message input bar — fixed to bottom of chat panel */}
            <div style={{ padding: "14px 20px", borderTop: `1px solid ${C.hairline}`, background: C.canvas }}>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="text" placeholder={t.chatPlaceholder} value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && sendMessage()}
                  style={{ flex: 1, padding: "11px 16px", border: `1px solid ${C.hairline}`, borderRadius: 32, fontSize: 13, color: C.ink, background: C.canvas }} />
                <button onClick={() => sendMessage()} disabled={!chatInput.trim() || chatLoading} style={{
                  background: chatInput.trim() && !chatLoading ? C.primary : C.hairline,
                  color: chatInput.trim() && !chatLoading ? "#fff" : C.muted,
                  border: "none", borderRadius: 32, padding: "11px 20px",
                  fontSize: 13, fontWeight: 500, flexShrink: 0,
                  cursor: chatInput.trim() && !chatLoading ? "pointer" : "default",
                }}>{t.send}</button>
              </div>
            </div>
          </main>
        </div>
      </div>
      {showTicket && <TicketModal t={t} ticket={ticket} setTicket={setTicket} ticketSent={ticketSent} onSubmit={submitTicket} onClose={() => setShowTicket(false)} />}
    </>
  );

  // ── SCREEN: HR Staff — Ticket queue + Knowledge base ─────────────────────────
  if (screen === "hr") return (
    <>
      <style>{GLOBAL_CSS}</style>
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: C.canvas }}>
        <Nav title="HR Desk" lang={lang} setLang={setLang} onLogout={resetAll}
          subtitle={`${country === "bangladesh" ? "🇧🇩" : "🇫🇮"} ${t.hrStaff}`} />

        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

          {/* ── HR Sidebar ──────────────────────────────────────────────────── */}
          <aside style={{ width: 220, background: C.softStone, borderRight: `1px solid ${C.hairline}`, display: "flex", flexDirection: "column", flexShrink: 0, overflowY: "auto" }}>

            {/* HR profile badge */}
            <div style={{ padding: "16px 14px 8px" }}>
              <p style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: "0.12em", fontFamily: "DM Mono,monospace", marginBottom: 10 }}>HR Profile</p>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <div style={{ width: 36, height: 36, background: "#854F0B", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: 12, fontWeight: 500, color: "#FAEEDA", fontFamily: "Syne,sans-serif" }}>{hrProfile.initials}</span>
                </div>
                <div>
                  <p style={{ fontSize: 12, fontWeight: 500, color: C.ink, lineHeight: 1.2 }}>{hrProfile.name}</p>
                  <p style={{ fontSize: 10, color: C.muted, fontFamily: "DM Mono,monospace" }}>{hrProfile.id}</p>
                </div>
              </div>
            </div>

            {/* Tab nav: Ticket Queue | Knowledge Base */}
            <div style={{ padding: "0 14px" }}>
              {[{ k: "tickets", l: t.ticketQueue }, { k: "kb", l: t.knowledgeBase }].map(tab => (
                <button key={tab.k} onClick={() => { setHrTab(tab.k); setActiveCategory(null); setSearchQuery(""); }} style={{
                  display: "block", width: "100%", textAlign: "left", padding: "9px 12px",
                  borderRadius: 8, border: "none",
                  background: hrTab === tab.k ? "rgba(0,60,51,0.09)" : "transparent",
                  borderLeft: `3px solid ${hrTab === tab.k ? C.deepGreen : "transparent"}`,
                  fontSize: 12, color: hrTab === tab.k ? C.deepGreen : C.ink,
                  fontWeight: hrTab === tab.k ? 500 : 400, cursor: "pointer", marginBottom: 2,
                }}>{tab.l}</button>
              ))}
            </div>

            {/* KB category nav — only visible on knowledge base tab */}
            {hrTab === "kb" && (
              <div style={{ padding: "10px 14px 0" }}>
                <p style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: "0.12em", fontFamily: "DM Mono,monospace", marginBottom: 6 }}>{t.categories}</p>
                {/* "All Topics" resets category filter */}
                <button onClick={() => { setActiveCategory(null); setSearchQuery(""); setExpandedFaqId(null); }} style={{
                  display: "block", width: "100%", textAlign: "left", padding: "7px 12px",
                  borderRadius: 8, border: "none",
                  background: !activeCategory ? "rgba(0,60,51,0.09)" : "transparent",
                  borderLeft: `3px solid ${!activeCategory ? C.deepGreen : "transparent"}`,
                  fontSize: 11, color: !activeCategory ? C.deepGreen : C.ink, cursor: "pointer", marginBottom: 2,
                }}>{t.allTopics}</button>
                {categories.map(cat => (
                  <button key={cat} onClick={() => { setActiveCategory(cat); setExpandedFaqId(null); setSearchQuery(""); }} style={{
                    display: "block", width: "100%", textAlign: "left", padding: "7px 12px",
                    borderRadius: 8, border: "none",
                    background: activeCategory === cat ? "rgba(0,60,51,0.09)" : "transparent",
                    borderLeft: `3px solid ${activeCategory === cat ? C.deepGreen : "transparent"}`,
                    fontSize: 11, color: activeCategory === cat ? C.deepGreen : C.ink,
                    cursor: "pointer", marginBottom: 2, lineHeight: 1.3,
                  }}>{cat}</button>
                ))}
              </div>
            )}

            {/* Country switcher — lets HR staff compare BD/FI policies without logging out */}
            <div style={{ marginTop: "auto", padding: "12px 14px", borderTop: `1px solid ${C.hairline}` }}>
              <div style={{ fontSize: 10, fontFamily: "DM Mono,monospace", color: C.muted, marginBottom: 6 }}>{t.switchCountry}</div>
              <div style={{ display: "flex", gap: 6 }}>
                {[{ v: "bangladesh", f: "🇧🇩", l: "BD" }, { v: "finland", f: "🇫🇮", l: "FI" }].map(c => (
                  <button key={c.v} onClick={() => { setCountry(c.v); setActiveCategory(null); setExpandedFaqId(null); setSearchQuery(""); }} style={{
                    flex: 1, background: country === c.v ? C.deepGreen : C.canvas,
                    color: country === c.v ? "#fff" : C.ink,
                    border: `1px solid ${country === c.v ? C.deepGreen : C.hairline}`,
                    borderRadius: 8, padding: "6px 4px", fontSize: 11, cursor: "pointer",
                  }}>{c.f} {c.l}</button>
                ))}
              </div>
            </div>
          </aside>

          {/* ── HR Main content ──────────────────────────────────────────────── */}
          <main style={{ flex: 1, display: "flex", flexDirection: "column", overflowY: "auto" }}>

            {hrTab === "tickets" ? (
              // ── Ticket queue view ──────────────────────────────────────────
              <div style={{ padding: "24px 28px" }}>
                <h2 style={{ fontSize: 18, fontFamily: "Syne,sans-serif", fontWeight: 600, color: C.primary, marginBottom: 4, letterSpacing: "-0.3px" }}>{t.ticketQueue}</h2>
                <p style={{ fontSize: 12, color: C.muted, marginBottom: 20 }}>
                  {MOCK_TICKETS.filter(tk => tk.status !== "resolved").length} open / pending
                </p>
                {MOCK_TICKETS.map(tk => {
                  // Badge color maps: status → blue/amber/green, priority → red/amber/gray
                  const statusColor = tk.status === "open" ? { bg: "#E6F1FB", text: "#0C447C" }
                    : tk.status === "pending" ? { bg: "#FAEEDA", text: "#633806" }
                    : { bg: "#EAF3DE", text: "#27500A" };
                  const priorityColor = tk.priority === "high" ? { bg: "#FCEBEB", text: "#791F1F" }
                    : tk.priority === "medium" ? { bg: "#FAEEDA", text: "#633806" }
                    : { bg: "#F1EFE8", text: "#444441" };
                  return (
                    <div key={tk.id} style={{ border: `1px solid ${C.hairline}`, borderRadius: 10, padding: "14px 18px", marginBottom: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                            <span style={{ fontSize: 9, fontFamily: "DM Mono,monospace", color: C.muted }}>{tk.id}</span>
                            <span style={{ fontSize: 9, fontFamily: "DM Mono,monospace", color: C.coral, textTransform: "uppercase" }}>{tk.country}</span>
                          </div>
                          <p style={{ fontSize: 13, fontWeight: 500, color: C.ink, marginBottom: 3 }}>{tk.subject}</p>
                          <p style={{ fontSize: 11, color: C.muted }}>{tk.from} · {tk.dept} · {tk.date}</p>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
                          <span style={{ fontSize: 10, fontWeight: 500, borderRadius: 32, padding: "2px 10px", fontFamily: "DM Mono,monospace", background: statusColor.bg, color: statusColor.text }}>
                            {tk.status === "open" ? t.open : tk.status === "pending" ? t.pending : t.resolved}
                          </span>
                          <span style={{ fontSize: 10, borderRadius: 32, padding: "2px 10px", fontFamily: "DM Mono,monospace", background: priorityColor.bg, color: priorityColor.text }}>
                            {tk.priority === "high" ? t.high : tk.priority === "medium" ? t.medium : t.low}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              // ── Knowledge base view ────────────────────────────────────────
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>

                {/* Search bar */}
                <div style={{ padding: "18px 28px 0", borderBottom: `1px solid ${C.hairline}` }}>
                  <div style={{ position: "relative", marginBottom: 18 }}>
                    <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: C.muted, fontSize: 14, pointerEvents: "none" }}>🔍</span>
                    <input type="text" placeholder={t.searchPlaceholder} value={searchQuery}
                      onChange={e => { setSearchQuery(e.target.value); setActiveCategory(null); setExpandedFaqId(null); }}
                      style={{ width: "100%", padding: "10px 36px 10px 38px", border: `1px solid ${C.hairline}`, borderRadius: 8, fontSize: 13, color: C.ink }} />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery("")} style={{ position: "absolute", right: 11, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: C.muted, fontSize: 18, lineHeight: 1 }}>×</button>
                    )}
                  </div>
                </div>

                <div style={{ padding: "22px 28px" }}>
                  <h2 style={{ fontSize: 18, fontFamily: "Syne,sans-serif", fontWeight: 600, color: C.primary, marginBottom: 16, letterSpacing: "-0.3px" }}>
                    {searchQuery.length > 1
                      ? `${searchResults.length} result${searchResults.length !== 1 ? "s" : ""} for "${searchQuery}"`
                      : activeCategory || "Popular Questions"}
                  </h2>

                  {/* Empty search state */}
                  {searchQuery.length > 1 && searchResults.length === 0 && (
                    <div style={{ padding: "28px", textAlign: "center", background: C.softStone, borderRadius: 12, marginBottom: 24 }}>
                      <p style={{ color: C.bodyMuted, fontSize: 13 }}>{t.noResults} "{searchQuery}"</p>
                    </div>
                  )}

                  {/* FAQ accordion list */}
                  {displayFAQs.map(faq => (
                    <div key={faq.id} style={{ borderBottom: `1px solid ${C.hairline}` }}>
                      <button onClick={() => setExpandedFaqId(expandedFaqId === faq.id ? null : faq.id)} style={{
                        width: "100%", textAlign: "left", padding: "14px 0", background: "none", border: "none",
                        cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14,
                      }}>
                        <div>
                          {/* Category tag — shown when in "All Topics" or search mode */}
                          {(searchQuery.length > 1 || !activeCategory) && (
                            <span style={{ display: "inline-block", fontSize: 9, fontFamily: "DM Mono,monospace", color: C.coral, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 3 }}>
                              {faq.category}
                            </span>
                          )}
                          <p style={{ fontSize: 13, color: C.ink, fontWeight: 500, lineHeight: 1.4 }}>{faq.q}</p>
                        </div>
                        {/* Expand/collapse icon */}
                        <span style={{ color: C.muted, fontSize: 17, transform: expandedFaqId === faq.id ? "rotate(45deg)" : "rotate(0)", transition: "transform 0.2s", flexShrink: 0, marginTop: 2 }}>+</span>
                      </button>
                      {expandedFaqId === faq.id && (
                        <div style={{ paddingBottom: 14, paddingRight: 28 }}>
                          <p style={{ fontSize: 13, color: C.bodyMuted, lineHeight: 1.65 }}>{faq.a}</p>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Ticket escalation fallback */}
                  <div style={{ background: C.softStone, borderRadius: 14, padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginTop: 24 }}>
                    <p style={{ fontSize: 13, color: C.ink }}>{t.noAnswer}</p>
                    <button onClick={() => setShowTicket(true)} style={{ background: C.primary, color: "#fff", border: "none", borderRadius: 32, padding: "9px 16px", fontSize: 12, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap" }}>
                      {t.submitTicket}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
      {showTicket && <TicketModal t={t} ticket={ticket} setTicket={setTicket} ticketSent={ticketSent} onSubmit={submitTicket} onClose={() => setShowTicket(false)} />}
    </>
  );

  return null;
}
