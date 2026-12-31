# Kizuki (気づき) — Tech Research Curation, LinkedIn Publisher & Autonomous Podcast Studio

<p align="center">
  <strong>Autonomous Research Scouting &bull; Top 10 Paper Curation &bull; Multi-Post LinkedIn Copy Kit &bull; 2-Host Deep-Dive Tech Podcasts</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20%2B-brightgreen.svg" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-19-blue.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-blue.svg" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Gemini-3.8%20Flash-orange.svg" alt="Gemini 3.8 Flash" />
  <img src="https://img.shields.io/badge/Kokoro-Local%20TTS%20(ONNX)-green.svg" alt="Kokoro Local TTS" />
  <img src="https://img.shields.io/badge/Edge--TTS-Neural-cyan.svg" alt="Edge TTS" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License" />
</p>

---

## ✦ What is Kizuki?

**Kizuki** (Japanese: **気づき**, meaning *“breakthrough insight, realization, or keen observation”*) is an autonomous technology intelligence, curation, and publishing platform designed for engineering leaders, CTOs, Principal Architects, tech founders, and researchers.

Instead of spending hours sifting through preprints, security advisories, and industry disclosures, Kizuki:
1. Dispatches parallel **Gemini 3.8 Flash Scouts** with live **Google Search Grounding** across 29+ authoritative websites.
2. Synthesizes and ranks the **definitive Top 10 breakthrough publications** across 8 critical domains.
3. Generates a **publication-ready suite of 11 distinct LinkedIn posts** (a master executive roundup + 10 standalone paper spotlight posts) and a long-form **Pulse article**.
4. Turns your curated research into an **autonomous 2-host audio debate podcast** using **Kokoro (100% local ONNX)** or **Microsoft Edge TTS**, complete with natural conversational friction, emotional inflection, and an interactive synchronized transcript!

---

## 🚀 Key Features

### 1. 🎙️ Two-Host Tech Debate Podcast Studio (Kokoro & Edge-TTS)
Turn your research briefings into broadcast-grade podcast debates:
- **Two Distinct Host Personas:**
  - **Alex (Systems Architect & CTO):** Pragmatic, experienced, and skeptical of hype. Focused on production latency SLOs, memory bandwidth, hardware costs, and real-world failure modes.
  - **Sam (Research Scientist):** Passionate and deeply technical. Defends novel algorithmic leaps, mathematical proofs, benchmarks, and architectural elegance.
- **Natural Human Conversational Pacing & Vocal Friction:**
  - Includes authentic acoustic punctuation: hesitations (`...`), breathless interjections (`—`), and natural reactions (*"Wait, hold on...", "Exactly.", "Right, but look at the trade-off here."*).
  - **Emotionally Tagged Turns:** Each turn is modulated with emotion tags (`skeptical`, `excited`, `thoughtful`, `urgent`, `astonished`) and pacing (`fast`, `normal`, `slow`).
  - **Dynamic Rhythm-Responsive Pauses via FFmpeg:** Automatically drops inter-speaker pauses to 0.08s for snappy interruptions/agreements and extends pauses to 0.40s after surprising revelations or questions.
- **Per-Topic Deep-Dive Episodes:**
  - Create dedicated **8–12 minute deep-dive episodes** focused 100% on a specific subject:
    - 🧠 **Machine Learning & LLMs**
    - 🛡️ **Cybersecurity, Hacks & Zero-Days**
    - 🌐 **Networking & Cloud Infrastructure**
    - ⚛️ **Quantum Computing & PQC**
    - ⚠️ **Data Breaches & Threat Forensics**
    - 🌟 **All Topics (Executive Roundup)**
- **Dual Voice Synthesis Engines:**
  - **Kokoro (100% Local ONNX Inference):** Generates speech locally on your machine with zero cloud data transfer.
  - **Microsoft Edge TTS:** High-speed cloud neural voices with broadcast clarity.
