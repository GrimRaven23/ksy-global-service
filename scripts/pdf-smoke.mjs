/**
 * Smoke test for the PDF export pipeline (html2canvas + jsPDF) without a DB.
 *
 * It loads the production CSS from `.next`, builds a synthetic 2-page print
 * area with the same classes the app renders, then runs the exact capture
 * logic used by src/lib/pdf-download.ts and downloads the result.
 *
 *   node scripts/pdf-smoke.mjs        (requires a prior `npm run build`)
 */
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function findCss() {
  const dir = path.join(root, ".next", "static", "chunks");
  if (!existsSync(dir)) throw new Error("Run `npm run build` first (.next/static/chunks missing).");
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".css")) continue;
    const css = readFileSync(path.join(dir, f), "utf8");
    if (css.includes(".print-doc")) return path.join(dir, f);
  }
  throw new Error("Built CSS containing .print-doc not found.");
}

const PAGE = (n, rows) => `
<div class="doc-page">
  <div class="topbar"></div>
  <div class="hdr">
    <div><div class="doc-title">FACTURE DÉFINITIVE</div></div>
    <div class="ids"><span>N° FAC-2026-000${n}</span><span>DATE 02/12/2026</span></div>
  </div>
  <table class="ptbl">
    <thead><tr><th class="th-n">N°</th><th class="th-q">QTÉ</th><th>DÉSIGNATION</th><th class="th-p">P.U.</th><th class="th-t">TOTAL</th></tr></thead>
    <tbody>
      ${rows
        .map(
          (r, i) =>
            `<tr><td>${i + 1}</td><td>${r.q}</td><td>${r.d}</td><td>${r.p}</td><td>${r.t}</td></tr>`
        )
        .join("")}
    </tbody>
  </table>
  <div class="ftr">
    <div class="ftr-hdr">KSY GLOBAL SERVICES — EXPORT / IMPORT</div>
    <div class="ftr-body"><div class="bk-col">Abidjan, Côte d'Ivoire<br/>contact@ksy-global.com<br/>+225 07 00 00 00 00</div></div>
  </div>
</div>`;

const rows = Array.from({ length: 14 }, (_, i) => ({
  q: (i % 5) + 1,
  d: `Produit de référence n°${i + 1} — conditionnement export`,
  p: `${(12500 * (i + 1)).toLocaleString("fr-FR")} F`,
  t: `${(12500 * (i + 1) * ((i % 5) + 1)).toLocaleString("fr-FR")} F`,
}));

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<link rel="stylesheet" href="${findCss().replace(/\\/g, "/")}">
<style>body{margin:0;background:#e5e7eb;font-family:Arial,sans-serif}</style>
</head><body>
<div class="print-doc print-active">${PAGE(1, rows)}${PAGE(2, rows.slice(0, 5))}</div>
</body></html>`;

const workDir = mkdtempSync(path.join(tmpdir(), "pdf-smoke-"));
const htmlPath = path.join(workDir, "index.html");
writeFileSync(htmlPath, html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

await page.goto(`file:///${htmlPath.replace(/\\/g, "/")}`);
await page.addScriptTag({ path: path.join(root, "node_modules/html2canvas/dist/html2canvas.min.js") });
await page.addScriptTag({ path: path.join(root, "node_modules/jspdf/dist/jspdf.umd.min.js") });

// 1. Regression check: print media must still re-attach the area for the
//    browser print dialog (the layout rules now key on .print-active).
await page.emulateMedia({ media: "print" });
const printStyles = await page.evaluate(() => {
  const area = document.querySelector(".print-doc.print-active");
  const cs = getComputedStyle(area);
  const page1 = getComputedStyle(area.querySelector(".doc-page"));
  return {
    areaDisplay: cs.display,
    areaPosition: cs.position,
    pageWidth: page1.width,
    pageBreak: page1.breakAfter,
    footerPin: getComputedStyle(area.querySelector(".ftr")).marginTop,
  };
});
await page.emulateMedia({ media: "screen" });

// 2. Screen styles (what html2canvas will rasterize).
const screenStyles = await page.evaluate(() => {
  const area = document.querySelector(".print-doc.print-active");
  const r = area.getBoundingClientRect();
  const page1 = area.querySelector(".doc-page").getBoundingClientRect();
  return {
    display: getComputedStyle(area).display,
    left: Math.round(r.left),
    width: Math.round(r.width),
    pageW: Math.round(page1.width),
    pageH: Math.round(page1.height),
    pages: area.querySelectorAll(".doc-page").length,
  };
});

// 3. Capture + build the PDF with the same options as pdf-download.ts.
const stats = await page.evaluate(async () => {
  const area = document.querySelector(".print-doc.print-active");
  const pages = [...area.querySelectorAll(".doc-page")];
  const pdf = new jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const out = [];
  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], {
      scale: 2.5,
      backgroundColor: "#ffffff",
      logging: false,
      useCORS: true,
      imageTimeout: 10000,
    });
    const ctx = canvas.getContext("2d");
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const total = data.length / 4;
    let nonWhite = 0;
    let sampled = 0;
    for (let p = 0; p < total; p += 97) {
      sampled++;
      const o = p * 4;
      if (data[o] < 250 || data[o + 1] < 250 || data[o + 2] < 250) nonWhite++;
    }
    if (i > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297, undefined, "FAST");
    out.push({
      w: canvas.width,
      h: canvas.height,
      ink: +(nonWhite / sampled).toFixed(4),
    });
  }
  const b64 = pdf.output("datauristring").split(",")[1];
  window.__pdfB64 = b64;
  return out;
});

const downloadPromise = page.waitForEvent("download");
await page.evaluate(() => {
  const b64 = window.__pdfB64;
  const bytes = atob(b64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  const blob = new Blob([arr], { type: "application/pdf" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "smoke.pdf";
  a.click();
});
const download = await downloadPromise;
const pdfPath = path.join(workDir, "smoke.pdf");
await download.saveAs(pdfPath);

const buf = readFileSync(pdfPath);
const head = buf.subarray(0, 8).toString("latin1");
const pageMatches = buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || [];
const sizeKb = Math.round(buf.length / 1024);

console.log("PRINT MEDIA (regression):", JSON.stringify(printStyles));
console.log("SCREEN (capture source):", JSON.stringify(screenStyles));
console.log("CAPTURES:", JSON.stringify(stats));
console.log(`PDF: ${head.trim()} | pages=${pageMatches.length} | ${sizeKb} KB | ${download.suggestedFilename()}`);

const ok =
  head.startsWith("%PDF-") &&
  pageMatches.length === screenStyles.pages &&
  stats.every((s) => s.ink > 0.01 && s.w > 1500 && s.h > 2500) &&
  printStyles.areaDisplay === "block" &&
  printStyles.areaPosition === "static" &&
  printStyles.pageBreak === "page" &&
  screenStyles.left < -9000;

console.log(ok ? "SMOKE PASS" : "SMOKE FAIL");
await browser.close();
process.exit(ok ? 0 : 1);
