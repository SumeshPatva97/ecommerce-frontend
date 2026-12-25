import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderApp } from '../renderApp';

/** The home page with the category navigation loaded. */
async function openHome() {
  const app = renderApp('/');
  const nav = await screen.findByRole('navigation', { name: 'Main' });
  const toggle = await within(nav).findByRole('button', { name: 'Earrings sub-categories' });
  const panel = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
  if (panel === null) throw new Error('The button controls no panel.');
  return { ...app, nav, toggle, panel };
}

const isShown = (panel: HTMLElement): boolean => panel.classList.contains('block');

describe('shell accessibility', () => {
  it('starts with a skip link to the main landmark', async () => {
    const { user } = renderApp('/');
    await screen.findByRole('link', { name: 'Demo Jewels home' });

    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#main');
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('puts the announcement in a named region', async () => {
    renderApp('/');
    const region = await screen.findByRole('region', { name: 'Announcement' });
    expect(region).toHaveTextContent('Free shipping on orders above ₹999');
  });

  describe('category menu (desktop)', () => {
    it('is a disclosure: the button says whether its panel is open, and controls it', async () => {
      const { user, toggle, panel } = await openHome();
      // A category without children has a link only.
      expect(screen.queryByRole('button', { name: 'Necklaces sub-categories' })).toBeNull();
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(isShown(panel)).toBe(false);
      // Closed, the links stay in the page (pre-rendered HTML), only hidden.
      expect(within(panel).getByRole('link', { name: 'Jhumkas' })).toHaveAttribute(
        'href',
        '/c/jhumkas',
      );

      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(isShown(panel)).toBe(true);

      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    it('opens with ↓ on the first link, and Escape closes it and returns the focus', async () => {
      const { user, toggle, panel } = await openHome();
      act(() => toggle.focus());

      await user.keyboard('{ArrowDown}');
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await waitFor(() =>
        expect(within(panel).getByRole('link', { name: 'Jhumkas' })).toHaveFocus(),
      );

      await user.keyboard('{Escape}');
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(isShown(panel)).toBe(false);
      expect(toggle).toHaveFocus();
    });

    it('closes when the focus leaves the category', async () => {
      const { user, toggle, panel } = await openHome();
      act(() => toggle.focus());
      await user.keyboard('{Enter}');
      expect(toggle).toHaveAttribute('aria-expanded', 'true');

      // The focus moving into the panel keeps it open…
      act(() => within(panel).getByRole('link', { name: 'Studs' }).focus());
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      // …moving to the next category closes it.
      act(() => screen.getAllByRole('link', { name: 'Necklaces' })[0]!.focus());
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    it('opens on hover, and Escape dismisses it without moving the pointer', async () => {
      const { user, toggle, panel } = await openHome();
      const entry = toggle.closest('li')!;

      await user.hover(entry);
      expect(isShown(panel)).toBe(true);
      // A click on the button of a panel the pointer opened does not close it again.
      await user.click(toggle);
      expect(isShown(panel)).toBe(true);

      await user.keyboard('{Escape}');
      expect(isShown(panel)).toBe(false);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');

      await user.unhover(entry);
      await user.hover(entry);
      expect(isShown(panel)).toBe(true);
      await user.unhover(entry);
      expect(isShown(panel)).toBe(false);
    });

    it('closes once a link in the panel is followed', async () => {
      const { user, toggle, panel, location } = await openHome();
      await user.click(toggle);
      await user.click(within(panel).getByRole('link', { name: 'Studs' }));
      await waitFor(() => expect(location()).toBe('/c/studs'));
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('menu drawer (mobile)', () => {
    it('Escape closes it and the focus goes back to the menu button', async () => {
      const { user } = renderApp('/');
      const opener = await screen.findByRole('button', { name: 'Open menu' });
      await user.click(opener);
      const drawer = screen.getByRole('dialog', { name: 'Menu' });
      expect(drawer).toHaveAttribute('open');

      // What a browser does on Escape in a modal dialog: a cancellable "cancel" event.
      act(() => {
        fireEvent(drawer, new Event('cancel', { cancelable: true }));
      });
      expect(drawer).not.toHaveAttribute('open');
      expect(opener).toHaveFocus();
    });

    it('the close button returns the focus to the menu button too', async () => {
      const { user } = renderApp('/');
      const opener = await screen.findByRole('button', { name: 'Open menu' });
      await user.click(opener);
      await user.click(screen.getByRole('button', { name: 'Close menu' }));
      expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
      expect(opener).toHaveFocus();
    });
  });

  it('the header search is a combobox in a search landmark, with a listbox to control', async () => {
    renderApp('/');
    const [box] = await screen.findAllByRole('combobox', { name: 'Search jewellery' });
    expect(box!.closest('form')).toHaveAttribute('role', 'search');
    expect(box).toHaveAttribute('aria-expanded', 'false');
    const listbox = document.getElementById(box!.getAttribute('aria-controls') ?? '');
    expect(listbox).toHaveAttribute('role', 'listbox');
  });
});
