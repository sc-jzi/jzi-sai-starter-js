'use client';

import { JSX, useId, useState } from 'react';
import {
  Field,
  LinkField,
  RichTextField,
  Text,
  RichText,
  Link,
  useSitecore,
} from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

/**
 * AppointmentBooking: heading, rich text (appointment types), a three-step booking panel and a small-print note.
 * The booking panel is drawn in code (demo stand-in for the clinic booking widget); its final step links to BookingLink.
 */
interface Fields {
  Title?: Field<string>;
  Text?: RichTextField;
  Note?: Field<string>;
  BookingLink?: LinkField;
}

export type AppointmentBookingProps = ComponentProps & { fields: Fields };

const STEPS = ['Choose appointment', 'Your info', 'Confirmation'];

const BookingPanel = ({ link }: { link?: LinkField }): JSX.Element => {
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState<string>('');
  const groupId = useId();
  return (
    <div className="ab-panel">
      <ol className="ab-steps" aria-label="Booking steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'is-current' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
            {s}
          </li>
        ))}
      </ol>
      <div className="ab-step-body" aria-live="polite">
        {step === 0 && (
          <fieldset>
            <legend className="ab-question">Have you visited our clinics before?</legend>
            {[
              { v: 'no', t: 'No', d: 'This is my first visit' },
              { v: 'yes', t: 'Yes', d: 'I am a returning client' },
            ].map((o) => (
              <label key={o.v} className={`ab-option ${visited === o.v ? 'is-selected' : ''}`}>
                <input type="radio" name={`${groupId}-visited`} value={o.v} checked={visited === o.v} onChange={() => setVisited(o.v)} />
                <span className="ab-option-title">{o.t}</span>
                <span className="ab-option-text">{o.d}</span>
              </label>
            ))}
            <button type="button" className="ab-next" disabled={!visited} onClick={() => setStep(1)}>
              Continue
            </button>
          </fieldset>
        )}
        {step === 1 && (
          <div>
            <p className="ab-question">Your information</p>
            <p>Next you choose a clinic and a time, then enter your contact details.</p>
            <div className="ab-actions">
              <button type="button" className="ab-back" onClick={() => setStep(0)}>
                Back
              </button>
              <button type="button" className="ab-next" onClick={() => setStep(2)}>
                Continue
              </button>
            </div>
          </div>
        )}
        {step === 2 && (
          <div>
            <p className="ab-question">Almost done</p>
            <p>Finish your booking with our clinic team.</p>
            <div className="ab-actions">
              <button type="button" className="ab-back" onClick={() => setStep(1)}>
                Back
              </button>
              {link?.value?.href && <Link field={link} className="ab-next" />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const Booking = (props: AppointmentBookingProps, variantClass: string): JSX.Element | null => {
  const { page } = useSitecore();
  const isEditing = Boolean(page?.mode?.isEditing);
  const f = props.fields;
  if (!f && !isEditing) return null;
  const id = props.params?.RenderingIdentifier;
  return (
    <section className={`component appointment-booking ${variantClass} ${props.params?.styles ?? ''}`} id={id || undefined}>
      <div className="container">
        <div className="ab-box">
          {(f?.Title?.value || isEditing) && (
            <h2 className="ab-title">
              <Text field={f?.Title} />
            </h2>
          )}
          {(f?.Text?.value || isEditing) && <RichText field={f?.Text} className="ab-text" />}
          <BookingPanel link={f?.BookingLink} />
          {isEditing && (
            <p className="ab-edit-link">
              Booking link: <Link field={f?.BookingLink as LinkField} />
            </p>
          )}
        </div>
        {(f?.Note?.value || isEditing) && (
          <p className="ab-note">
            <Text field={f?.Note} />
          </p>
        )}
      </div>
    </section>
  );
};

export const Default = (props: AppointmentBookingProps): JSX.Element | null => Booking(props, 'ab-default');
export const Chs = (props: AppointmentBookingProps): JSX.Element | null => Booking(props, 'ab-chs');
