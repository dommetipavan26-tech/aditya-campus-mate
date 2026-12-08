# Aditya Mate — Campus Connect Sync (Path-2 Extension)

Connects your active browser session on **Aditya University Campus Connect** (`https://info.aec.edu.in/aus/`) to the **Aditya Mate** web app — **without sharing passwords, bypassing Cloudflare Turnstile, or touching fees/sensitive personal IDs**.

## Privacy & Safety Guarantees
- Never runs on `default.aspx` (login) and never reads passwords or session cookies.
- Strictly excludes Aadhaar, bank account numbers, ration card, mobile/phone numbers, parent/guardian details, fee receipts, and payment pages.
- Everything stays in your browser (`chrome.storage.local` + app `localStorage`) — no third-party server ever receives student data.

## Install on Desktop Chrome / Edge (or Kiwi / Edge Canary Android)
1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn ON **Developer mode** (top-right).
3. Click **Load unpacked** and select this `extension` folder:
   `C:\Users\pavan\.gemini\antigravity\scratch\aditya-campus-mate\extension`

## Sync Real Data (Desktop)
1. Sign into `https://info.aec.edu.in/aus/default.aspx` in your browser as usual (solving Cloudflare Turnstile yourself).
2. Once logged into `StudentMaster.aspx`, either:
   - Click the floating **"Sync to Aditya Mate"** button in the bottom-right corner, **OR**
   - Click the **Aditya Mate Sync** toolbar icon → **"Sync Live Data & Open App"**.
3. Your live timetable, attendance, internal marks, past grade cards/CGPA, academic calendar, registered syllabus, hall tickets, and backlogs load straight into `https://dommetipavan26-tech.github.io/aditya-campus-mate/` (or `http://localhost:5173/` when switching target in the popup).

## Multi-Day Mobile Testing Workflow
- **Direct on Android:** Kiwi Browser or Edge Canary supports Chrome MV3 extensions natively.
- **Any Android / iPhone Browser (Safari / Chrome):**
  1. Sync once in PC Chrome and click **Download .json** in the extension popup.
  2. Transfer that `.adityamate.json` file to your phone.
  3. Open **Aditya Mate** on mobile → **Add to Home screen** for full-screen mobile app feel → **More → Live Sync & Parser Sandbox → Import .json File**.
  4. Your synced data persists offline inside phone browser storage across reloads for multi-day testing!
