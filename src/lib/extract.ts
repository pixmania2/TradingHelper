// Reads the text out of a document in the browser, so the file itself never leaves the device.
// Only the text is saved (privately, with the idea) for the morning runs to read.
export const DOC_LIMIT = 1_500_000; // characters kept per document (a 250-page report is about 600k)
export const DOC_TYPES = ".pdf,.txt,.md,.csv,.json";

export async function extractText(file: File): Promise<{ text: string; pages?: number; truncated: boolean }> {
  let text = "", pages: number | undefined;
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    // Run pdf.js on the page itself (no separate worker file), which keeps the strict CSP intact.
    await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, useSystemFonts: true }).promise;
    pages = doc.numPages;
    const out: string[] = [];
    let len = 0;
    for (let i = 1; i <= doc.numPages && len < DOC_LIMIT; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      const t = tc.items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "")).join("").replace(/[ \t]+\n/g, "\n");
      out.push(t); len += t.length + 20;
      page.cleanup();
    }
    await doc.destroy();
    text = out.map((p, i) => `--- Page ${i + 1} ---\n${p.trim()}`).join("\n\n");
  } else {
    text = await file.text();
  }
  text = text.replace(/\u0000/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const truncated = text.length > DOC_LIMIT;
  return { text: truncated ? text.slice(0, DOC_LIMIT) : text, pages, truncated };
}