- **Interactive Synchronized Transcript:**
  - Highlights speaker turns as the audio plays.
  - **Click any line or timestamp to instantly seek the audio player to that exact second!**
- **Podcast Show Notes Generator:** Ready-to-copy Markdown show notes with timestamps, key takeaways, and paper links for Spotify, Apple Podcasts, or Substack.

### 2. 📝 Ready-to-Post LinkedIn Publications Kit
- **11 Standalone Posts per Run:**
  - **Post 1 (Master Roundup Post):** Executive convergence synthesis covering all breakthrough domains with character count.
  - **Posts 2–11 (Paper Spotlight Posts):** Standalone publication posts for each paper with domain tags, bold hook, key technical methodology, systems takeaway, citation link, and domain hashtags.
- **Interactive LinkedIn Card Preview on Every Post:**
  - Toggle between **`Preview`** (renders a realistic LinkedIn feed post card with author avatar, headline, formatted text, link attachment preview card, and reaction bar) and **`Text`** (clean copyable text block).
- **Zero-API Quick Copy:** Click **Copy Post** on any card to copy directly to your clipboard.
- **No Manual Sign-Offs:** Posts are formatted cleanly without author sign-off signatures so they read natively from your account.
- **LinkedIn 1st Comment Source Pack:** Copies all 10 verified paper links formatted for LinkedIn's first comment to keep external links out of the main post body and maximize algorithmic reach.

### 3. 🔍 Parallel Research Scouts with Live Google Search Grounding
- **Scout Agent 1 (`net_sec_scout`):** Gathers live intelligence on networking, zero-day vulnerabilities, active exploit disclosures, and empirical corporate data breaches.
- **Scout Agent 2 (`ai_quantum_scout`):** Gathers live intelligence on frontier machine learning, open-weights LLMs, AI safety/jailbreaks, and quantum computing.
- **Search Grounding:** Every paper title, author group, venue, and URL is verified against live Google Search results—never fabricated.
- **Resilience:** Built-in exponential backoff retries (handling 429/503 rate limits), SSE keep-alive heartbeats, and client disconnect guards.

### 4. 🌐 Curated 11-Domain Coverage & 67 Authoritative Sources
Ships pre-configured with 67 peer-reviewed and specialized intelligence sources:
- **Networking:** Cloudflare Radar, RIPE Labs, CAIDA, ACM SIGCOMM, IEEE ComSoc, APNIC Blog, CNCF.
- **Cybersecurity & Threat Intel:** Google GTI, Cisco Talos, Microsoft Security, USENIX Security, The DFIR Report, Check Point Research, Google Security Blog, Securelist (Kaspersky GReAT), Dark Reading.
- **Hacks & Vulnerabilities:** Google Project Zero, Palo Alto Unit 42, CISA Advisories & KEV, NIST NVD, PortSwigger Research, SANS Internet Storm Center (ISC).
- **Data Breaches & Forensics:** Krebs on Security, The Record Media, Verizon DBIR, BleepingComputer, Troy Hunt (Have I Been Pwned).
- **Privacy & Digital Rights:** EFF Deeplinks, The Citizen Lab, Schneier on Security, The Tor Project Blog.
- **Distributed Systems & IT Architecture:** ACM Queue, USENIX ;login:, AWS Architecture Blog, Netflix Technology Blog.
- **Machine Learning & Systems:** JMLR, NeurIPS, ICML, ICLR, Microsoft Research.
- **Frontier AI & LLMs:** OpenAI Research, Google DeepMind, Anthropic Research, Meta FAIR, Google Research, MIT Technology Review.
- **Robotics & Autonomous Systems:** Science Robotics, IEEE RA-L, CoRL (Robot Learning), RSS, Berkeley AI Research (BAIR).
- **LLM & AI Security:** Hugging Face, EleutherAI, arXiv (cs.CL, cs.AI, cs.CR), OWASP GenAI, DeepMind Security, Simon Willison Research.
- **Quantum Computing & Deep Tech:** Nature Physics, Quantum Science & Technology (QST), Physical Review Letters, Quanta Magazine, IEEE Spectrum, PRX Quantum, Quantum Journal, npj Quantum Information.
- **Medical & Healthcare AI:** Nature Medicine, Journal of Medical Internet Research (JMIR), NEJM AI, The Lancet Digital Health, Nature Biotechnology.

