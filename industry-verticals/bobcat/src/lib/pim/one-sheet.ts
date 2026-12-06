import { Page } from '@sitecore-content-sdk/nextjs';
import { getProductBySlug, PimSpec } from './client';
import { getEnrichment } from './enrichment';
import { fitmentOf, OneSheetSettings, productAnalyticsOf, productOf } from './product-context';
import { OneSheetSection } from './one-sheet-sections';

/**
 * Model one-sheet (the printable "PDF Model Summary"): the product page itself, opened with `?print=true`, renders this
 * data in a print layout instead of the page's components (src/one-sheet/OneSheet.tsx). One page, two outputs: the browser
 * prints it ("Save as PDF"), and GET /api/one-sheet renders the same URL to a PDF file on the server.
 * Same sources as the product page: the PIM product (specs grouped, key specs = the PIM facet specs), marketing's
 * enrichment (highlights become Features), the page's merged fields (images, summary, price) and the PIM fitment
 * (compatible attachments). Works for PIM wildcard pages and authored product pages that match a PIM product.
 *
 * Managed per model in the Product Enrichment app (Marketplace): "Model Summary PDF" switches it on and "Model Summary
 * Sections" picks the sections. Without that switch the product page shows no link and `?print=true` is not answered
 * (the route redirects to the plain product page), so a model never gets an empty or half-filled sheet.
 */

export { ONE_SHEET_SECTIONS, parseSections } from './one-sheet-sections';
export type { OneSheetSection } from './one-sheet-sections';

export interface OneSheetSpec {
  label: string;
  value: string;
}

export interface OneSheetData {
  sku: string;
  model: string;
  name: string;
  subtitle: string;
  tagline: string;
  /** rich text from the page's Summary field (PIM summary, or marketing's override) */
  summaryHtml: string;
  price: string;
  images: { src: string; alt: string }[];
  keySpecs: OneSheetSpec[];
  specGroups: { group: string; specs: OneSheetSpec[] }[];
  features: string[];
  attachments: { group: string; items: { name: string; model: string; image: string | null }[] }[];
  illustrative: boolean;
  discontinued: boolean;
  /** the product page's own path, for the "Back to model" link and the PDF route */
  pagePath: string;
  /** the sections marketing allows for this model (Product Enrichment app) */
  allowedSections: OneSheetSection[];
}

/**
 * Adds `context.oneSheet` to a machine page whose enrichment switches the model summary on (wildcard or authored page,
 * after attachProductAnalytics); any other page is returned unchanged. ProductHero shows the "PDF Model Summary" link from it.
 */
export const attachOneSheet = async (page: Page | null, fresh = false): Promise<Page | null> => {
  const a = productAnalyticsOf(page);
  if (!page || !a || a.product_kind !== 'machine' || !a.category) return page;
  const e = await getEnrichment(a.category, a.sku, fresh).catch(() => null);
  if (!e?.oneSheet) return page;
  const oneSheet: OneSheetSettings = { sku: a.sku, model: a.model, sections: e.oneSheet.sections };
  return {
    ...page,
    layout: {
      ...page.layout,
      sitecore: {
        ...page.layout.sitecore,
        context: { ...page.layout.sitecore.context, oneSheet } as typeof page.layout.sitecore.context,
      },
    },
  };
};

/** The sections a sheet shows: those the visitor asked for (`?pages=`) within what marketing allows; none left means all allowed. */
export const sheetSections = (asked: OneSheetSection[], allowed: OneSheetSection[]): OneSheetSection[] => {
  const both = allowed.filter((s) => asked.includes(s));
  return both.length ? both : allowed;
};

type FieldValue = { value?: unknown } | undefined;
const text = (v: FieldValue) => `${v?.value ?? ''}`.trim();
const specValue = (s: PimSpec) => `${s.value ?? ''}${s.unit ? ` ${s.unit}` : ''}`.trim();
const KEY_SPECS_FALLBACK = 6;

/**
 * Print-sized images through the Next.js image optimizer (a width it allows), so a one-sheet PDF stays small enough to
 * email instead of embedding 2048px originals.
 */
const printSrc = (src: string, width: 96 | 256 | 1080) => `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;

/**
 * The one-sheet for a product page, or null when the page is not a PIM machine or its model summary is not switched on
 * (the caller sends the visitor to the plain product page).
 */
export const getOneSheetData = async (page: Page | null, path: string[] | undefined): Promise<OneSheetData | null> => {
  const route = page?.layout?.sitecore?.route;
  if (!page || !route) return null;

  // Which PIM product: the wildcard's merged product, else an authored product page's slug within its category
  const pim = productOf(page);
  const analytics = productAnalyticsOf(page);
  const segments = (path ?? []).map((s) => decodeURIComponent(s).toLowerCase());
  const categorySlug = pim?.category?.slug ?? (analytics ? segments[segments.length - 2] : undefined);
  const slug = pim?.slug ?? (analytics ? segments[segments.length - 1] : undefined);
  if (!categorySlug || !slug) return null;

  const product = await getProductBySlug(categorySlug, slug);
  if (!product || product.product_kind !== 'machine') return null;
  const e = await getEnrichment(categorySlug, product.sku).catch(() => null);
  if (!e?.oneSheet) return null;

  const f = (route.fields ?? {}) as Record<string, FieldValue>;
  const images = (['Image1', 'Image2', 'Image3', 'Image4'] as const)
    .map((k) => (f[k]?.value ?? {}) as { src?: string; alt?: string })
    .filter((v) => !!v.src)
    .map((v, i) => ({ src: printSrc(v.src as string, i === 0 ? 1080 : 256), alt: v.alt ?? product.model }));

  const specs = [...(product.specs ?? [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const facet = specs.filter((s) => !!s.facet_key);
  const keySpecs = (facet.length ? facet : specs.slice(0, KEY_SPECS_FALLBACK)).map((s) => ({
    label: s.label,
    value: specValue(s),
  }));
  const specGroups = [...new Set(specs.map((s) => s.group))].map((group) => ({
    group,
    specs: specs.filter((s) => s.group === group).map((s) => ({ label: s.label, value: specValue(s) })),
  }));

  // Featured attachments first (marketing's pick), then each attachment subcategory
  const fitment = fitmentOf(page);
  const toItem = (a: { name: string; model: string; hero_image_url: string | null }) => ({
    name: a.name,
    model: a.model,
    image: a.hero_image_url ? printSrc(a.hero_image_url, 96) : null,
  });
  const attachments = fitment
    ? [
        ...(fitment.featured.length ? [{ group: 'Featured', items: fitment.featured.map(toItem) }] : []),
        ...fitment.groups.map((g) => ({ group: g.name, items: g.items.filter((a) => !a.featured).map(toItem) })),
      ].filter((g) => g.items.length)
    : [];

  return {
    sku: product.sku,
    model: product.model,
    name: product.name,
    subtitle: text(f.Subtitle) || product.category?.name || '',
    tagline: e?.marketingTitle ?? '',
    summaryHtml: text(f.Summary),
    price: product.status === 'active' ? text(f.Price) : '',
    images,
    keySpecs,
    specGroups,
    features: e?.highlights ?? [],
    attachments,
    illustrative: product.data_origin === 'illustrative',
    discontinued: product.status === 'discontinued',
    pagePath: `/${(path ?? []).join('/')}`,
    allowedSections: e.oneSheet.sections,
  };
};
