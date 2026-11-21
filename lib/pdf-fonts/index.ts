import { StandardFonts, type PDFDocument, type PDFFont } from "pdf-lib";

type Fontkit = Parameters<PDFDocument["registerFontkit"]>[0];
import { INSTRUMENT_SANS_BOLD_BASE64, INSTRUMENT_SANS_REGULAR_BASE64, INSTRUMENT_SERIF_REGULAR_BASE64 } from "./data";

export type ReportFonts = {
  /** Body text and labels. */
  sans: PDFFont;
  sansBold: PDFFont;
  /** Headlines and the large figures. */
  serif: PDFFont;
  /** True when the designed typefaces loaded; false when the built-in fonts were used instead. */
  custom: boolean;
};

const bytes = (base64: string) => Uint8Array.from(Buffer.from(base64, "base64"));

/**
 * Loads the report typefaces. If the font engine (`@pdf-lib/fontkit`) is missing or a font fails to embed, the report
 * is still produced with the PDF standard fonts, so a download never fails because of typography.
 */
export async function loadReportFonts(doc: PDFDocument): Promise<ReportFonts> {
  try {
    const fontkitModule = await import("@pdf-lib/fontkit");
    const fontkit = ((fontkitModule as { default?: Fontkit }).default ?? (fontkitModule as unknown as Fontkit));
    doc.registerFontkit(fontkit);
    const [sans, sansBold, serif] = await Promise.all([
      doc.embedFont(bytes(INSTRUMENT_SANS_REGULAR_BASE64), { subset: true }),
      doc.embedFont(bytes(INSTRUMENT_SANS_BOLD_BASE64), { subset: true }),
      doc.embedFont(bytes(INSTRUMENT_SERIF_REGULAR_BASE64), { subset: true }),
    ]);
    return { sans, sansBold, serif, custom: true };
  } catch (error) {
    console.warn("Report fonts unavailable, using standard fonts:", error instanceof Error ? error.message : error);
    const [sans, sansBold, serif] = await Promise.all([
      doc.embedFont(StandardFonts.Helvetica),
      doc.embedFont(StandardFonts.HelveticaBold),
      doc.embedFont(StandardFonts.TimesRoman),
    ]);
    return { sans, sansBold, serif, custom: false };
  }
}
