'use client';

import { JSX, useId, useMemo, useState } from 'react';
import {
  Field,
  ImageField,
  LinkField,
  Text,
  Link,
  NextImage as ContentSdkImage,
  useSitecore,
} from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

/**
 * ProductListing: a searchable, filterable product grid. Products are the datasource's children (ComponentQuery,
 * fields fetched generically and looked up by name). Search and category filter run in the browser.
 */
type JsonField<T> = { jsonValue: T } | undefined;

interface ProductFields {
  Image?: ImageField;
  Title?: Field<string>;
  Category?: Field<string>;
  Price?: Field<string>;
  ListPrice?: Field<string>;
  Link?: LinkField;
}

interface ChildResult {
  id: string;
  fields?: { name: string; jsonValue: unknown }[];
}

export type ProductListingProps = ComponentProps & {
  fields: {
    data?: {
      datasource?: {
        id?: string;
        title?: JsonField<Field<string>>;
        searchPlaceholder?: JsonField<Field<string>>;
        emptyText?: JsonField<Field<string>>;
        children?: { results?: ChildResult[] };
      };
    };
  };
};

const toProduct = (child: ChildResult): ProductFields & { id: string } => {
  const p: Record<string, unknown> = { id: child.id };
  for (const f of child.fields ?? []) p[f.name] = f.jsonValue;
  return p as unknown as ProductFields & { id: string };
};

const Listing = (props: ProductListingProps, variantClass: string): JSX.Element | null => {
  const { page } = useSitecore();
  const isEditing = Boolean(page?.mode?.isEditing);
  const ds = props.fields?.data?.datasource;
  const products = useMemo(() => (ds?.children?.results ?? []).map(toProduct), [ds]);
  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.Category?.value).filter((c): c is string => Boolean(c)))),
    [products]
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const searchId = useId();
  if (!ds && !isEditing) return null;

  const q = query.trim().toLowerCase();
  const shown = products.filter(
    (p) => (!category || p.Category?.value === category) && (!q || (p.Title?.value ?? '').toLowerCase().includes(q))
  );
  const id = props.params?.RenderingIdentifier;
  const placeholder = ds?.searchPlaceholder?.jsonValue?.value || 'Search products';

  return (
    <section className={`component product-listing ${variantClass} ${props.params?.styles ?? ''}`} id={id || undefined}>
      <div className="container">
        {(ds?.title?.jsonValue?.value || isEditing) && (
          <h2 className="pl-heading">
            <Text field={ds?.title?.jsonValue} />
          </h2>
        )}
        <div className="pl-layout">
          <aside className="pl-filters" aria-label="Filter products">
            <label htmlFor={searchId} className="pl-label">
              Search
            </label>
            <input
              id={searchId}
              type="search"
              className="pl-search"
              placeholder={placeholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {categories.length > 0 && (
              <fieldset className="pl-categories">
                <legend className="pl-label">Category</legend>
                <ul>
                  <li>
                    <button type="button" aria-pressed={category === ''} onClick={() => setCategory('')}>
                      All products
                    </button>
                  </li>
                  {categories.map((c) => (
                    <li key={c}>
                      <button type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>
                        {c}
                      </button>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
          </aside>
          <div className="pl-results">
            <p className="pl-count" aria-live="polite">
              {shown.length} {shown.length === 1 ? 'product' : 'products'}
            </p>
            {shown.length === 0 ? (
              <p className="pl-empty">
                <Text field={ds?.emptyText?.jsonValue} />
              </p>
            ) : (
              <ul className="pl-grid">
                {shown.map((p) => (
                  <li key={p.id} className="pl-card">
                    <div className="pl-media">
                      <ContentSdkImage field={p.Image} className="pl-image" />
                    </div>
                    <h3 className="pl-title">
                      {p.Link?.value?.href ? (
                        <Link field={p.Link} className="pl-title-link">
                          <Text field={p.Title} />
                        </Link>
                      ) : (
                        <Text field={p.Title} />
                      )}
                    </h3>
                    <div className="pl-prices">
                      {p.ListPrice?.value && (
                        <span className="pl-list-price">
                          List Price: <s><Text field={p.ListPrice} /></s>
                        </span>
                      )}
                      {p.Price?.value && (
                        <span className="pl-price">
                          <span className="visually-hidden">Price: </span>
                          <Text field={p.Price} />
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export const Default = (props: ProductListingProps): JSX.Element | null => Listing(props, 'pl-default');
export const Chs = (props: ProductListingProps): JSX.Element | null => Listing(props, 'pl-chs');