### 5. ⚙️ In-UI System Settings & Model Management
- **No File Editing Required:** Configure API keys, model assignments, and hosting URLs directly inside the new **Settings** UI tab.
- **Defaulted to Gemini 3.8 Flash:** Fast, state-of-the-art reasoning defaulted across Scouts, Curator, and Drafter.
- **Connection Test:** One-click "Test Connection" button validates your API key and model selection immediately.
- **Safe Persistence:** Stored safely in `data/settings.json` with sensitive values masked in the UI.

### 6. 🔎 Live Search & Filtering
- **Top 10 Papers View:** Filter by domain and search by paper title, author, venue, or breakthrough keywords. Direct "Copy Post" button on each card.
- **Schedule Queue View:** Search and filter by publication status (`Scheduled`, `Published`, `Ready for Manual Copy`, `Failed`).
- **Research Sources View:** Search websites by name or URL, add custom blogs/portals, and toggle sources on/off.

### 7. 🌓 Dark & Light Mode Toggle
- **Instant Switching:** 1-click Sun/Moon toggle in the header navigation and full theme manager in the **Settings** tab (`Light`, `Dark`, or `System Auto`).
- **Cohesive Dark Palette:** Deep obsidian canvas (`#0B0F17`), midnight blue surface cards (`#131B2E`), high-contrast typography, and dark-adapted inputs, tables, and audio player controls.
- **Persistent:** Saves your preference to `localStorage` automatically.

---

## 💻 Non-Developer Easy Setup Guide

Follow these simple steps to run Kizuki on your computer without writing any code.

### Step 1: Install Node.js & FFmpeg

Kizuki requires **Node.js** (to run the app) and **FFmpeg** (to stitch podcast audio).

- **On macOS (Recommended with Homebrew):**
  Open the **Terminal** app and run:
  ```bash
  brew install node ffmpeg
  ```
