# Kizuki (気づき) — Tech Research Curation & LinkedIn Publisher

<p align="center">
  <strong>Autonomous Research Scouting &bull; Top 10 Paper Curation &bull; Executive LinkedIn Publishing &bull; Zero-API Quick Copy Kit</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20%2B-brightgreen.svg" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-19-blue.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-blue.svg" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Gemini-Google%20GenAI-orange.svg" alt="Gemini Google GenAI" />
  <img src="https://img.shields.io/badge/Vite-8-purple.svg" alt="Vite" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License" />
</p>

---

## ✦ What is Kizuki?

**Kizuki** (Japanese: **気づき**, meaning *“breakthrough insight, realization, or keen observation”*) is an AI-powered research curation and publishing platform built for engineering executives, CTOs, Principal Architects, and tech leaders.

Instead of spending hours manually reading preprints, security advisories, and industry reports, Kizuki dispatches parallel **Gemini AI Scouts** with live **Google Search Grounding** across 29+ authoritative websites. It sifts through the noise, extracts the **definitive Top 10 breakthrough publications**, drafts a publication-ready **LinkedIn companion feed post** and **Pulse long-form article**, and gives you a human-in-the-loop preview with a **Zero-API Quick Copy Kit** or direct LinkedIn OAuth 2.0 scheduling.

---

## 🚀 Key Features

### 1. Parallel Research Scouts with Live Google Search Grounding
- **Scout Agent 1 (`net_sec_scout`)**: Scours computer networking, zero-day vulnerabilities, active exploit disclosures, and empirical corporate data breaches.
- **Scout Agent 2 (`ai_quantum_scout`)**: Scours frontier machine learning, open-weights LLMs, AI safety/jailbreaks, and quantum computing milestones.
- **Search Grounding**: Every paper title, author group, venue, and URL is verified against live Google Search results—never hallucinated.

### 2. Comprehensive 8-Domain Coverage & 29+ Curated Sources
Kizuki ships pre-configured with 29 high-signal research sources:
- **Networking**: Cloudflare Radar, RIPE Labs, CAIDA, ACM SIGCOMM, IEEE ComSoc.
- **Cybersecurity & Threat Intel**: Google Threat Intelligence (GTI), Cisco Talos, Microsoft Security, USENIX Security.
- **Hacks & Vulnerabilities**: Google Project Zero, Palo Alto Unit 42, CISA Advisories & KEV, NIST NVD.
- **Data Breaches**: Krebs on Security, The Record Media, Verizon DBIR.
- **Machine Learning**: JMLR (Journal of Machine Learning Research), NeurIPS, ICML, ICLR.
- **Frontier AI**: OpenAI Research, Google DeepMind, Anthropic Research, Meta FAIR.
- **LLM & AI Security**: Hugging Face, EleutherAI, arXiv (cs.CL, cs.AI, cs.CR), OWASP GenAI, DeepMind Security.
- **Quantum Computing**: Nature Physics, Quantum Science & Technology (QST), Physical Review Letters.

### 3. Dynamic Research Sources Manager
- **Custom Website Addition**: Add your own favorite research blogs, RSS portals, or security sites directly in the UI.
- **One-Click Enable / Pause**: Toggle individual sources on or off before running research.
- **Topic Coverage Meters**: Visual dashboard displaying active vs. total websites per category.
- **Source Prioritization**: Active sources are dynamically formatted and injected directly into Gemini's search instructions.

### 4. Zero-API Quick Copy Kit (No LinkedIn API Key Required)
Post seamlessly to LinkedIn with zero setup:
- **Copy Feed Post with Unicode Bold Hook**: Automatically converts the opening line to Unicode Mathematical Sans-Serif Bold (`𝗕𝗼𝗹𝗱 𝗛𝗼𝗼𝗸`), rendering native bold text in LinkedIn feeds (where standard Markdown `**` is stripped).
- **Copy Rich Article (HTML)**: Copies semantic formatted HTML directly to your clipboard. Paste into LinkedIn's Article / Pulse Editor with headings (`H1`/`H2`), bold points, and clickable source links intact. Includes a `.md` download option.
- **Download 16:9 Cover Image**: Saves the selected high-resolution editorial cover image (`kizuki-cover.jpg`) to attach to your post.
- **1st Comment Links Helper**: Copies all 10 verified paper citations and URLs so you can keep outbound links out of the main post body to maximize algorithmic feed reach.
- **Direct Shortcuts**: Instant buttons to open LinkedIn's feed share dialog and new article editor.

### 5. Automated Top 10 Curator & Executive Drafter
- Evaluates papers based on technical novelty, venue rigor, and strategic impact for engineering leadership.
- Generates a **hook-optimized feed post** (under 1,800 characters) and a **Pulse long-form article** complete with executive takeaways, closing reflection, discussion prompt, and technical hashtags.
- Supports editorial tone selection: *Executive CTO*, *Principal Systems Architect*, or *Board-ready Strategist*.

