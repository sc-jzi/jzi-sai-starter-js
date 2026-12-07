'use client';

import { JSX } from 'react';
import { ComponentProps } from 'lib/component-props';

/**
 * AccountMenu: Log in | Register | Cart, as on the prospect's eyebrow bar. Not CMS driven (header chrome):
 * the links live in this config.
 */
const ACCOUNT_LINKS = {
  login: { label: 'Log in', href: '/log-in' },
  register: { label: 'Register', href: '/register' },
  cart: { label: 'Cart', href: '/store' },
};

const CartIcon = (): JSX.Element => (
  <svg aria-hidden="true" focusable="false" width="20" height="18" viewBox="0 0 24 22" fill="currentColor">
    <path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM0 0v2h3l3.6 7.6-1.4 2.4c-.8 1.4.2 3 1.8 3h12v-2H7l1.1-2h7.5c.8 0 1.4-.4 1.8-1L21 3H5.2L4.3 0H0Z" />
  </svg>
);

const Menu = (props: ComponentProps, variantClass: string): JSX.Element => (
  <nav className={`component account-menu ${variantClass} ${props.params?.styles ?? ''}`} aria-label="Account">
    <ul className="am-list">
      <li>
        <a href={ACCOUNT_LINKS.login.href}>{ACCOUNT_LINKS.login.label}</a>
      </li>
      <li className="am-sep" aria-hidden="true">
        |
      </li>
      <li>
        <a href={ACCOUNT_LINKS.register.href}>{ACCOUNT_LINKS.register.label}</a>
      </li>
      <li>
        <a href={ACCOUNT_LINKS.cart.href} className="am-cart">
          <CartIcon />
          <span>{ACCOUNT_LINKS.cart.label}</span>
        </a>
      </li>
    </ul>
  </nav>
);

export const Default = (props: ComponentProps): JSX.Element => Menu(props, 'am-default');
export const Chs = (props: ComponentProps): JSX.Element => Menu(props, 'am-chs');
