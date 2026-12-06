import { NextRequest, NextResponse } from 'next/server';
import type { Browser } from 'playwright';
import { parseSections } from 'src/lib/pim/one-sheet-sections';

/**
 * GET /api/one-sheet?path=<product page path>&pages=<sections>: the model one-sheet as a PDF file. It renders the product
 * page's own print view (`<path>?print=true&pages=...`, src/lib/pim/one-sheet.ts) in headless Chromium, so the PDF is
 * exactly the page a visitor prints: one page, two outputs. Same origin only (the path is a site path, never a URL).
 *
 * Demo hosting: Chromium comes from Playwright (installed with the harness). On Vercel a serverless Chromium build or a
 * hosted rendering service takes its place; the route stays the same. Finished PDFs are kept for 10 minutes per URL; the
 * next step is rendering them on publish and storing them in the DAM.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// no cache while developing, so a layout change shows in the next PDF
const CACHE_MS = process.env.NODE_ENV === 'development' ? 0 : 10 * 60 * 1000;
const cache = new Map<string, { at: number; pdf: Buffer }>();

let browser: Promise<Browser> | null = null;
const getBrowser = async (): Promise<Browser> => {
  if (!browser) {
    browser = import('playwright').then(({ chromium }) => chromium.launch());
    browser.catch(() => (browser = null));
  }
  const b = await browser;
  if (!b.isConnected()) {
    browser = null;
    return getBrowser();
  }
  return b;
};

/** A site path ("/equipment/.../t86-2", or with a locale prefix); never a URL, a protocol-relative path or a backslash. */
const isSitePath = (p: string) => /^\/(?!\/)[\w\-./%]*$/.test(p) && !p.includes('..');

/** "Bobcat-T86-2-Model-Summary.pdf" from the page's last path segment. */
const fileName = (p: string) =>
  `Bobcat-${(p.split('/').filter(Boolean).pop() ?? 'model').toUpperCase().replace(/[^A-Z0-9-]/g, '')}-Model-Summary.pdf`;

export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get('path') ?? '';
  if (!isSitePath(path)) return NextResponse.json({ error: 'path must be a site path' }, { status: 400 });
  const sections = parseSections(req.nextUrl.searchParams.get('pages') ?? undefined);
  const target = `${req.nextUrl.origin}${path}?print=true&pages=${sections.join(',')}`;

  const hit = cache.get(target);
  let pdf = hit && Date.now() - hit.at < CACHE_MS ? hit.pdf : null;

  if (!pdf) {
    const context = await (await getBrowser()).newContext();
    try {
      const page = await context.newPage();
      // ask for JPEG images: Chromium embeds a JPEG in the PDF as it is, while WebP/AVIF are re-encoded losslessly (MBs)
      await page.route('**/*', (route) => {
        const r = route.request();
        return r.resourceType() === 'image'
          ? route.continue({ headers: { ...r.headers(), accept: 'image/jpeg,image/png;q=0.9,*/*;q=0.5' } })
          : route.continue();
      });
      const res = await page.goto(target, { waitUntil: 'networkidle', timeout: 60000 });
      // a model without the summary switched on redirects to its plain product page: no PDF for it
      const landed = new URL(page.url());
      if (!res || res.status() === 404 || landed.searchParams.get('print') !== 'true') {
        return NextResponse.json({ error: 'no model summary for this page' }, { status: 404 });
      }
      if (!res.ok()) return NextResponse.json({ error: `page answered ${res.status()}` }, { status: 502 });
      pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      cache.set(target, { at: Date.now(), pdf });
    } finally {
      await context.close();
    }
  }

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${fileName(path)}"`,
      'Cache-Control': 'private, max-age=600',
    },
  });
}
