/**
 * Laura Moraa · Graduation RSVP → Google Sheet
 *
 * SETUP (one time):
 * 1. Open the Google Sheet → Extensions → Apps Script
 * 2. Delete everything in Code.gs, paste this whole file, click Save.
 * 3. Deploy → New deployment → ⚙ "Web app"
 *      Execute as:      Me
 *      Who has access:  Anyone
 *    → Deploy → Authorize access → copy the Web app URL (ends in /exec)
 *
 * UPDATING an existing deployment (keeps the same URL):
 *    Deploy → Manage deployments → ✏️ Edit → Version: "New version" → Deploy
 *
 * Tabs it creates:
 *   RSVPs   – one row per reply
 *   Summary – live totals (attending, declined, total guests)
 */

const RSVP_SHEET = "RSVPs";
const SUMMARY_SHEET = "Summary";
const HEADERS = ["Timestamp", "Name", "Attending", "Number of Guests", "Note for Laura"];

// Optional: an email address to be notified of each RSVP, e.g. "you@gmail.com"
const NOTIFY_EMAIL = "";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return json_({ ok: true }); // spam trap filled → ignore quietly

    const name = clean_(p.name, 80);
    if (!name) return json_({ ok: false, error: "Name is required" });

    const attending = p.attending === "No" ? "No" : "Yes";
    const guests = attending === "Yes" ? Math.min(Math.max(parseInt(p.guests, 10) || 1, 1), 6) : 0;
    const note = clean_(p.message, 500);

    const sheet = getRsvpSheet_();
    sheet.appendRow([new Date(), name, attending, guests, note]);

    const row = sheet.getLastRow();
    sheet.getRange(row, 1).setNumberFormat("ddd d mmm yyyy, h:mm am/pm");
    sheet.getRange(row, 3).setBackground(attending === "Yes" ? "#dff3e4" : "#fde4e7");

    ensureSummary_();

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail(
        NOTIFY_EMAIL,
        `RSVP: ${name} — ${attending === "Yes" ? `attending (${guests})` : "not attending"}`,
        `${name} replied "${attending}"${attending === "Yes" ? ` for ${guests} guest(s)` : ""}.\n\nNote: ${note || "-"}`
      );
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Open the /exec URL in a browser to confirm it's live
function doGet() {
  const sheet = getRsvpSheet_();
  ensureSummary_();
  return json_({ ok: true, message: "RSVP endpoint is live", responses: Math.max(sheet.getLastRow() - 1, 0) });
}

/** Run this once from the editor (▶ Run → setup) to build both tabs straight away. */
function setup() {
  getRsvpSheet_();
  ensureSummary_();
}

function getRsvpSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(RSVP_SHEET);
  if (!sheet) sheet = ss.insertSheet(RSVP_SHEET, 0);

  // write / refresh the header row every time so old headers get updated
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight("bold").setBackground("#cfe6fb").setFontColor("#1d3557")
    .setVerticalAlignment("middle");
  const extra = sheet.getMaxColumns() - HEADERS.length; // clear headers left over from older versions
  if (extra > 0) sheet.getRange(1, HEADERS.length + 1, 1, extra).clearContent().setBackground(null);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 32);
  sheet.setColumnWidth(1, 190);
  sheet.setColumnWidth(2, 220);
  sheet.setColumnWidth(3, 100);
  sheet.setColumnWidth(4, 140);
  sheet.setColumnWidth(5, 360);
  sheet.getRange("C:D").setHorizontalAlignment("center");
  sheet.getRange("E:E").setWrap(true);
  return sheet;
}

function ensureSummary_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SUMMARY_SHEET);
  if (s) return s;
  s = ss.insertSheet(SUMMARY_SHEET);
  const r = `'${RSVP_SHEET}'`;
  s.getRange("A1:B1").setValues([["Laura Moraa · Graduation RSVPs", ""]]).setFontWeight("bold").setFontSize(13).setFontColor("#1d3557");
  s.getRange("A3:B7").setValues([
    ["Total replies", `=COUNTA(${r}!B2:B)`],
    ["Attending (replies)", `=COUNTIF(${r}!C2:C,"Yes")`],
    ["Not attending", `=COUNTIF(${r}!C2:C,"No")`],
    ["Total guests expected", `=SUM(${r}!D2:D)`],
    ["Last reply", `=IF(COUNT(${r}!A2:A)=0,"—",TEXT(MAX(${r}!A2:A),"ddd d mmm, h:mm am/pm"))`],
  ]);
  s.getRange("A3:A7").setFontColor("#4b6182");
  s.getRange("B3:B7").setFontWeight("bold").setHorizontalAlignment("right");
  s.getRange("A6:B6").setBackground("#cfe6fb");
  s.setColumnWidth(1, 200);
  s.setColumnWidth(2, 160);
  return s;
}

function clean_(v, max) {
  if (v === undefined || v === null) return "";
  let s = String(v).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // stop formula injection
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
