'use client';

import { JSX, useEffect, useState } from 'react';
import { ComponentProps } from 'lib/component-props';

/**
 * TextSizeControl: three "A" buttons that scale the page text (100%, 112.5%, 125%) by setting the root font size.
 * Not CMS driven (header chrome); the choice is kept in localStorage so it survives navigation.
 */
const SIZES = [
  { key: 'normal', label: 'Normal text size', scale: '100%' },
  { key: 'large', label: 'Large text size', scale: '112.5%' },
  { key: 'larger', label: 'Largest text size', scale: '125%' },
];
const STORAGE_KEY = 'chs-text-size';

const Control = (props: ComponentProps, variantClass: string): JSX.Element => {
  const [size, setSize] = useState('normal');

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && SIZES.some((s) => s.key === saved)) setSize(saved);
  }, []);

  useEffect(() => {
    const s = SIZES.find((x) => x.key === size) ?? SIZES[0];
    document.documentElement.style.fontSize = s.scale;
    window.localStorage.setItem(STORAGE_KEY, size);
  }, [size]);

  return (
    <div className={`component text-size-control ${variantClass} ${props.params?.styles ?? ''}`} role="group" aria-labelledby="tsc-label">
      <span id="tsc-label" className="tsc-label">
        Text size
      </span>
      <div className="tsc-buttons">
        {SIZES.map((s, i) => (
          <button
            key={s.key}
            type="button"
            className={`tsc-button tsc-button--${i}`}
            aria-pressed={size === s.key}
            aria-label={s.label}
            onClick={() => setSize(s.key)}
          >
            <span aria-hidden="true">A</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const Default = (props: ComponentProps): JSX.Element => Control(props, 'tsc-default');
export const Chs = (props: ComponentProps): JSX.Element => Control(props, 'tsc-chs');
