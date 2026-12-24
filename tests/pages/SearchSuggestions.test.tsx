import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { autocomplete, jhumkaSuggestions, noSuggestions } from '../msw/discovery';
import { errorEnvelope } from '../msw/fixtures';
import { HttpResponse, requests } from '../msw/server';
import { renderApp } from '../renderApp';

/** The header shows the search form twice (wide and narrow layout); the tests type in the first. */
async function openHome() {
  const app = renderApp('/');
  const boxes = await screen.findAllByRole('combobox', { name: 'Search jewellery' });
  return { ...app, box: boxes[0]!, otherBox: boxes[1]! };
}

const suggestionRequests = (): string[] =>
  requests.filter((r) => r.startsWith('/search/autocomplete'));
const list = () => screen.findByRole('listbox', { name: 'Search suggestions' });
const optionNames = (listbox: HTMLElement): string[] =>
  within(listbox)
    .getAllByRole('option')
    .map((option) => option.textContent ?? '');
const pause = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

describe('search suggestions in the header', () => {
  it('suggests categories, brands and products for what was typed, as a combobox with a listbox', async () => {
    autocomplete();
    const { user, box } = await openHome();
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(box).toHaveAttribute('aria-autocomplete', 'list');

    await user.type(box, 'jh');
    const listbox = await list();

    expect(box).toHaveAttribute('aria-expanded', 'true');
    expect(box).toHaveAttribute('aria-controls', listbox.id);
    expect(box).not.toHaveAttribute('aria-activedescendant');
    expect(optionNames(listbox)).toEqual([
      'Jhumkas',
      'Jhumka House',
      'Kundan Pearl Jhumkas₹2,249',
      'Silver Temple Jhumka',
      'See all results for “jh”',
    ]);
    expect(within(listbox).getByRole('group', { name: 'Categories' })).toBeInTheDocument();
    expect(within(listbox).getByRole('group', { name: 'Brands' })).toBeInTheDocument();
    expect(within(listbox).getByRole('group', { name: 'Products' })).toBeInTheDocument();
    // The API sends no query completions yet, so that group is absent.
    expect(within(listbox).queryByRole('group', { name: 'Suggestions' })).not.toBeInTheDocument();

    const links = within(listbox).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/c/jhumkas',
      '/brands/jhumka-house',
      '/p/kundan-pearl-jhumkas',
      '/p/silver-temple-jhumka',
      '/search?q=jh',
    ]);
    // Focus stays in the field: the rows are no tab stops.
    for (const link of links) expect(link).toHaveAttribute('tabindex', '-1');
    // The typed text is set in bold inside a suggestion.
    expect(within(listbox).getAllByText('Jh', { selector: 'span' })).toHaveLength(4);
    expect(suggestionRequests()).toEqual(['/search/autocomplete?q=jh']);
  });

  it('waits for a pause in typing and for two characters', async () => {
    autocomplete();
    const { user, box } = await openHome();

    await user.type(box, 'j');
    await pause(400);
    expect(suggestionRequests()).toEqual([]);

    // Typed in one go: only the finished term is asked for, not every prefix.
    await user.type(box, 'humka');
    await list();
    expect(suggestionRequests()).toEqual(['/search/autocomplete?q=jhumka']);

    // Spaces around the term are not sent and do not count towards the two characters.
    await user.clear(box);
    await user.type(box, '  j  ');
    await pause(400);
    expect(suggestionRequests()).toEqual(['/search/autocomplete?q=jhumka']);
  });

  it('moves through the suggestions with the arrow keys and opens the chosen one with Enter', async () => {
    autocomplete();
    const { user, box, location } = await openHome();
    await user.type(box, 'jh');
    const listbox = await list();
    const options = within(listbox).getAllByRole('option');

    await user.keyboard('{ArrowDown}');
    expect(box).toHaveAttribute('aria-activedescendant', options[0]!.id);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(box).toHaveAttribute('aria-activedescendant', options[2]!.id);
    expect(options[0]).toHaveAttribute('aria-selected', 'false');

    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    // One step above the first option is the field itself again.
    expect(box).not.toHaveAttribute('aria-activedescendant');
    await user.keyboard('{ArrowUp}');
    expect(box).toHaveAttribute('aria-activedescendant', options[4]!.id);
    await user.keyboard('{ArrowDown}');
    expect(box).not.toHaveAttribute('aria-activedescendant');

    // The typed text is never replaced while moving, and the focus never leaves the field.
    expect(box).toHaveValue('jh');
    expect(box).toHaveFocus();

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    await waitFor(() => expect(location()).toBe('/p/kundan-pearl-jhumkas'));
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
  });

  it('searches for the typed text when Enter is pressed with no suggestion chosen', async () => {
    autocomplete();
    const { user, box, location } = await openHome();
    await user.type(box, 'jh');
    await list();

    await user.keyboard('{Enter}');

    await waitFor(() => expect(location()).toBe('/search?q=jh'));
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Results for “jh”' }),
    ).toBeInTheDocument();
  });

  it('closes on Escape, keeps the text, and opens again with the down arrow', async () => {
    autocomplete();
    const { user, box, location } = await openHome();
    await user.type(box, 'jh');
    await list();
    await user.keyboard('{ArrowDown}');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(box).not.toHaveAttribute('aria-activedescendant');
    expect(box).toHaveValue('jh');

    await user.keyboard('{ArrowDown}');
    await list();
    // Nothing is chosen right after opening: Enter still searches for the text.
    expect(box).not.toHaveAttribute('aria-activedescendant');
    await user.keyboard('{Escape}{Enter}');
    await waitFor(() => expect(location()).toBe('/search?q=jh'));
  });

  it('opens a suggestion that is clicked, and closes when the field is left', async () => {
    autocomplete();
    const { user, box, location } = await openHome();
    await user.type(box, 'jh');
    await list();

    await user.tab();
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();

    await user.click(box);
    await user.keyboard('{ArrowDown}');
    const listbox = await list();
    await user.click(within(listbox).getByRole('link', { name: /Kundan Pearl Jhumkas/ }));
    await waitFor(() => expect(location()).toBe('/p/kundan-pearl-jhumkas'));
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
  });

  it('clears the field and the list with the clear button', async () => {
    autocomplete();
    const { user, box } = await openHome();
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
    await user.type(box, 'jh');
    await list();

    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(box).toHaveValue('');
    expect(box).toHaveFocus();
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
  });

  it('ignores the answer to a term the visitor has typed past', async () => {
    // The first answer has matches, is slow, and would arrive after the second, which has none.
    autocomplete({
      answer: (query) => (query === 'jh' ? jhumkaSuggestions(query) : noSuggestions(query)),
      delayMs: (query) => (query === 'jh' ? 900 : 0),
    });
    const { user, box } = await openHome();

    await user.type(box, 'jh');
    await waitFor(() => expect(suggestionRequests()).toEqual(['/search/autocomplete?q=jh']));
    await user.type(box, 'x');

    expect(await screen.findByText('No matches for “jhx”.')).toBeVisible();
    expect(suggestionRequests()).toEqual([
      '/search/autocomplete?q=jh',
      '/search/autocomplete?q=jhx',
    ]);
    await pause(1000);
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
    expect(screen.getByText('No matches for “jhx”.')).toBeVisible();
  });

  it('keeps the last suggestions on screen while the term is typed further', async () => {
    autocomplete({ delayMs: (query) => (query === 'jhu' ? 600 : 0) });
    const { user, box } = await openHome();
    await user.type(box, 'jh');
    await list();

    await user.type(box, 'u');
    const listbox = await list();
    // Still the answer for "jh", but the way on is for what is typed now.
    expect(
      within(listbox).getByRole('link', { name: 'See all results for “jhu”' }),
    ).toHaveAttribute('href', '/search?q=jhu');
    await waitFor(() => expect(suggestionRequests()).toHaveLength(2));

    // A term that does not continue the last one clears the list at once.
    await user.clear(box);
    await user.type(box, 'ring');
    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
  });

  it('says so when nothing matches, without a status or alert role', async () => {
    autocomplete();
    const { user, box, location } = await openHome();

    await user.type(box, 'zz');
    const message = await screen.findByText('No matches for “zz”.');

    expect(message).toBeVisible();
    expect(message).toHaveAttribute('aria-live', 'polite');
    expect(message).not.toHaveAttribute('role');
    expect(box).toHaveAttribute('aria-expanded', 'false');

    // Searching is still possible.
    await user.keyboard('{Enter}');
    await waitFor(() => expect(location()).toBe('/search?q=zz'));
    expect(screen.queryByText('No matches for “zz”.')).not.toBeInTheDocument();
  });

  it('announces the number of suggestions politely and adds no status or alert to the header', async () => {
    autocomplete();
    const { user, box } = await openHome();
    const header = screen.getByRole('banner');
    expect(within(header).queryAllByRole('status')).toHaveLength(0);

    await user.type(box, 'jh');
    await list();

    const announcement = within(header).getByText('4 suggestions available.');
    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(announcement).not.toHaveAttribute('role');
    expect(within(header).queryAllByRole('status')).toHaveLength(0);
    expect(within(header).queryAllByRole('alert')).toHaveLength(0);
  });

  it('stays silent when the suggestions cannot be loaded, and Enter still searches', async () => {
    autocomplete({
      answer: () =>
        HttpResponse.json(errorEnvelope('RATE_LIMITED', 'Too many requests.'), { status: 429 }),
    });
    const { user, box, location } = await openHome();

    await user.type(box, 'jh');
    await waitFor(() => expect(suggestionRequests()).toHaveLength(1));
    await pause(300);

    expect(screen.queryByRole('listbox', { name: 'Search suggestions' })).not.toBeInTheDocument();
    expect(screen.queryByText(/No matches/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Too many requests/)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // A failed request is not repeated on its own.
    expect(suggestionRequests()).toHaveLength(1);

    await user.keyboard('{Enter}');
    await waitFor(() => expect(location()).toBe('/search?q=jh'));
  });

  it('shows suggestion text as text, never as markup', async () => {
    autocomplete({
      answer: (query) => ({
        ...noSuggestions(query),
        categories: [{ slug: 'rings', name: '<b>Rings</b>' }],
        products: [
          {
            slug: 'odd-ring',
            name: '<img src=x onerror=alert(1)> ring',
            thumbUrl: null,
            price: '499.00',
          },
        ],
      }),
    });
    const { user, box } = await openHome();

    await user.type(box, 'ring');
    const listbox = await list();

    expect(optionNames(listbox)).toEqual([
      '<b>Rings</b>',
      '<img src=x onerror=alert(1)> ring₹499',
      'See all results for “ring”',
    ]);
    expect(listbox.querySelector('b')).toBeNull();
    expect(listbox.querySelector('img')).toBeNull();
  });

  it('keeps the two search forms of the header apart', async () => {
    autocomplete({ answer: (query) => jhumkaSuggestions(query) });
    const { user, box, otherBox } = await openHome();
    expect(box.id).not.toBe('');
    expect(box.id).not.toBe(otherBox.id);
    expect(box.getAttribute('aria-controls')).not.toBe(otherBox.getAttribute('aria-controls'));

    await user.type(box, 'jh');
    await list();

    // One list is open, the other form is untouched.
    expect(screen.getAllByRole('listbox', { name: 'Search suggestions' })).toHaveLength(1);
    expect(otherBox).toHaveValue('');
    expect(otherBox).toHaveAttribute('aria-expanded', 'false');
    const ids = Array.from(document.querySelectorAll('[id]'), (element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
