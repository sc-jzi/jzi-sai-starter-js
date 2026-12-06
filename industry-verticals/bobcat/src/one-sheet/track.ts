'use client';

import { event } from '@sitecore-content-sdk/events';

/**
 * MODEL_SHEET_DOWNLOAD: a visitor printed or downloaded a model one-sheet (the secondary conversion). A CDP custom event
 * with the model and the chosen sections, for goals, audiences and personalization conditions. Off in development, like
 * the page view (CdpPageView); events that are not initialised reject, which is expected.
 */
export const trackOneSheet = (
  sku: string,
  model: string,
  format: 'print' | 'pdf',
  sections: readonly string[]
): void => {
  if (process.env.NODE_ENV === 'development') return;
  event({
    type: 'MODEL_SHEET_DOWNLOAD',
    channel: 'WEB',
    currency: 'USD',
    language: document.documentElement.lang || 'en',
    page: model,
    extensionData: { sku, model, format, sections: sections.join(',') },
  }).catch((e) => console.debug(e));
};
