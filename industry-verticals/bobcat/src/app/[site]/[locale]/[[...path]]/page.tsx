import { isDesignLibraryPreviewData } from '@sitecore-content-sdk/nextjs/editing';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { draftMode, headers as nextHeaders } from 'next/headers';
import { SiteInfo } from '@sitecore-content-sdk/nextjs';
import sites from '.sitecore/sites.json';
import { routing } from 'src/i18n/routing';
import scConfig from 'sitecore.config';
import client from 'src/lib/sitecore-client';
import Layout, { RouteFields } from 'src/Layout';
import Providers from 'src/Providers';
import AlternateLinks from 'src/AlternateLinks';
import { readSeoControls, SeoRouteFields } from 'src/lib/seo-controls';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { resolvePreviewProductPage, resolveProductPage } from 'src/lib/pim/product-page';
import { attachCategoryListing } from 'src/lib/pim/listing';
import { attachMachineFitment } from 'src/lib/pim/fitment';
import { attachProductAnalytics } from 'src/lib/pim/analytics';
import { productOf } from 'src/lib/pim/product-context';
import { attachOneSheet, getOneSheetData, parseSections, sheetSections } from 'src/lib/pim/one-sheet';
import { getSiteThemeClass } from 'src/lib/site-theme';
import OneSheet from 'src/one-sheet/OneSheet';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

type PageProps = {
  params: Promise<{ site: string; locale: string; path?: string[]; [key: string]: string | string[] | undefined }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/** `?print=true` on a product page: the model one-sheet (src/lib/pim/one-sheet.ts) instead of the page's layout. */
const isPrint = (q: { [key: string]: string | string[] | undefined }) => `${q.print ?? ''}`.toLowerCase() === 'true';

/**
 * The page in the requested language; a page that has no version in that language (not translated yet) is shown in the
 * default language instead of a 404, so a visitor browsing in French or Korean never hits a dead end.
 */
const getPageWithFallback = async (path: string[] | undefined, site: string, locale: string) => {
  const page = await client.getPage(path ?? [], { site, locale });
  if (page || locale === routing.defaultLocale) return page;
  return client.getPage(path ?? [], { site, locale: routing.defaultLocale });
};

/**
 * The page for a path. A category's `*` (wildcard) item answers every unknown slug under it; such a page is a PIM product
 * page, merged with the product, or null (404) when the slug is not a product of that category. A category page with a
 * ModelListing also gets the category's PIM products, and a machine page the attachments that fit it (src/lib/pim).
 */
const getSitePage = async (path: string[] | undefined, site: string, locale: string) => {
  const page = await resolveProductPage(await getPageWithFallback(path, site, locale), path);
  return attachOneSheet(
    await attachProductAnalytics(await attachMachineFitment(await attachCategoryListing(page, path), path), path)
  );
};

export default async function Page({ params, searchParams }: PageProps) {
  const { site, locale, path } = await params;
  const query = await searchParams;

  // Set site and locale to be available in src/i18n/request.ts for fetching the dictionary
  setRequestLocale(`${site}_${locale}`);

  const draft = await draftMode();

  // Fetch the page data from Sitecore
  let page;
  if (draft.isEnabled) {
    const headers = await nextHeaders();
    const previewData = client.getPreviewData(headers);

    if (isDesignLibraryPreviewData(previewData)) {
      page = await client.getDesignLibraryData(previewData);
    } else {
      // Pages editing: a wildcard (*) item shows its Preview SKU's PIM product (src/lib/pim/product-page.ts)
      page = await attachMachineFitment(await resolvePreviewProductPage(await client.getPreview(previewData)), undefined, true);
      // the "PDF Model Summary" link shows in Pages too when the model has it switched on (fresh: a save shows at once)
      page = await attachOneSheet(await attachProductAnalytics(page, undefined), true);
    }
  } else {
    page = await getSitePage(path, site, locale);
  }

  // If the page is not found, return a 404
  if (!page) {
    notFound();
  }
  // A discontinued PIM product whose enrichment says "Redirect to successor"
  const redirectTo = productOf(page)?.redirectTo;
  if (redirectTo && !draft.isEnabled) permanentRedirect(redirectTo);

  // The model one-sheet: the same product page, in its print layout, only for a model whose summary marketing switched
  // on (Product Enrichment app). Any other page ignores ?print=true and sends the visitor to the plain page.
  if (isPrint(query) && !draft.isEnabled) {
    const sheet = await getOneSheetData(page, path);
    if (!sheet) {
      const prefix = locale.toLowerCase() === routing.defaultLocale.toLowerCase() ? '' : `/${locale}`;
      redirect(`${prefix}/${(path ?? []).join('/')}`);
    }
    return (
      <OneSheet
        data={sheet}
        sections={sheetSections(parseSections(query.pages), sheet.allowedSections)}
        themeClass={getSiteThemeClass(page.siteName)}
        autoPrint={`${query.autoprint ?? ''}` === '1'}
      />
    );
  }

  return (
    <NextIntlClientProvider>
      {!draft.isEnabled && (
        <AlternateLinks
          site={site}
          locale={locale}
          contentLocale={page.locale}
          path={path}
          canonicalOverride={
            readSeoControls(page.layout.sitecore.route?.fields as SeoRouteFields | undefined).canonicalHref
          }
        />
      )}
      <Providers page={page}>
        <Layout page={page} />
      </Providers>
    </NextIntlClientProvider>
  );
}

// This function gets called at build and export time to determine
// pages for SSG ("paths", as tokenized array).
export const generateStaticParams = async () => {
  const siteNames = sites.map((site: SiteInfo) => site.name);

  if (process.env.NODE_ENV !== 'development' && scConfig.generateStaticPaths) {
    return await client.getAppRouterStaticParams(siteNames, routing.locales.slice());
  }
  // Next.js 16 requires at least one result
  // Return a default param for the root page
  return [
    {
      site: siteNames[0] || scConfig.defaultSite || 'default',
      locale: routing.defaultLocale || scConfig.defaultLanguage,
      path: [],
    },
  ];
};
// Metadata fields for the page.
export const generateMetadata = async ({ params, searchParams }: PageProps) => {
  const { path, site, locale } = await params;
  const print = isPrint(await searchParams);

  // The same call as for rendering the page. Should be cached by default react behavior
  const page = await getSitePage(path, site, locale);
  const product = productOf(page);
  const enrichment = product?.enrichment;
  const { noIndex: authoredNoIndex, noFollow } = readSeoControls(page?.layout.sitecore.route?.fields as SeoRouteFields | undefined);
  // a PIM product page is noindex when its enrichment says so
  const noIndex = authoredNoIndex || !!enrichment?.noindex;
  return {
    title: product
      ? enrichment?.metaTitle || `${product.name} | Bobcat Company`
      : (page?.layout.sitecore.route?.fields as RouteFields)?.Title?.value?.toString() || 'Page',
    ...(enrichment?.metaDescription && { description: enrichment.metaDescription }),
    // <meta name="robots"> only when an editor ticked noindex or nofollow on the page (the default is index, follow)
    ...((noIndex || noFollow) && { robots: { index: !noIndex, follow: !noFollow } }),
    // the one-sheet is a print view of the product page: never indexed, and its title names it
    ...(print && product && { title: `${product.model} Model Summary | Bobcat Company`, robots: { index: false, follow: true } }),
  };
};
