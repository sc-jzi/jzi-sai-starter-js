'use client';

import { useState, JSX } from 'react';
import {
  ComponentParams,
  ComponentRendering,
  Field,
  ImageField,
  RichTextField,
  LinkField,
  Text,
  Link,
  RichText,
  useSitecore,
  NextImage,
} from '@sitecore-content-sdk/nextjs';

interface Fields {
  Title: Field<string>;
  Text: RichTextField;
  Image: ImageField;
  Link: LinkField;
  Video: ImageField;
}

export type CarouselItemProps = {
  id: string;
  fields: Fields;
};

interface CarouselComponentProps {
  rendering: ComponentRendering & { params: ComponentParams };
  params: ComponentParams;
  fields: {
    items: CarouselItemProps[];
  };
}

export const Default = (props: CarouselComponentProps): JSX.Element => {
  const id = props.params.RenderingIdentifier;
  const [index, setIndex] = useState(0);
  const { page } = useSitecore();
  const isPageEditing = page.mode.isEditing;

  const handleNext = () => {
    setIndex((prevIndex) => (prevIndex < props.fields.items.length - 1 ? prevIndex + 1 : 0));
  };

  const handlePrev = () => {
    setIndex((prevIndex) => (prevIndex > 0 ? prevIndex - 1 : props.fields.items.length - 1));
  };

  const sxaStyles = `${props.params?.styles || ''}`;

  return (
    <section className={`component carousel ${sxaStyles}`} id={id ? id : undefined}>
      <div className="carousel-inner">
        {props.fields.items.map((item, i) => (
          <div key={i} className={'carousel-item ' + (i == index ? 'active' : '')}>
            {!isPageEditing && item.fields?.Video?.value?.src ? (
              <video
                className="object-fit-cover d-block w-100 h-100"
                key={item.id}
                autoPlay={true}
                loop={true}
                muted
                playsInline
                poster={item.fields.Image?.value?.src}
              >
                <source src={item.fields.Video.value.src} type="video/webm" />
              </video>
            ) : (
              <NextImage
                field={item.fields.Image}
                className="object-fit-cover d-block w-100 h-100"
                width={1920}
                height={800}
              />
            )}

            <div className="side-content">
              <div className="container">
                <div className="col-lg-5 col-md-6 offset-md-6 offset-lg-7">
                  <h1 className="display-6 fw-bold">
                    <Text field={item.fields.Title}></Text>
                  </h1>
                  <RichText field={item.fields.Text}></RichText>
                  {!isPageEditing && item.fields?.Link?.value?.href && (
                    <Link field={item.fields.Link} className="button button-accent"></Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <ol className="carousel-indicators">
        {props.fields.items.map((_item, i) => (
          <li
            key={i}
            aria-label="Slide"
            className={i == index ? 'active' : ''}
            onClick={() => setIndex(i)}
          ></li>
        ))}
      </ol>
      <button
        className="carousel-control-prev"
        type="button"
        data-bs-target="#carouselExampleCaptions"
        data-bs-slide="prev"
        onClick={handlePrev}
      >
        <span className="carousel-control-prev-icon" aria-hidden="true">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor">
            <path d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z" />
          </svg>
        </span>
        <span className="visually-hidden">Previous</span>
      </button>
      <button
        className="carousel-control-next"
        type="button"
        data-bs-target="#carouselExampleCaptions"
        data-bs-slide="next"
        onClick={handleNext}
      >
        <span className="carousel-control-next-icon" aria-hidden="true">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor">
            <path d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z" />
          </svg>
        </span>
        <span className="visually-hidden">Next</span>
      </button>
    </section>
  );
};

/* Canadian Hearing Services variants. Accessible slider: region with roledescription, labelled slides, real buttons for
   previous / next and for each slide dot (aria-current), no autoplay (nothing moves without the visitor). */
type ChsSliderLook = 'hero' | 'product';

const ChsChevron = ({ dir }: { dir: 'prev' | 'next' }): JSX.Element => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="22" height="22" fill="currentColor">
    {dir === 'prev' ? (
      <path d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z" />
    ) : (
      <path d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z" />
    )}
  </svg>
);

const ChsSlider = (props: CarouselComponentProps, look: ChsSliderLook): JSX.Element => {
  const id = props.params?.RenderingIdentifier;
  const [index, setIndex] = useState(0);
  const { page } = useSitecore();
  const isEditing = Boolean(page?.mode?.isEditing);
  const items = props.fields?.items ?? [];
  const count = items.length;
  const go = (i: number) => setIndex(((i % count) + count) % count);
  const label = look === 'hero' ? 'Featured' : 'Shop by category';

  return (
    <section
      className={`component carousel chs-slider chs-slider--${look} variant-chs ${props.params?.styles || ''}`}
      id={id ? id : undefined}
      aria-roledescription="carousel"
      aria-label={label}
    >
      <div className="chs-slider__frame">
        {look === 'product' && count > 1 && (
          <button type="button" className="chs-slider__arrow chs-slider__arrow--prev" onClick={() => go(index - 1)}>
            <ChsChevron dir="prev" />
            <span className="visually-hidden">Previous slide</span>
          </button>
        )}
        <div className="chs-slider__track" aria-live="polite">
          {items.map((item, i) => {
            // Pages shows the slider as the site does: one slide at a time; authors move between slides with the arrows / numbers
            // and edit each slide in place (isEditing only adds placeholders for empty fields, never changes the layout)
            const active = i === index;
            return (
              <div
                key={item.id ?? i}
                className={`chs-slide${active ? ' is-active' : ''}`}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                hidden={!active}
              >
                <div className="chs-slide__media">
                  <NextImage field={item.fields?.Image} width={look === 'hero' ? 591 : 296} height={look === 'hero' ? 360 : 296} />
                </div>
                <div className="chs-slide__panel">
                  {(item.fields?.Title?.value || isEditing) && (
                    <h2 className="chs-slide__title">
                      <Text field={item.fields?.Title} />
                    </h2>
                  )}
                  {(item.fields?.Text?.value || isEditing) && (
                    <RichText field={item.fields?.Text} className="chs-slide__text" />
                  )}
                  {(item.fields?.Link?.value?.href || isEditing) && (
                    <Link field={item.fields?.Link} className="chs-slide__button" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {look === 'product' && count > 1 && (
          <button type="button" className="chs-slider__arrow chs-slider__arrow--next" onClick={() => go(index + 1)}>
            <ChsChevron dir="next" />
            <span className="visually-hidden">Next slide</span>
          </button>
        )}
      </div>
      {look === 'hero' && count > 1 && (
        <div className="chs-slider__dots">
          {items.map((_item, i) => (
            <button
              key={i}
              type="button"
              className="chs-slider__dot"
              aria-current={i === index ? 'true' : undefined}
              onClick={() => go(i)}
            >
              <span className="visually-hidden">Show slide </span>
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export const ChsHeroSlider = (props: CarouselComponentProps): JSX.Element => ChsSlider(props, 'hero');
export const ChsProductSlider = (props: CarouselComponentProps): JSX.Element => ChsSlider(props, 'product');
export const Chs = (props: CarouselComponentProps): JSX.Element => ChsSlider(props, 'hero');
