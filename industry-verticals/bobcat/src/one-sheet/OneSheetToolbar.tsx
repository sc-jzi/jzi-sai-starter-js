'use client';

import { JSX, useEffect, useState } from 'react';
import { OneSheetSection } from 'lib/pim/one-sheet-sections';
import { trackOneSheet } from './track';
import styles from './OneSheet.module.scss';

const LABELS: Record<OneSheetSection, string> = {
  specs: 'Specifications',
  features: 'Features',
  attachments: 'Compatible attachments',
  pricing: 'Pricing',
};

/** "?print=true&pages=..." for the current page (keeps the site / locale prefix it was served under). */
export const oneSheetHref = (pathname: string, sections: OneSheetSection[], extra = '') =>
  `${pathname}?print=true&pages=${sections.join(',')}${extra}`;

/** The PDF route for the current page. */
export const oneSheetPdfHref = (pathname: string, sections: OneSheetSection[]) =>
  `/api/one-sheet?path=${encodeURIComponent(pathname)}&pages=${sections.join(',')}`;

/**
 * The one-sheet's screen toolbar (hidden in print): pick the sections, print / save as PDF in the browser, or download the
 * server-generated PDF. `autoPrint` (the product page's "Print" choice) opens the print dialog once the images are loaded.
 */
const OneSheetToolbar = ({
  sku,
  model,
  pagePath,
  sections,
  allowed,
  autoPrint,
}: {
  sku: string;
  model: string;
  pagePath: string;
  sections: OneSheetSection[];
  /** the sections marketing allows for this model (Product Enrichment app) */
  allowed: OneSheetSection[];
  autoPrint: boolean;
}): JSX.Element => {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!autoPrint) return;
    const loaded = (img: HTMLImageElement) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
    Promise.all(Array.from(document.images).map(loaded)).then(() => window.print());
  }, [autoPrint]);

  const toggle = (s: OneSheetSection) => {
    const next = sections.includes(s) ? sections.filter((x) => x !== s) : allowed.filter((x) => x === s || sections.includes(x));
    if (!next.length) return;
    window.location.replace(oneSheetHref(window.location.pathname, next));
  };

  const onPrint = () => {
    trackOneSheet(sku, model, 'print', sections);
    window.print();
  };

  const onDownload = async () => {
    setBusy(true);
    trackOneSheet(sku, model, 'pdf', sections);
    window.location.assign(oneSheetPdfHref(window.location.pathname, sections));
    // the download does not navigate away; release the button after a moment
    setTimeout(() => setBusy(false), 4000);
  };

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Model summary options">
      <a className={styles.toolbarBack} href={pagePath}>
        ← Back to {model}
      </a>
      {allowed.length > 1 && <fieldset className={styles.toolbarSections}>
        <legend>Include</legend>
        {allowed.map((s) => (
          <label key={s}>
            <input type="checkbox" checked={sections.includes(s)} onChange={() => toggle(s)} /> {LABELS[s]}
          </label>
        ))}
      </fieldset>}
      <div className={styles.toolbarActions}>
        <button type="button" className="bobcat-button bobcat-button--secondary" onClick={onPrint}>
          Print
        </button>
        <button type="button" className="bobcat-button" onClick={onDownload} disabled={busy}>
          {busy ? 'Preparing PDF…' : 'Download PDF'}
        </button>
      </div>
    </div>
  );
};

export default OneSheetToolbar;
