import { NextRequest, NextResponse } from 'next/server';
import { parseSections } from 'src/lib/pim/one-sheet-sections';

/**
 * GET /api/one-sheet?path=<product page path>&pages=<sections>: the model one-sheet as a PDF file. It renders the product
 * page's own print view (`<path>?print=true&pages=...`, src/lib/pim/one-sheet.ts) in headless Chromium, so the PDF is
 * exactly the page a visitor prints: one page, two outputs. Same origin only (the path is a site path, never a URL).
 *
 * Chromium: on Vercel (and any serverless Linux host) the compressed serverless build from @sparticuz/chromium, driven by
 * puppeteer-core (their versions are pinned together: Chromium 158 / puppeteer-core 26); locally Playwright's Chromium
 * (installed with the harness), because the serverless build only runs on Linux. Finished PDFs are kept for 10 minutes per
 * warm instance; the production step is rendering them on publish and storing them in the DAM.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// a cold start unpacks Chromium (a few seconds) before the page renders
export const maxDuration = 60;

// no cache while developing, so a layout change shows in the next PDF
const CACHE_MS = process.env.NODE_ENV === 'development' ? 0 : 10 * 60 * 1000;
const cache = new Map<string, { at: number; pdf: Buffer }>();

/** Ask for JPEG images: Chromium embeds a JPEG in the PDF as it is, while WebP/AVIF are re-encoded losslessly (MBs). */
const JPEG_ACCEPT = 'image/jpeg,image/png;q=0.9,*/*;q=0.5';
const NAV_TIMEOUT = 45000;

type Rendered = { pdf: Buffer } | { status: number; error: string };

/**
 * After navigation: a model without the summary switched on redirects to its plain product page (no ?print=true left in
 * the URL), so there is no PDF for it.
 */
const check = (status: number | undefined, landedUrl: string): Rendered | null => {
  if (!status || status === 404 || new URL(landedUrl).searchParams.get('print') !== 'true') {
    return { status: 404, error: 'no model summary for this page' };
  }
  if (status >= 400) return { status: 502, error: `page answered ${status}` };
  return null;
};

/** Serverless: @sparticuz/chromium + puppeteer-core, one browser per warm instance. */
let serverless: Promise<import('puppeteer-core').Browser> | null = null;
const renderServerless = async (target: string): Promise<Rendered> => {
  if (!serverless) {
    serverless = (async () => {
      const [{ default: chromium }, { default: puppeteer }] = await Promise.all([
        import('@sparticuz/chromium'),
        import('puppeteer-core'),
      ]);
      return puppeteer.launch({
        args: await puppeteer.defaultArgs({ args: chromium.args, headless: 'shell' }),
        executablePath: await chromium.executablePath(),
        headless: 'shell',
      });
    })();
    serverless.catch(() => (serverless = null));
  }
  const browser = await serverless;
  if (!browser.connected) {
    serverless = null;
    return renderServerless(target);
  }
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 816, height: 1056 });
    await page.setRequestInterception(true);
    page.on('request', (r) =>
      r.resourceType() === 'image' ? r.continue({ headers: { ...r.headers(), accept: JPEG_ACCEPT } }) : r.continue()
    );
    const res = await page.goto(target, { waitUntil: 'networkidle0', timeout: NAV_TIMEOUT });
    const failed = check(res?.status(), page.url());
    if (failed) return failed;
    return { pdf: Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true })) };
  } finally {
    await page.close().catch(() => undefined);
  }
};

/** Local development: Playwright's Chromium, one browser per dev server. */
let local: Promise<import('playwright').Browser> | null = null;
const renderLocal = async (target: string): Promise<Rendered> => {
  if (!local) {
    local = import('playwright').then(({ chromium }) => chromium.launch());
    local.catch(() => (local = null));
  }
  const browser = await local;
  if (!browser.isConnected()) {
    local = null;
    return renderLocal(target);
  }
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.route('**/*', (route) => {
      const r = route.request();
      return r.resourceType() === 'image'
        ? route.continue({ headers: { ...r.headers(), accept: JPEG_ACCEPT } })
        : route.continue();
    });
    const res = await page.goto(target, { waitUntil: 'networkidle', timeout: NAV_TIMEOUT });
    const failed = check(res?.status(), page.url());
    if (failed) return failed;
    return { pdf: await page.pdf({ preferCSSPageSize: true, printBackground: true }) };
  } finally {
    await context.close();
  }
};

/** Vercel sets VERCEL; AWS Lambda-style hosts set AWS_LAMBDA_FUNCTION_NAME. PDF_RENDERER=serverless forces it. */
const isServerless = () =>
  !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.PDF_RENDERER === 'serverless';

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
    let rendered: Rendered;
    try {
      rendered = await (isServerless() ? renderServerless(target) : renderLocal(target));
    } catch (e) {
      console.error('[one-sheet] PDF rendering failed', e);
      return NextResponse.json({ error: 'the PDF could not be rendered' }, { status: 500 });
    }
    if (!('pdf' in rendered)) return NextResponse.json({ error: rendered.error }, { status: rendered.status });
    pdf = rendered.pdf;
    cache.set(target, { at: Date.now(), pdf });
  }

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${fileName(path)}"`,
      'Cache-Control': 'private, max-age=600',
    },
  });
}
