'use client';

import { JSX, useEffect, useRef, useState } from 'react';
import { OneSheetSection } from 'lib/pim/one-sheet-sections';
import { oneSheetHref, oneSheetPdfHref } from './OneSheetToolbar';
import { trackOneSheet } from './track';

const LABELS: Record<OneSheetSection, string> = {
  specs: 'Specifications',
  features: 'Features',
  attachments: 'Compatible attachments',
  pricing: 'Pricing',
};

/**
 * "PDF Model Summary" on a product page (ProductHero): pick the sections, then view the one-sheet page, print it, or
 * download the server-generated PDF. Every choice is the same page (`?print=true`), so what a dealer prints, emails or
 * downloads is identical. Offers only the sections marketing allows for the model (`allowed`). Inert in Pages editing.
 */
const OneSheetButton = ({
  sku,
  model,
  allowed,
  isEditing,
}: {
  sku: string;
  model: string;
  allowed: OneSheetSection[];
  isEditing: boolean;
}): JSX.Element => {
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<OneSheetSection[]>(allowed);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const toggle = (s: OneSheetSection) =>
    setSections((cur) => (cur.includes(s) ? (cur.length > 1 ? cur.filter((x) => x !== s) : cur) : allowed.filter((x) => x === s || cur.includes(x))));

  const path = () => window.location.pathname;

  return (
    <div className="one-sheet-button" ref={ref}>
      <button
        type="button"
        className="bobcat-button bobcat-button--secondary one-sheet-button__toggle"
        aria-expanded={open}
        onClick={() => !isEditing && setOpen((o) => !o)}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
          <path d="M8 1v9m0 0L4.5 6.5M8 10l3.5-3.5M2 12v2.5h12V12" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
        PDF Model Summary
      </button>
      {open && (
        <div className="one-sheet-button__panel" role="dialog" aria-label={`${model} model summary`}>
          {allowed.length > 1 && <p className="one-sheet-button__title">Include in the {model} summary</p>}
          {allowed.length > 1 && allowed.map((s) => (
            <label key={s} className="one-sheet-button__option">
              <input type="checkbox" checked={sections.includes(s)} onChange={() => toggle(s)} /> {LABELS[s]}
            </label>
          ))}
          <div className="one-sheet-button__actions">
            <a
              className="bobcat-button"
              href={oneSheetPdfHref('', sections)}
              onClick={(e) => {
                e.preventDefault();
                trackOneSheet(sku, model, 'pdf', sections);
                window.location.assign(oneSheetPdfHref(path(), sections));
              }}
            >
              Download PDF
            </a>
            <a
              className="bobcat-button bobcat-button--secondary"
              href={oneSheetHref('', sections)}
              onClick={(e) => {
                e.preventDefault();
                trackOneSheet(sku, model, 'print', sections);
                window.open(oneSheetHref(path(), sections, '&autoprint=1'), '_blank', 'noopener');
              }}
            >
              Print
            </a>
            <a
              className="bobcat-arrow-link"
              href={oneSheetHref('', sections)}
              onClick={(e) => {
                e.preventDefault();
                window.location.assign(oneSheetHref(path(), sections));
              }}
            >
              View summary page
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

export default OneSheetButton;
