import { JSX } from 'react';
import { OneSheetData, OneSheetSection } from 'lib/pim/one-sheet';
import OneSheetToolbar from './OneSheetToolbar';
import styles from './OneSheet.module.scss';

/**
 * The model one-sheet: a Letter-size print layout of a product page (src/lib/pim/one-sheet.ts). Not a Sitecore rendering:
 * the page route renders it instead of the layout when the product URL carries `?print=true`. On screen a toolbar (never
 * printed) picks the sections and prints or downloads the PDF.
 */
const OneSheet = ({
  data,
  sections,
  themeClass,
  autoPrint,
}: {
  data: OneSheetData;
  sections: OneSheetSection[];
  themeClass: string;
  autoPrint: boolean;
}): JSX.Element => {
  const show = (s: OneSheetSection) => sections.includes(s);
  const [hero, ...gallery] = data.images;
  // the full table only when it adds specs beyond the key-spec band
  const specCount = data.specGroups.reduce((n, g) => n + g.specs.length, 0);
  const asOf = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className={`${themeClass} ${styles.screen}`}>
      <OneSheetToolbar sku={data.sku} model={data.model} pagePath={data.pagePath} sections={sections} allowed={data.allowedSections} autoPrint={autoPrint} />

      <article className={`${styles.sheet} one-sheet-print`} aria-label={`${data.name} model summary`}>
        <header className={styles.header}>
          <span className={styles.wordmark}>Bobcat</span>
          <span className={styles.headerType}>{data.subtitle}</span>
          <span className={styles.headerModel}>{data.model}</span>
          {show('pricing') && data.price && <span className={styles.headerPrice}>Starting at {data.price}</span>}
        </header>

        <section className={styles.intro}>
          <div className={styles.introText}>
            <h1 className={styles.title}>{data.model}</h1>
            <p className={styles.subtitle}>{data.subtitle}</p>
            {data.tagline && <p className={styles.tagline}>{data.tagline}</p>}
            {data.summaryHtml && <div className={styles.summary} dangerouslySetInnerHTML={{ __html: data.summaryHtml }} />}
            {data.discontinued && <p className={styles.notice}>This model is no longer in production.</p>}
          </div>
          {hero && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.heroImage} src={hero.src} alt={hero.alt} />
          )}
        </section>

        {data.keySpecs.length > 0 && (
          <section className={styles.keySpecs} aria-label="Key specifications">
            {data.keySpecs.map((s) => (
              <div key={s.label} className={styles.keySpec}>
                <span className={styles.keySpecValue}>{s.value}</span>
                <span className={styles.keySpecLabel}>{s.label}</span>
              </div>
            ))}
          </section>
        )}

        {show('specs') && specCount > data.keySpecs.length && (
          <section className={styles.block}>
            <h2 className={styles.blockTitle}>Specifications</h2>
            <div className={styles.specColumns}>
              {data.specGroups.map((g) => (
                <table key={g.group} className={styles.specTable}>
                  <thead>
                    <tr>
                      <th colSpan={2}>{g.group}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.specs.map((s) => (
                      <tr key={s.label}>
                        <td>{s.label}</td>
                        <td>{s.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
          </section>
        )}

        {show('features') && (data.features.length > 0 || gallery.length > 0) && (
          <section className={styles.block}>
            <h2 className={styles.blockTitle}>Features</h2>
            <div className={styles.features}>
              {data.features.length > 0 && (
                <ul className={styles.featureList}>
                  {data.features.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
              {gallery.length > 0 && (
                <div className={styles.gallery}>
                  {gallery.map((g) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={g.src} src={g.src} alt={g.alt} />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {show('attachments') && data.attachments.length > 0 && (
          <section className={`${styles.block} ${styles.attachmentsBlock}`}>
            <h2 className={styles.blockTitle}>Compatible attachments</h2>
            {data.attachments.map((g) => (
              <div key={g.group} className={styles.attachmentGroup}>
                <h3>{g.group}</h3>
                <ul className={styles.attachmentList}>
                  {g.items.map((a) => (
                    <li key={`${g.group}-${a.model}`}>
                      {a.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.image} alt="" />
                      )}
                      <span>{a.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}

        <footer className={styles.footer}>
          <p>
            Model summary as of {asOf}. Specifications and prices are subject to change; see your Bobcat dealer for current
            details.
            {data.illustrative && ' Product data on this sheet is illustrative, for demonstration purposes.'}
          </p>
          <p className={styles.footerSku}>Model {data.sku}</p>
        </footer>
      </article>
    </div>
  );
};

export default OneSheet;