- **On Windows:**
  1. Download and install Node.js (version 20 or newer) from [nodejs.org](https://nodejs.org/).
  2. Install FFmpeg using `winget` in Command Prompt / PowerShell:
     ```powershell
     winget install Gyan.FFmpeg
     ```
- **On Linux (Ubuntu/Debian):**
  ```bash
  sudo apt update && sudo apt install -y nodejs npm ffmpeg
  ```

---

### Step 2: Get a Free Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Sign in with your Google account.
3. Click **Get API key** and create a new key.
4. Copy the key (starts with `AIzaSy...`).

---

### Step 3: Download & Install Kizuki

Open your Terminal or Command Prompt and run:

```bash
# 1. Download the code
git clone https://github.com/itbrahmastra/kizuki.git

# 2. Enter the directory
cd kizuki

# 3. Install dependencies
npm install
```

---

### Step 4: Start Kizuki

```bash
npm run dev
```

You will see:
```text
Kizuki (気づき) listening on http://0.0.0.0:3000
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser!

---

### Step 5: Configure Your API Key in the UI (No Code Needed!)

1. In Kizuki, click the **Settings** tab in the top navigation bar.
2. In the **Gemini AI Engine** section, paste your Gemini API key.
3. Click **Test Connection** to make sure it's working.
4. Click **Save Configuration**. That's it!

*(Optional: If you want to connect a LinkedIn Developer App for direct API publishing, enter your Client ID and Secret in Settings. Otherwise, leave it blank and use the Zero-API Quick Copy Kit!)*

---

## 🐳 Running with Docker / Hosting as a Container Pod

You can host Kizuki as a self-contained Docker container or pod on your local machine, home lab, or cloud VM (e.g. Ubuntu). The container includes Node 22, FFmpeg, and native dependencies for Kokoro TTS.

### 1. 1-Click Launch with Docker Compose (Recommended)

```bash
# 1. Clone the repository
git clone https://github.com/itbrahmastra/kizuki.git
cd kizuki

# 2. Build and launch the container in the background
docker compose up -d --build
```

Kizuki will start on **`http://localhost:3000`** (or `http://<YOUR_SERVER_IP>:3000`).

### 2. Opening the Firewall (UFW) on Linux Servers
If you host Kizuki on a Linux server protected with UFW:
```bash
sudo ufw allow 3000/tcp
sudo ufw reload
```

### 3. Standalone Docker Run
```bash
# Build the image
docker build -t kizuki:latest .

# Run with persistent volume for data and podcast audio
docker run -d \
  --name kizuki \
  --restart unless-stopped \
  -p 3000:3000 \
  -v kizuki_data:/app/data \
  kizuki:latest
```

The container automatically persists your settings, saved runs, and generated podcast MP3s in the `kizuki_data` volume across restarts.

---

## 🎧 How to Use

### 1. Scouting Research & Generating Posts
1. Go to **Run & Preview**.
2. Select your timeframe (e.g. `past 24 hours (1 day)` or `past 7 days`).
3. Select an editorial voice (e.g. *Executive CTO* or *Principal Systems Architect*).
4. Click **Scout Top 10 Papers**.
5. Kizuki searches the web in parallel, curates the top 10 breakthrough papers, drafts all publications, and automatically scrolls down to show your results.

### 2. Copying Posts to LinkedIn or Socials
1. Under the preview, click the **All Posts List (11)** tab.
2. You'll see:
   - **Post 1:** Master Roundup Post summarizing all domains.
   - **Posts 2–11:** Standalone posts for each of the 10 papers.
   - **First Comment Pack:** Numbered citation links.
3. Toggle between **Preview** (looks like a LinkedIn feed card) and **Text** on any post.
4. Click **Copy Post** on any card and paste directly into LinkedIn or X!

### 3. Generating a Podcast Debate
1. Click the **Podcast Studio 🎙️** tab in the top navigation (or the shortcut button in the curation banner).
2. Choose your **Episode Scope**:
   - Select **All Topics (Roundup)** for a 4–5 min cross-domain debate.
   - Select a specific topic like **Machine Learning & LLMs** or **Cybersecurity & Hacks** for an in-depth 8–12 min deep-dive.
3. Choose your voice engine:
   - **Kokoro (Local ONNX):** 100% offline, natural and expressive.
   - **Microsoft Edge TTS:** Fast cloud broadcast voices.
4. Click **Generate Podcast Debate**.
5. Listen using the interactive audio player, adjust playback speed (`1x`, `1.25x`, `1.5x`, `2x`), click any line in the transcript to jump around, or click **Download MP3**!

---

## 📜 Available NPM Scripts

- `npm run dev` — Starts the local dev server (Vite + Express).
- `npm run test` — Runs the full Vitest automated test suite.
- `npm run lint` — Typechecks the TypeScript codebase (`tsc --noEmit`).
- `npm run build` — Bundles production assets.
- `npm run start` — Runs the production build with Node.js.

---

## 🔒 Security & Privacy

- **Safe Local Storage:** All settings and sessions are stored in `data/settings.json` and `data/oauth_sessions.json`, which are completely excluded from Git via `.gitignore`.
- **Zero Secret Leaks:** API keys and credentials are never logged, printed, or committed to GitHub.
- **100% Local Voice Inference Option:** Kokoro TTS runs locally on your machine via ONNX without sending audio data to any cloud service.
- **Strict Protocol Sanitization:** All URLs are verified and sanitized before rendering or linking.

---

## 📄 License

MIT &copy; [itbrahmastra](https://github.com/itbrahmastra)