### 6. Human-in-the-Loop Review & Direct LinkedIn OAuth
- Review side-by-side feed and article previews with Desktop/Mobile toggles.
- Request AI revisions with freeform feedback (e.g., *"Make it more critical of test-time compute scaling"*).
- Connect LinkedIn via OAuth 2.0 (`w_member_social`) for one-click publishing or background scheduling at optimal engagement windows (e.g., Tuesday 08:30 AM).

---

## 🛠 Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Vite, Lucide Icons.
- **Backend**: Node.js, Express, TypeScript (`tsx`).
- **AI Engine**: `@google/genai` (Google Gen AI SDK) using `gemini-2.5-flash` / `gemini-helium` with Google Search Grounding tool.
- **Streaming**: Server-Sent Events (SSE) for real-time multi-agent node execution progress.
- **Storage**: Persistent JSON datastore (`data/store.json`) for runs, scheduled posts, and custom research sources.

---

## 📦 Getting Started

### Prerequisites
- Node.js 20+ installed
- A Google Gemini API key ([Google AI Studio](https://aistudio.google.com/))

### 1. Clone & Install

```bash
git clone https://github.com/itbrahmastra/kizuki.git
cd kizuki
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` and provide your Gemini API key:

```env
# Required: Google Gemini API Key
GEMINI_API_KEY=your_gemini_api_key_here

# Port
PORT=3000

# Optional: LinkedIn OAuth 2.0 (Only needed if using direct API publishing)
LINKEDIN_CLIENT_ID=your_linkedin_client_id
LINKEDIN_CLIENT_SECRET=your_linkedin_client_secret
LINKEDIN_REDIRECT_URI=http://localhost:3000/api/auth/linkedin/callback
SESSION_SECRET=your_secure_random_session_secret
```

> **Note:** If you do not have a LinkedIn Developer API Key, you do **not** need to configure LinkedIn credentials! You can use the built-in **Quick Copy Kit** to copy formatted posts and rich articles directly into LinkedIn with 1 click.

### 3. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📖 How to Use

### 1. Running a Research Scouting Cycle
1. Navigate to **Run & Preview**.
2. Select your **Research window**:
   - `past 24 hours (1 day)` *(breaking disclosures & news)*
   - `past 7 days` *(weekly digest)*
   - `past 30 days`, `past 90 days`, `past 6 months`, or `past 12 months`
3. Choose your **Editorial voice** (*Executive CTO*, *Principal Systems Architect*, or *Board-ready Strategist*).
4. *(Optional)* Click one of the **Quick sources** tags (e.g., `Hacks & Zero-Days`, `Data Breaches`, `ML & LLMs`, `Frontier AI Labs`, or `Networking`) or type a custom focus prompt.
5. Click **Scout Top 10 Papers**.
6. Watch the real-time agent pipeline execute:
   - Parallel searches by `net_sec_scout` and `ai_quantum_scout`
   - Merge & deduplication by `join_scouts`
   - Ranking by `top10_curator`
   - Feed post & Pulse drafting by `linkedin_drafter`
   - Preview generation

### 2. Reviewing & Exporting (Zero-API Workflow)
Once the preview appears:
1. Use the **Quick Copy for LinkedIn** panel on the right sidebar:
   - Click **1. Copy Feed Post** (with `Bold first line hook` enabled).
   - Go to LinkedIn and paste into the post creator.
   - Click **3. Download Cover Image** and attach `kizuki-cover.jpg`.
   - Click **4. Copy Links for 1st Comment** and paste as your first comment under the post.
2. For long-form articles:
   - Click **2. Copy Rich Article (HTML)**.
   - Open LinkedIn Pulse (`linkedin.com/pulse/new/`) and paste directly into the editor. Headings, bullet lists, and source links will paste formatted.

### 3. Managing Sources
1. Click the **Sources** tab in the top navigation bar.
2. View all 29 preconfigured sources grouped by topic with active counts.
3. Click **Add Website** to configure any new publication, blog, or research tracker.
4. Toggle any website between **Enabled** and **Paused**, or click **Reset Defaults** at any time.

---

## 📜 Available NPM Scripts

- `npm run dev` — Starts the combined Vite frontend and Express server in development mode.
- `npm run lint` — Typechecks the entire TypeScript codebase (`tsc --noEmit`).
- `npm run build` — Compiles and bundles production frontend assets with Vite.
- `npm run start` — Runs the production server with Node.js.
- `npm run clean` — Removes `dist/` and build artifacts.

---

## 🔒 Security & Privacy

- **No Data Leakage**: Your Gemini API key is kept server-side and never exposed to the client browser.
- **URL Sanitization**: All grounded paper links and external sources are validated and sanitized to strictly allow only `http:` and `https:` protocols.
- **Safe HTML Escaping**: Exported article HTML properly escapes HTML entities to prevent injection.

---

## 📄 License

MIT &copy; [itbrahmastra](https://github.com/itbrahmastra)
