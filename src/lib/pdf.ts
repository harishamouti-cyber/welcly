import { HttpError } from "./security";

export const MAX_PDF_PAGES = 200;

/** Text from a PDF, page by page, with a page cap and a time limit. */
export async function pdfText(bytes: Uint8Array) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const work = (async () => {
    const pdf = await getDocumentProxy(bytes);
    if (pdf.numPages > MAX_PDF_PAGES)
      throw new HttpError(413, `That PDF has ${pdf.numPages} pages. The limit is ${MAX_PDF_PAGES}.`);
    const { totalPages, text } = await extractText(pdf, { mergePages: true });
    return { pages: totalPages, text: text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() };
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new HttpError(408, "That PDF took too long to read.")), 25000);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
