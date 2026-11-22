import { getShop } from "@/lib/store";
import { failure, HttpError, limited, requireOwner, sameOrigin } from "@/lib/security";
import { addKnowledgeDoc } from "@/lib/feature-store";
import { qaFromCsv } from "@/lib/csv";
import { pdfText } from "@/lib/pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
/** Upload a PDF, a .csv of question/answer pairs, or a .txt / .md file into the chatbot's knowledge. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    sameOrigin(req);
    const { slug } = await ctx.params;
    const shop = await getShop(slug);
    if (!shop) throw new HttpError(404, "This chatbot could not be found.");
    await requireOwner(shop);
    await limited(req, `upload:${shop.id}`, 30, 3600);
    if (Number(req.headers.get("content-length") || 0) > MAX_BYTES + 64 * 1024)
      throw new HttpError(413, "That file is over 10 MB.");
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a file to upload.");
    if (file.size > MAX_BYTES) throw new HttpError(413, "That file is over 10 MB.");
    const name = file.name.slice(0, 120);
    const ext = name.toLowerCase().split(".").pop() || "";
    if (ext === "pdf") {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-")
        throw new HttpError(400, "That file isn’t a readable PDF.");
      const { pages, text } = await pdfText(bytes);
      if (text.length < 20)
        throw new HttpError(
          400,
          "No text found in that PDF. It may be a scanned image; paste the text below instead.",
        );
      await addKnowledgeDoc({
        shopId: shop.id,
        kind: "pdf",
        title: name,
        content: text.slice(0, 100000),
      });
      const cut = text.length > 100000 ? " Only the first 100,000 characters were kept." : "";
      return Response.json({
        ok: true,
        added: 1,
        message: `Added ${name} (${pages} ${pages === 1 ? "page" : "pages"}).${cut}`,
      });
    }

    const text = await file.text();

    if (ext === "csv") {
      const pairs = qaFromCsv(text);
      if (!pairs.length)
        throw new HttpError(400, "No question and answer pairs found. Use two columns: question, answer.");
      for (const pair of pairs)
        await addKnowledgeDoc({ shopId: shop.id, kind: "qa", title: pair.question, content: pair.answer });
      return Response.json({ ok: true, added: pairs.length, message: `Added ${pairs.length} questions and answers from ${name}.` });
    }
    if (ext === "txt" || ext === "md") {
      const content = text.replace(/\u0000/g, "").trim();
      if (content.length < 8) throw new HttpError(400, "That file is empty.");
      await addKnowledgeDoc({ shopId: shop.id, kind: "text", title: name, content: content.slice(0, 100000) });
      return Response.json({ ok: true, added: 1, message: `Added ${name}.` });
    }
    throw new HttpError(415, "Upload a .pdf, .csv, .txt or .md file.");
  } catch (error) {
    return failure(error);
  }
}
