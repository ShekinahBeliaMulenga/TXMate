import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { OUTCOME_LABELS, describeReport, type AttendanceReport, type ReportSessionRow } from "@/lib/attendance-report";
import { certificateTitle, formatCertificateCode } from "@/lib/attendance-certificate";
import { qrMatrix } from "@/lib/qr-code";
import { cancelledByLabel } from "@/lib/attendance-report-csv";
import { formatReportDay, localClock } from "@/lib/attendance-report-period";
import { loadReportFonts } from "@/lib/pdf-fonts";
import { LOGO_ASPECT, TXMATE_LOGO_BASE64 } from "@/lib/pdf-fonts/logo";

export type ReportIdentity = {
  name: string;
  studentId: string | null;
  programme: string | null;
  university: string | null;
};

export const PDF_SESSION_ROW_LIMIT = 1000;
const PERSON_ROW_LIMIT = 30;

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const TOP = PAGE_HEIGHT - 58;
const BOTTOM = 82;

const INK = rgb(0.13, 0.09, 0.1);
const MUTED = rgb(0.47, 0.44, 0.41);
const RULE = rgb(0.80, 0.77, 0.74);
const HAIRLINE = rgb(0.9, 0.88, 0.86);
const ACCENT = rgb(0.545, 0.102, 0.227); // TXMate crimson #8b1a3a
const DEEP = rgb(0.29, 0.063, 0.141); // TXMate deep maroon #4a1024
const GOLD = rgb(0.831, 0.627, 0.165); // TXMate gold #d4a02a

type Cell = string | { strong: string; rest: string };
type Column = { header: string; width: number; align?: "left" | "right" };

/**
 * Builds the downloadable PDF as a quiet, typographic document: a letterhead, four large figures, a sentence that
 * reads the numbers aloud, a short list of the rest, then the breakdowns and every session.
 */
/**
 * How a report can be checked: its code, the public address of the verify page (no trailing slash) and the full address
 * of this report's own result, which is what the QR code on the first page opens.
 */
export type ReportVerification = { code: string; verifyAddress: string; verifyUrl: string };

const QR_SIZE = 60;

