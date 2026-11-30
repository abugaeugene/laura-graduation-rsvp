/**
 * Laura Moraa · Graduation RSVP → Google Sheet
 *
 * SETUP (one time):
 * 1. Open the Google Sheet → Extensions → Apps Script
 * 2. Delete anything in Code.gs and paste this whole file. Save.
 * 3. Deploy → New deployment → ⚙ Select type: "Web app"
 *      Execute as:       Me
 *      Who has access:   Anyone
 *    → Deploy → Authorize access → copy the Web app URL (ends in /exec)
 * 4. Paste that URL into config.js (SCRIPT_URL) in the website.
 *
 * If you edit this script later: Deploy → Manage deployments → ✏️ Edit →
 * Version: "New version" → Deploy  (the URL stays the same).
 */

const SHEET_NAME = "RSVPs";
const HEADERS = ["Timestamp", "Name", "Attending", "Guests", "Phone", "Message", "Device"];

// Optional: put an email here to get notified of each RSVP, e.g. "you@gmail.com"
const NOTIFY_EMAIL = "";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = (e && e.parameter) || {};
    const name = clean_(p.name, 80);
    if (!name) return json_({ ok: false, error: "Name is required" });

    const sheet = getSheet_();
    const row = [
      new Date(),
      name,
      clean_(p.attending, 10) || "Yes",
      Number(p.guests) || 0,
      clean_(p.phone, 20),
      clean_(p.message, 500),
      clean_(p.userAgent, 120),
    ];
    sheet.appendRow(row);

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(
        NOTIFY_EMAIL,
        `New RSVP: ${name} (${row[2]})`,
        `${name} replied "${row[2]}" for ${row[3]} guest(s).\nPhone: ${row[4] || "-"}\nNote: ${row[5] || "-"}`
      );
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Visit the /exec URL in a browser to check it's live
function doGet() {
  const sheet = getSheet_();
  const rows = Math.max(sheet.getLastRow() - 1, 0);
  return json_({ ok: true, message: "RSVP endpoint is live", responses: rows });
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight("bold").setBackground("#cfe6fb").setFontColor("#1d3557");
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 160);
    sheet.setColumnWidth(2, 200);
    sheet.setColumnWidth(6, 320);
  }
  return sheet;
}

function clean_(v, max) {
  if (v === undefined || v === null) return "";
  let s = String(v).trim().slice(0, max);
  // stop spreadsheet formula injection (=, +, -, @)
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
