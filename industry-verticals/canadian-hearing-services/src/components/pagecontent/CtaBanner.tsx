'use client';

import { JSX } from 'react';
import {
  Field,
  ImageField,
  RichTextField,
  Text,
  RichText,
  Link,
  LinkField,
  useSitecore,
  NextImage,
} from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';
import { DottedAccent } from 'components/non-sitecore/DottedAccent';
import { IconAccent } from 'components/non-sitecore/IconAccent';
import useVisibility from 'src/hooks/useVisibility';

interface Fields {
  Eyebrow: Field<string>;
  Title: Field<string>;
  Text: RichTextField;
  Link: LinkField;
  Image: ImageField;
  Icon: ImageField;
}

export type CtaBannerProps = ComponentProps & {
  params: { [key: string]: string };
  fields: Fields;
};

export const Default = (props: CtaBannerProps): JSX.Element => {
  const id = props.params.RenderingIdentifier;
  const { page } = useSitecore();
  const isPageEditing = page.mode.isEditing;
  const [isVisible, domRef] = useVisibility();
  const sxaStyles = `${props.params?.styles || ''}`;

  return (
    <div
      className={`component cta-banner component-spaced ${sxaStyles}`}
      id={id ? id : undefined}
      ref={domRef}
    >
      <div className="container container-widest-fluid">
        <div className="container">
          <div className="row row-gap-4 main-content align-items-center">
            <div className="col-lg-6">
              <IconAccent image={props.fields.Icon} inverted />
              <div className="content-wrapper">
                <h6 className="eyebrow-accent">
                  <Text field={props.fields.Eyebrow} />
                </h6>
                <h1 className="display-4 fw-bold mb-3">
                  <Text field={props.fields.Title} />
                </h1>
                <div className="fs-5">
                  <RichText field={props.fields.Text} className="text-content" />

                  {(isPageEditing || props.fields?.Link?.value?.href) && (
                    <Link field={props.fields.Link} className="button button-main mt-3" />
                  )}
                </div>
              </div>
            </div>
            <div className="col-md-10 mx-auto col-lg-6 mx-lg-0">
              <div className="image-wrapper">
                <DottedAccent className="dotted-accent-top" />
                <NextImage
                  field={props.fields.Image}
                  className={`d-block mx-lg-auto img-fluid ${
                    !isPageEditing ? `fade-section ${isVisible ? 'is-visible' : ''}` : ''
                  }`}
                  width={800}
                  height={800}
                />
                <DottedAccent className="dotted-accent-bottom" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LargeImage = (props: CtaBannerProps): JSX.Element => {
  const id = props.params.RenderingIdentifier;
  const { page } = useSitecore();
  const isPageEditing = page.mode.isEditing;
  const [isVisible, domRef] = useVisibility();
  const sxaStyles = `${props.params?.styles || ''}`;

  return (
    <div
      className={`component cta-banner component-spaced with-large-image with-dotted-accents ${sxaStyles}`}
      id={id ? id : undefined}
      ref={domRef}
    >
      <div className="container container-widest-fluid">
        <div className="row row-gap-4 main-content align-items-center">
          <div className="col-lg-6">
            <div className="content-column">
              <IconAccent image={props.fields.Icon} inverted />
              <div className="content-wrapper">
                <h6 className="eyebrow-accent">
                  <Text field={props.fields.Eyebrow} />
                </h6>
                <h1 className="display-4 fw-bold mb-3">
                  <Text field={props.fields.Title} />
                </h1>
                <div className="fs-5">
                  <RichText field={props.fields.Text} className="text-content" />

                  {(isPageEditing || props.fields?.Link?.value?.href) && (
                    <Link field={props.fields.Link} className="button button-main mt-3" />
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-10 mx-auto col-lg-6 mx-lg-0">
            <div className="image-wrapper">
              <DottedAccent className="dotted-accent-top" />
              <NextImage
                field={props.fields.Image}
                className={`d-block mx-lg-auto img-fluid ${
                  !isPageEditing ? `fade-section ${isVisible ? 'is-visible' : ''}` : ''
                }`}
                width={850}
                height={850}
              />
              <DottedAccent className="dotted-accent-bottom" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* Canadian Hearing Services variants: a light card with the photo on one side (ImageRight / ImageLeft) or a photo column
   beside a grey panel (ImageLeftPanel). Only the elements the prospect's sections show are rendered. */
type ChsCtaLook = 'right' | 'left' | 'panel' | 'plain' | 'band';

const ChsCta = (props: CtaBannerProps, look: ChsCtaLook): JSX.Element => {
  const id = props.params?.RenderingIdentifier;
  const { page } = useSitecore();
  const isEditing = Boolean(page?.mode?.isEditing);
  const f = props.fields;
  return (
    <section
      className={`component cta-banner chs-cta chs-cta--${look === 'plain' || look === 'band' ? `left chs-cta--${look}` : look} variant-chs ${props.params?.styles || ''}`}
      id={id ? id : undefined}
    >
      <div className="chs-cta__card">
        {(f?.Image?.value?.src || isEditing) && (
          <div className="chs-cta__media">
            <NextImage field={f?.Image} width={look === 'panel' ? 470 : 556} height={look === 'panel' ? 664 : 370} />
          </div>
        )}
        <div className="chs-cta__body">
          {(f?.Title?.value || isEditing) && (
            <h2 className="chs-cta__title">
              <Text field={f?.Title} />
            </h2>
          )}
          {(f?.Text?.value || isEditing) && <RichText field={f?.Text} className="chs-cta__text" />}
          {(f?.Link?.value?.href || isEditing) && (
            <Link field={f?.Link} className={`chs-button ${look === 'panel' ? 'chs-button--outline' : 'chs-button--solid'}`} />
          )}
        </div>
      </div>
    </section>
  );
};

export const ChsImageRight = (props: CtaBannerProps): JSX.Element => ChsCta(props, 'right');
export const ChsImageLeft = (props: CtaBannerProps): JSX.Element => ChsCta(props, 'left');
export const ChsImageLeftPanel = (props: CtaBannerProps): JSX.Element => ChsCta(props, 'panel');
/* photo left beside the text on the page background, no card (the live bands that have no panel) */
export const ChsImageLeftPlain = (props: CtaBannerProps): JSX.Element => ChsCta(props, 'plain');
/* a narrow light-grey band: photo left, large title, Rich Text (subheading, paragraphs) right (the store's sale banner) */
export const ChsImageLeftBand = (props: CtaBannerProps): JSX.Element => ChsCta(props, 'band');
export const Chs = (props: CtaBannerProps): JSX.Element => ChsCta(props, 'right');
