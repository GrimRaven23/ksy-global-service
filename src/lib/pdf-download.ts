/**
 * Client-side PDF export of the hidden print area.
 *
 * The print area (`.print-doc.print-active`) lays out each `.doc-page` as one
 * exact A4 sheet on screen too, so we rasterize page by page and stack the
 * images into a multi-page A4 PDF — one canvas per physical sheet. That keeps
 * the PDF identical to what "Imprimer" produces, with no page-break surprises:
 * pagination is decided by React (`chunkRows`), never by the PDF writer.
 *
 * Everything heavy (html2canvas + jsPDF) is imported lazily so it is only
 * downloaded when the user actually asks for a PDF.
 */

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
/** 96 CSS px/in × 2.5 ≈ 240 DPI — sharp in print without bloating the file. */
const RENDER_SCALE = 2.5;
const JPEG_QUALITY = 0.95;
const IMAGE_TIMEOUT_MS = 10_000;

/** Wait for every <img> inside the print area (logos) before capturing. */
async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          // Never hang the export on a stuck image.
          setTimeout(done, IMAGE_TIMEOUT_MS);
        })
    )
  );
}

/** Make a document number safe to use as a file name on any OS. */
export function pdfFilename(base: string): string {
  const cleaned = base
    .trim()
    .replace(/[^\w.-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80);
  const name = cleaned || "document";
  return name.toLowerCase().endsWith(".pdf") ? name : `${name}.pdf`;
}

/**
 * Render every `.doc-page` of `area` into `filename` and trigger the download.
 *
 * @returns the number of A4 pages written.
 * @throws if the area is not rendered or contains no page.
 */
export async function exportPrintAreaToPdf(
  area: HTMLElement | null,
  filename: string
): Promise<number> {
  if (!area) {
    throw new Error("La zone d'impression n'est pas rendue.");
  }

  const pages = Array.from(area.querySelectorAll<HTMLElement>(".doc-page"));
  if (pages.length === 0) {
    throw new Error("Aucune page à exporter.");
  }

  await waitForImages(area);

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], {
      scale: RENDER_SCALE,
      backgroundColor: "#ffffff",
      logging: false,
      useCORS: true,
      imageTimeout: IMAGE_TIMEOUT_MS,
    });

    if (canvas.width === 0 || canvas.height === 0) {
      throw new Error(`Page ${i + 1} vide.`);
    }

    if (i > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(
      canvas.toDataURL("image/jpeg", JPEG_QUALITY),
      "JPEG",
      0,
      0,
      PAGE_WIDTH_MM,
      PAGE_HEIGHT_MM,
      undefined,
      "FAST"
    );
  }

  pdf.save(pdfFilename(filename));
  return pages.length;
}