export async function renderAttendanceReportPdf(report: AttendanceReport, identity: ReportIdentity, periodLabel: string, generatedAt: Date = new Date(), verification?: ReportVerification): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const { sans, sansBold, serif } = await loadReportFonts(doc);
  const supported = new Set(sans.getCharacterSet());

  const mate = report.role === "ACADEMIC_MATE";
  const roleTitle = certificateTitle(mate ? "ACADEMIC_MATE" : "STUDENT");
  const printedCode = verification ? formatCertificateCode(verification.code) : null;
  const generatedLabel = `${formatReportDay(generatedAt)}, ${localClock(generatedAt)}`;
  const s = report.summary;

  doc.setTitle(roleTitle);
  doc.setAuthor("TXMate");
  doc.setSubject(`Attendance for ${periodLabel}`);
  doc.setCreator("TXMate");
  if (printedCode) doc.setKeywords([`TXMate verification code ${printedCode}`]);
  doc.setProducer("TXMate");
  doc.setCreationDate(generatedAt);
  doc.setModificationDate(generatedAt);

  /** Keeps only characters the font can draw; accented letters fall back to their plain form. */
  function clean(value: string): string {
    let out = "";
    for (const char of value.normalize("NFC")) {
      const code = char.codePointAt(0) ?? 0;
      if (code < 32) { out += " "; continue; }
      if (supported.has(code)) { out += char; continue; }
      const base = char.normalize("NFD")[0];
      out += base && supported.has(base.codePointAt(0) ?? 0) ? base : "?";
    }
    return out;
  }
  const width = (value: string, font: PDFFont, size: number) => font.widthOfTextAtSize(clean(value), size);
  function fit(value: string, font: PDFFont, size: number, maxWidth: number): string {
    const text = clean(value);
    if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
    let end = text.length;
    while (end > 0 && font.widthOfTextAtSize(`${text.slice(0, end).trimEnd()}...`, size) > maxWidth) end--;
    return `${text.slice(0, end).trimEnd()}...`;
  }
  /** Splits a word that is wider than the line into pieces that each fit, so nothing has to be cut off. */
  function breakWord(word: string, font: PDFFont, size: number, maxWidth: number): string[] {
    const pieces: string[] = [];
    let piece = "";
    for (const char of word) {
      if (piece && font.widthOfTextAtSize(piece + char, size) > maxWidth) { pieces.push(piece); piece = char; } else piece += char;
    }
    if (piece) pieces.push(piece);
    return pieces;
  }
  /** Wraps text to lines. `firstWidth` lets the first line be shorter, for text that follows something else on that line. */
  function wrap(value: string, font: PDFFont, size: number, maxWidth: number, firstWidth = maxWidth): string[] {
    const lines: string[] = [];
    let current = "";
    const limit = () => (lines.length === 0 ? firstWidth : maxWidth);
    for (const word of clean(value).split(/\s+/).filter(Boolean)) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= limit()) { current = next; continue; }
      if (current) { lines.push(current); current = ""; }
      if (font.widthOfTextAtSize(word, size) <= limit()) { current = word; continue; }
      const pieces = breakWord(word, font, size, limit());
      for (let i = 0; i < pieces.length - 1; i++) lines.push(pieces[i]);
      current = pieces[pieces.length - 1] ?? "";
    }
    if (current) lines.push(current);
    return lines;
  }

  let page!: PDFPage;
  let y = 0;
  function put(value: string, x: number, baseline: number, size: number, font: PDFFont, color = INK, maxWidth?: number) {
    page.drawText(maxWidth ? fit(value, font, size, maxWidth) : clean(value), { x, y: baseline, size, font, color });
  }
  function putRight(value: string, right: number, baseline: number, size: number, font: PDFFont, color = INK) {
    page.drawText(clean(value), { x: right - width(value, font, size), y: baseline, size, font, color });
  }
  function rule(at: number, color = HAIRLINE, thickness = 0.5, from = MARGIN, to = MARGIN + CONTENT_WIDTH) {
    page.drawLine({ start: { x: from, y: at }, end: { x: to, y: at }, thickness, color });
  }
  /** Starts a continuation page; the first page draws its own letterhead. */
  function newPage(first = false) {
    page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    if (first) { y = TOP; return; }
    put("TX", MARGIN, TOP - 5, 15, serif, DEEP);
    put("Mate", MARGIN + width("TX", serif, 15), TOP - 5, 15, serif, ACCENT);
    putRight(identity.name || roleTitle, MARGIN + CONTENT_WIDTH, TOP - 3, 8, sans, MUTED);
    rule(TOP - 14, HAIRLINE);
    y = TOP - 44;
  }
  function ensure(height: number): boolean {
    if (y - height >= BOTTOM) return false;
    newPage();
    return true;
  }

  // ---------------------------------------------------------------- letterhead
  newPage(true);
  const logo = await doc.embedPng(Uint8Array.from(Buffer.from(TXMATE_LOGO_BASE64, "base64")));
  const logoHeight = 52;
  const logoWidth = logoHeight * LOGO_ASPECT;
  page.drawImage(logo, { x: MARGIN, y: y - logoHeight + 6, width: logoWidth, height: logoHeight });
  const markX = MARGIN + logoWidth + 12;
  put("TX", markX, y - 22, 30, serif, DEEP);
  put("Mate", markX + width("TX", serif, 30), y - 22, 30, serif, ACCENT);
  put("Your academic companion", markX, y - 38, 8.5, sans, MUTED);
  // With a verification code, the QR code sits at the right edge of the letterhead and the words move to its left.
  const textRight = verification ? MARGIN + CONTENT_WIDTH - QR_SIZE - 12 : MARGIN + CONTENT_WIDTH;
  putRight("Attendance record", textRight, y - 14, 8.5, sans, MUTED);
  if (printedCode && verification) {
    putRight(`Verification code  ${printedCode}`, textRight, y - 28, 8.5, sansBold, DEEP);
    putRight("Scan the code to check this record", textRight, y - 41, 7.5, sans, MUTED);
    const matrix = qrMatrix(verification.verifyUrl);
    const cell = QR_SIZE / matrix.length;
    const left = MARGIN + CONTENT_WIDTH - QR_SIZE;
    const top = y + 8;
    // One rectangle per run of dark cells in a row; the small overlap stops hairline gaps between rows in some viewers.
    matrix.forEach((row, r) => {
      for (let c = 0; c < row.length; c += 1) {
        if (!row[c]) continue;
        let end = c;
        while (end < row.length && row[end]) end += 1;
        page.drawRectangle({ x: left + c * cell, y: top - (r + 1) * cell - 0.1, width: (end - c) * cell, height: cell + 0.2, color: INK });
        c = end;
      }
    });
  }
  y -= verification ? 66 : 58;
  rule(y, HAIRLINE, 0.6);
  page.drawRectangle({ x: MARGIN, y: y - 1.5, width: 44, height: 3, color: GOLD });
  y -= 44;

  put(roleTitle, MARGIN, y, 28, serif, DEEP, CONTENT_WIDTH);
  y -= 24;
  put(identity.name || "Name not set", MARGIN, y, 13, sansBold, ACCENT, CONTENT_WIDTH);
  y -= 30;

  const facts: [string, string][] = [
    ...(identity.studentId ? ([["Student ID", identity.studentId]] as [string, string][]) : []),
    ...(identity.programme ? ([["Programme", identity.programme]] as [string, string][]) : []),
    ...(identity.university ? ([["University", identity.university]] as [string, string][]) : []),
    ["Period", periodLabel],
  ];
  // Two columns of label above value, so long programme names have room and nothing sits in a box.
  const factColumn = (CONTENT_WIDTH - 24) / 2;
  facts.forEach(([label, value], index) => {
    const column = index % 2;
    if (column === 0 && index > 0) y -= 30;
    const x = MARGIN + column * (factColumn + 24);
    put(label, x, y, 7.5, sans, MUTED);
    put(value, x, y - 12, 9.5, sansBold, INK, factColumn);
  });
  y -= 44;

  // --------------------------------------------------------- the four figures
  const figures: [string, string][] = [
    [String(s.completed), "Completed"],
    [s.attendanceRate === null ? "-" : `${s.attendanceRate}%`, "Attendance"],
    [String(s.hoursCompleted), s.hoursCompleted === 1 ? "Hour completed" : "Hours completed"],
    [String(s.total), s.total === 1 ? "Session" : "Sessions"],
  ];
  rule(y, RULE, 0.75);
  const figureWidth = CONTENT_WIDTH / figures.length;
  const figureRoom = figureWidth - 24;
  let figureSize = 34;
  for (const [value] of figures) while (figureSize > 22 && width(value, serif, figureSize) > figureRoom) figureSize -= 1;
  figures.forEach(([value, label], index) => {
    const x = MARGIN + index * figureWidth + (index === 0 ? 0 : 16);
    if (index > 0) page.drawLine({ start: { x: MARGIN + index * figureWidth, y: y - 14 }, end: { x: MARGIN + index * figureWidth, y: y - 78 }, thickness: 0.5, color: HAIRLINE });
    put(value, x, y - 52, figureSize, serif, ACCENT, figureRoom);
    put(label, x, y - 68, 8.5, sans, MUTED, figureRoom);
  });
  y -= 92;
  rule(y, RULE, 0.75);
  y -= 26;

  for (const line of wrap(describeReport(s, report.role, periodLabel), serif, 13, CONTENT_WIDTH)) {
    put(line, MARGIN, y, 13, serif, INK);
    y -= 19;
  }
  y -= 14;

  // ------------------------------------------------------------- the rest, in a list
  const unresolved = s.needsReview + s.noResponse + s.awaiting;
  const items: [string, string][] = [
    [mate ? "Student no-shows" : "No-shows", String(s.noShow)],
    ["Cancelled", s.cancelled > 0 ? `${s.cancelled}  (you ${s.cancelledByYou}, other ${s.cancelledByOther})` : "0"],
    ["Upcoming", String(s.upcoming)],
    ["Awaiting confirmation or review", String(unresolved)],
    ["Courses", String(s.courses)],
    [mate ? "Students" : "Academic Mates", String(s.people)],
    ["Time rescheduled", String(s.rescheduled)],
    ...(mate ? ([["Group sessions", s.averageGroupSize !== null ? `${s.groupSessions ?? 0}  (average ${s.averageGroupSize})` : String(s.groupSessions ?? 0)], ["One-on-one sessions", String(s.oneOnOneSessions ?? 0)]] as [string, string][]) : []),
  ];
  const perColumn = Math.ceil(items.length / 2);
  const listWidth = (CONTENT_WIDTH - 32) / 2;
  const listRow = 20;
  ensure(perColumn * listRow + 40);
  const listTop = y;
  items.forEach(([label, value], index) => {
    const column = Math.floor(index / perColumn);
    const row = index % perColumn;
    const x = MARGIN + column * (listWidth + 32);
    const baseline = listTop - row * listRow - 13;
    put(label, x, baseline, 9, sans, MUTED, listWidth - 90);
    putRight(value, x + listWidth, baseline, 9, sansBold, INK);
    rule(listTop - row * listRow - listRow + 3, HAIRLINE, 0.5, x, x + listWidth);
  });
  y = listTop - perColumn * listRow - 12;

  const note = "Attendance is completed sessions divided by completed plus no-show sessions. Cancelled, upcoming and unresolved sessions are not counted. Times are Zambian time (Africa/Lusaka).";
  for (const line of wrap(note, sans, 7.5, CONTENT_WIDTH)) {
    ensure(11);
    put(line, MARGIN, y, 7.5, sans, MUTED);
    y -= 10.5;
  }
  y -= 22;

  // --------------------------------------------------------------------- tables
  function heading(title: string, aside?: string) {
    ensure(120);
    put(title, MARGIN, y, 16, serif, DEEP);
    if (aside) putRight(aside, MARGIN + CONTENT_WIDTH, y, 8, sans, MUTED);
    y -= 14;
  }

  function table(columns: Column[], rows: Cell[][], title?: string) {
    const headerHeight = 19;
    const rowHeight = 18;
    function headerRow(continued = false) {
      if (continued && title) {
        put(`${title}, continued`, MARGIN, y, 16, serif, DEEP);
        y -= 20;
      }
      let x = MARGIN;
      for (const column of columns) {
        const label = fit(column.header, sansBold, 7.5, column.width - 6);
        put(label, column.align === "right" ? x + column.width - width(label, sansBold, 7.5) : x, y - 12, 7.5, sansBold, MUTED);
        x += column.width;
      }
      rule(y - headerHeight, MUTED, 0.8);
      y -= headerHeight;
    }
    headerRow();
    const LINE = 10.5;
    type Laid = { plain: string[]; strong: string[]; rest: string[]; used: number; sameLine: boolean; paired: boolean };
    rows.forEach((row) => {
      // Long text wraps onto more lines and the row grows, so nothing is cut off.
      const laid: Laid[] = columns.map((column, index) => {
        const cell = row[index] ?? "";
        const room = column.width - 8;
        if (typeof cell === "string") return { plain: wrap(cell, sans, 8.5, room), strong: [], rest: [], used: 0, sameLine: false, paired: false };
        const strong = wrap(cell.strong, sansBold, 8.5, room);
        const used = width(strong[strong.length - 1] ?? "", sansBold, 8.5) + 5;
        const sameLine = strong.length === 1 && used < room - 20;
        return { plain: [], strong, rest: wrap(cell.rest, sans, 8.5, room, sameLine ? room - used : room), used, sameLine, paired: true };
      });
      const linesIn = (item: Laid) => (item.paired ? (item.sameLine ? Math.max(1, item.rest.length) : item.strong.length + item.rest.length) : item.plain.length);
      const lineCount = Math.max(1, ...laid.map(linesIn));
      const height = Math.max(rowHeight, lineCount * LINE + 7.5);
      if (ensure(height)) headerRow(true);
      let x = MARGIN;
      columns.forEach((column, index) => {
        const item = laid[index];
        const cell = row[index] ?? "";
        if (item.paired) {
          item.strong.forEach((line, i) => put(line, x, y - 12 - i * LINE, 8.5, sansBold, INK));
          const firstRestRow = item.sameLine ? 0 : item.strong.length;
          item.rest.forEach((line, i) => put(line, i === 0 && item.sameLine ? x + item.used : x, y - 12 - (firstRestRow + i) * LINE, 8.5, sans, MUTED));
        } else {
          const color = typeof cell === "string" && cell.startsWith("No-show") ? ACCENT : INK;
          item.plain.forEach((line, i) => {
            const at = column.align === "right" ? x + column.width - width(line, sans, 8.5) : x;
            put(line, at, y - 12 - i * LINE, 8.5, sans, color);
          });
        }
        x += column.width;
      });
      rule(y - height, HAIRLINE, 0.4);
      y -= height;
    });
    y -= 26;
  }
  const rest = (columns: number[]) => CONTENT_WIDTH - columns.reduce((sum, value) => sum + value, 0);

  if (report.byCourse.length > 0) {
    heading("By course");
    const fixed = [54, 58, 52, 56, 46];
    table(
      [{ header: "Course", width: rest(fixed) }, { header: "Sessions", width: fixed[0], align: "right" }, { header: "Completed", width: fixed[1], align: "right" }, { header: "No-show", width: fixed[2], align: "right" }, { header: "Cancelled", width: fixed[3], align: "right" }, { header: "Hours", width: fixed[4], align: "right" }],
      report.byCourse.map((c) => [{ strong: c.code, rest: c.name }, String(c.total), String(c.completed), String(c.noShow), String(c.cancelled), String(c.hours)]),
      "By course",
    );
  }

  if (report.byPerson.length > 0) {
    const shown = report.byPerson.slice(0, PERSON_ROW_LIMIT);
    heading(mate ? "By student" : "By Academic Mate", report.byPerson.length > shown.length ? `Top ${shown.length} of ${report.byPerson.length}` : undefined);
    const fixed = [60, 64, 56, 60];
    table(
      [{ header: mate ? "Student" : "Academic Mate", width: rest(fixed) }, { header: "Sessions", width: fixed[0], align: "right" }, { header: "Completed", width: fixed[1], align: "right" }, { header: "No-show", width: fixed[2], align: "right" }, { header: "Cancelled", width: fixed[3], align: "right" }],
      shown.map((p) => [p.name, String(p.total), String(p.completed), String(p.noShow), String(p.cancelled)]),
      mate ? "By student" : "By Academic Mate",
    );
  }

  const outcomeText = (row: ReportSessionRow): string => {
    let label = OUTCOME_LABELS[row.outcome];
    if (row.outcome === "CANCELLED" && row.cancelledBy && row.cancelledBy !== "UNKNOWN") label = `Cancelled by ${row.cancelledBy === "YOU" ? "you" : cancelledByLabel(row.cancelledBy, report.role).toLowerCase()}`;
    return row.rescheduled ? `${label}, moved` : label;
  };
  if (report.sessions.length > 0) {
    const shown = report.sessions.slice(0, PDF_SESSION_ROW_LIMIT);
    heading("Sessions", report.sessions.length > shown.length ? `First ${shown.length} of ${report.sessions.length}. The CSV has them all.` : undefined);
    // "One-on-one" needs about 50pt plus the cell padding, so the Format column is wide enough to keep it on one line.
    const fixed = mate ? [62, 64, 50, 104, 48, 66] : [66, 66, 58, 132, 52];
    const columns: Column[] = mate
      ? [{ header: "Date", width: fixed[0] }, { header: "Time", width: fixed[1] }, { header: "Course", width: fixed[2] }, { header: "Student", width: fixed[3] }, { header: "Type", width: fixed[4] }, { header: "Format", width: fixed[5] }, { header: "Outcome", width: rest(fixed) }]
      : [{ header: "Date", width: fixed[0] }, { header: "Time", width: fixed[1] }, { header: "Course", width: fixed[2] }, { header: "Academic Mate", width: fixed[3] }, { header: "Type", width: fixed[4] }, { header: "Outcome", width: rest(fixed) }];
    table(columns, shown.map((row) => [
      formatReportDay(row.start), `${localClock(row.start)} to ${localClock(row.end)}`, row.courseCode, row.personName, row.type,
      ...(mate ? [row.format ?? ""] : []), outcomeText(row),
    ]), "Sessions");
  } else {
    heading("Sessions");
    put("No sessions fall in this period.", MARGIN, y - 4, 9, sans, MUTED);
  }

  // Footer on every page, drawn last so the page count is known.
  const pages = doc.getPages();
  pages.forEach((p, index) => {
    p.drawLine({ start: { x: MARGIN, y: 56 }, end: { x: MARGIN + CONTENT_WIDTH, y: 56 }, thickness: 0.5, color: HAIRLINE });
    p.drawText(clean(`Generated by TXMate on ${generatedLabel}, Zambian time`), { x: MARGIN, y: 40, size: 7.5, font: sans, color: MUTED });
    const label = `Page ${index + 1} of ${pages.length}`;
    p.drawText(label, { x: MARGIN + CONTENT_WIDTH - width(label, sans, 7.5), y: 40, size: 7.5, font: sans, color: MUTED });
    if (printedCode && verification) {
      p.drawText(fit(`Verification code ${printedCode}. Check it at ${verification.verifyAddress.replace(/^https?:\/\//, "")}`, sans, 7.5, CONTENT_WIDTH), { x: MARGIN, y: 28, size: 7.5, font: sans, color: MUTED });
    }
  });

  return doc.save();
}
