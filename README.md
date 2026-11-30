# Laura Moraa · Graduation RSVP

RSVP site for Laura Moraa's graduation celebration — Bachelor of Laws (LLB) Honours.
Golden Tulip Westlands · 3:30 PM – 8:30 PM.

Plain HTML/CSS/JS — no build step. Hosted on Netlify.

## Files
- `index.html` — page
- `styles.css` — baby/light-blue theme, torn-paper cutouts, disco balls, glitter stars, animations
- `script.js` — torn edges, falling stars, reveal-on-scroll, countdown, RSVP form
- `config.js` — **the only file you need to edit**: Apps Script URL + event date
- `google-apps-script/Code.gs` — paste into the Google Sheet's Apps Script editor
- `assets/` — cutouts lifted from the inspiration images

## Connect RSVPs to Google Sheets
1. Open the sheet → **Extensions → Apps Script**, paste `google-apps-script/Code.gs`, save.
2. **Deploy → New deployment → Web app** · Execute as **Me** · Access **Anyone** → Deploy → authorize.
3. Copy the `/exec` URL into `config.js` → `SCRIPT_URL`, commit & push. Netlify redeploys automatically.

RSVPs land in a tab called **RSVPs** (Timestamp, Name, Attending, Number of Guests, Note for Laura) plus a **Summary** tab with live totals.

## Local preview
```bash
python3 -m http.server 8080   # then open http://localhost:8080
```
