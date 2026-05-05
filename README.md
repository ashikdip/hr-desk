# HR Self-Service Information Desk

A conversational, AI-powered HR helpdesk for organizations operating in **Bangladesh** and **Finland**. Built as a standalone React single-page application.

Live demo: [Run on Claude.ai](https://claude.ai) by pasting `src/HRDesk.jsx` into a new artifact.

---

## What it does

| User | Experience |
|---|---|
| **Employee** | Chat with an AI HR assistant that knows their profile (leave balance, payday, manager). Ask about HR policy, payroll, IT support, or submit a ticket. |
| **HR Staff** | View a ticket queue with status and priority filters. Browse and search the full HR knowledge base across both countries. |

---

## Login flow (3 steps)

```
Step 1: Select country  →  Bangladesh 🇧🇩  or  Finland 🇫🇮
Step 2: Select role     →  Employee  or  HR Staff
Step 3: Sign in         →  Username + Password
```

### Demo credentials

| Role | Username | Password |
|---|---|---|
| Employee | `employee01` | `Emp@2026` |
| HR Staff | `hrstaff01` | `HR@2026` |

---

## Workflow

### Employee journey
```
Login → Profile loads → Browse/search FAQ or ask AI chat
      → AI answers using profile data + labor law context
      → Unresolved? Submit ticket → HR receives in queue
```

### HR staff workflow
```
Login → Ticket queue → Triage (priority + status)
      → Research answer in Knowledge Base → Reply → Close
      → Recurring question? Add to FAQ knowledge base
```

### Content routing (how a query gets answered)
```
User query
    │
    ├─ Match in static FAQ?
    │       ├─ Yes → Serve answer with law citation (BD Labour Act / Vuosilomalaki)
    │       └─ No  → AI fallback (Anthropic API, country-scoped system prompt)
    │
    └─ Resolved?
            ├─ Yes → Done
            └─ No  → Submit ticket to HR queue
```

---

## Tech stack

| Layer | Technology |
|---|---|
| UI framework | React 18 (functional components, hooks) |
| State management | `useState`, `useRef`, `useEffect` — no external store |
| AI backend | [Anthropic Messages API](https://docs.anthropic.com/en/api) — `claude-sonnet-4-20250514` |
| Styling | Inline styles + single injected `<style>` tag (no CSS framework) |
| Fonts | Google Fonts: Syne, Figtree, DM Mono |
| Build tool | Vite + `@vitejs/plugin-react` |
| Language | JavaScript (JSX) |

### Design system
Follows the **Cohere design spec**: deep green `#003c33` navigation, white canvas, soft stone surfaces, coral `#ff7759` accent, hairline borders. Typography: Syne for display, Figtree for body, DM Mono for labels and code.

---

## Features

- **3-step login flow** — country selection → role selection → credential login
- **Bilingual UI** — English and Finnish, toggle persists across screens
- **Conversational AI chat** (employee) — full conversation history sent per call; AI is context-aware of employee profile data
- **Quick-action buttons** — 6 pre-loaded HR questions auto-sent into chat
- **Leave balance widget** — annual and sick day totals visible in sidebar
- **HR ticket queue** — mock tickets with status (open/pending/resolved) and priority (high/medium/low) color badges
- **Knowledge base** — FAQ accordion with full-text search, category filter, and country switcher
- **Ticket submission modal** — name + message required; 3-second success state then auto-close
- **Country switcher** — HR staff can flip between BD/FI content without logging out
- **IT support FAQ** — covers helpdesk contact, equipment replacement, VPN issues

---

## Knowledge base coverage

### Bangladesh (BD)
- Leave Policy (Bangladesh Labour Act 2006)
- Payroll & Salary
- Employment Contract
- Resignation & Offboarding
- IT Support

### Finland (FI)
- Leave Policy (Vuosilomalaki 162/2005)
- Salary & Benefits (TES, TyEL, verokortti)
- Employment Contract (Employment Contracts Act)
- Work Permits (Migri)
- IT Support

---

## Project structure

```
hr-desk/
├── src/
│   └── HRDesk.jsx       # Main component (single-file app)
├── public/
│   └── index.html
├── package.json
├── vite.config.js
└── README.md
```

### Key sections inside `HRDesk.jsx`

| Section | Purpose |
|---|---|
| `GLOBAL_CSS` | Font imports and base reset |
| `C` | Color palette constant |
| `CREDENTIALS` | Demo login credentials |
| `EMPLOYEE_PROFILE` | Mock profile data injected into AI system prompt |
| `HR_PROFILE` | Mock HR staff profile |
| `QUICK_QUESTIONS` | Sidebar shortcut buttons |
| `MOCK_TICKETS` | Sample ticket queue data |
| `FAQ` | Static HR knowledge base (BD + FI) |
| `T` | EN/FI translation strings |
| `buildSystemPrompt()` | Constructs Anthropic API system prompt with profile data |
| `LangToggle` | Shared EN/FI pill toggle component |
| `Nav` | Shared top navigation bar |
| `TicketModal` | Shared ticket submission modal |
| `HRDesk` (default) | Main app — state, screens, routing logic |

---

## Setup

```bash
# Clone
git clone https://github.com/YOUR_USERNAME/hr-desk.git
cd hr-desk

# Install
npm install

# Run
npm run dev
```

The app calls the Anthropic API directly from the browser. For production, proxy the API call through a backend to keep your API key private.

---

## Extending

**Add FAQ entries:** Edit the `FAQ` object in `HRDesk.jsx`. Each entry needs `id`, `q` (question), and `a` (answer).

**Add a country:** Add a new key to `EMPLOYEE_PROFILE`, `HR_PROFILE`, and `FAQ`. Add a card in the country selection screen.

**Replace mock data with live APIs:** Swap `EMPLOYEE_PROFILE`, `HR_PROFILE`, and `MOCK_TICKETS` with `useEffect` fetches from your HRIS/ERP and ticketing system on login.

**Add real auth:** Replace `CREDENTIALS` and `handleLogin()` with an OAuth/SSO flow (Azure AD, Google Workspace, Okta).
