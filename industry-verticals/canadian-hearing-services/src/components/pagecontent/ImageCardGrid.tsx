import { JSX } from 'react';
import {
  Field,
  ImageField,
  LinkField,
  RichTextField,
  Text,
  RichText,
  Link,
  NextImage as ContentSdkImage,
} from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

/**
 * ImageCardGrid: a grid of N cards (photo, title, text, optional ASL video link, up to five links, one call to action).
 * Data comes from the rendering's ComponentQuery: the datasource Title and its children with their own fields
 * (fetched generically and looked up by field name).
 */

type JsonField<T> = { jsonValue: T } | undefined;

interface CardFields {
  Image?: ImageField;
  Title?: Field<string>;
  Text?: RichTextField;
  AslVideo?: LinkField;
  Link1?: LinkField;
  Link2?: LinkField;
  Link3?: LinkField;
  Link4?: LinkField;
  Link5?: LinkField;
  Cta?: LinkField;
}

interface ChildResult {
  id: string;
  fields?: { name: string; jsonValue: unknown }[];
}

export type ImageCardGridProps = ComponentProps & {
  fields: {
    data?: {
      datasource?: {
        id?: string;
        title?: JsonField<Field<string>>;
        children?: { results?: ChildResult[] };
      };
    };
  };
};

const toCard = (child: ChildResult): CardFields & { id: string } => {
  const card: Record<string, unknown> = { id: child.id };
  for (const f of child.fields ?? []) card[f.name] = f.jsonValue;
  return card as unknown as CardFields & { id: string };
};

const hasLink = (l?: LinkField): boolean => Boolean(l?.value?.href || l?.value?.text);

type Look = 'top' | 'left';

const AslPill = ({ link, label }: { link?: LinkField; label: string }): JSX.Element | null =>
  hasLink(link) ? (
    <Link field={link as LinkField} className="icg-asl" aria-label={label}>
      <span aria-hidden="true">ASL</span>
    </Link>
  ) : null;

const Card = ({ card, look, isEditing }: { card: CardFields & { id: string }; look: Look; isEditing: boolean }): JSX.Element => {
  const links = [card.Link1, card.Link2, card.Link3, card.Link4, card.Link5].filter((l) => hasLink(l));
  const titleText = card.Title?.value ?? '';
  return (
    <li className={`icg-card icg-card--${look}`}>
      {(card.Image?.value?.src || isEditing) && (
        <div className="icg-media">
          <ContentSdkImage field={card.Image} className="icg-image" />
        </div>
      )}
      <div className="icg-body">
        <AslPill link={card.AslVideo} label={`ASL video${titleText ? `: ${titleText}` : ''} (American Sign Language)`} />
        {(titleText || isEditing) && (
          <h3 className="icg-title">
            <Text field={card.Title} />
          </h3>
        )}
        {(card.Text?.value || isEditing) && <RichText field={card.Text} className="icg-text" />}
        {links.length > 0 && (
          <ul className="icg-links">
            {links.map((l, i) => (
              <li key={i}>
                <Link field={l as LinkField} />
              </li>
            ))}
          </ul>
        )}
        {hasLink(card.Cta) && (
          <div className="icg-cta">
            <Link field={card.Cta as LinkField} className="icg-button" />
          </div>
        )}
      </div>
    </li>
  );
};

const Grid = (props: ImageCardGridProps, look: Look, variantClass: string): JSX.Element | null => {
  const ds = props.fields?.data?.datasource;
  const isEditing = Boolean(props.page?.mode?.isEditing);
  if (!ds && !isEditing) return null;
  const cards = (ds?.children?.results ?? []).map(toCard);
  const title = ds?.title?.jsonValue;
  const id = props.params?.RenderingIdentifier;
  const headingId = `icg-heading-${ds?.id ?? id ?? 'x'}`;
  return (
    <section
      className={`component image-card-grid ${variantClass} ${props.params?.styles ?? ''}`}
      id={id || undefined}
      aria-labelledby={title?.value ? headingId : undefined}
    >
      <div className="container">
        {(title?.value || isEditing) && (
          <h2 className="icg-heading" id={headingId}>
            <Text field={title} />
          </h2>
        )}
        <ul className={`icg-grid icg-grid--${look}`}>
          {cards.map((c) => (
            <Card key={c.id} card={c} look={look} isEditing={isEditing} />
          ))}
        </ul>
      </div>
    </section>
  );
};

export const Default = (props: ImageCardGridProps): JSX.Element | null => Grid(props, 'top', 'icg-default');
export const Chs = (props: ImageCardGridProps): JSX.Element | null => Grid(props, 'top', 'icg-chs');
export const ChsImageTop = (props: ImageCardGridProps): JSX.Element | null => Grid(props, 'top', 'icg-chs icg-chs--image-top');
export const ChsImageLeft = (props: ImageCardGridProps): JSX.Element | null => Grid(props, 'left', 'icg-chs icg-chs--image-left');
