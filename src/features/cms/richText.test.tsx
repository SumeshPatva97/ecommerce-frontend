import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderRichText } from './richText';

/** What the API's allow-list has (ecommerce-api `lib/sanitizeHtml.ts`), plus the wrapper of a table. */
const ALLOWED_TAGS = new Set([
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'a',
  'br',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
  'div',
]);
/** `data-discover` is the router's own mark on its links, not something from the source. */
const ALLOWED_ATTRIBUTES: Record<string, string[]> = {
  a: ['href', 'rel', 'title', 'class', 'data-discover'],
  img: ['src', 'alt', 'title', 'loading', 'decoding', 'class'],
  h2: ['id', 'class'],
};

function show(html: string) {
  const result = renderRichText(html);
  const { container } = render(<MemoryRouter>{result.content}</MemoryRouter>);
  return { container, ...result };
}

/** Every element that reached the page is on the list, with listed attributes only. */
function expectOnlyAllowed(container: HTMLElement): void {
  for (const element of Array.from(container.querySelectorAll('*'))) {
    const tag = element.tagName.toLowerCase();
    expect(ALLOWED_TAGS.has(tag), `tag <${tag}>`).toBe(true);
    const allowed = ALLOWED_ATTRIBUTES[tag] ?? ['class'];
    for (const attribute of Array.from(element.attributes)) {
      expect(allowed, `attribute ${attribute.name} on <${tag}>`).toContain(attribute.name);
    }
  }
  for (const link of Array.from(container.querySelectorAll('a'))) {
    expect(link.getAttribute('href')).toMatch(/^(\/(?!\/)|#|https?:\/\/|mailto:)/);
  }
  for (const image of Array.from(container.querySelectorAll('img'))) {
    expect(image.getAttribute('src')).toMatch(/^https:\/\/res\.cloudinary\.com\//);
  }
}

declare global {
  interface Window {
    hacked?: boolean;
  }
}

// React reports invalid nesting, missing keys and unknown attributes through console.error.
let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  expect(consoleError.mock.calls).toEqual([]);
  delete window.hacked;
});

describe('renderRichText', () => {
  it('rebuilds the allowed tags and lists the h2 headings', () => {
    const { container, headings, isEmpty } = show(
      '<h2>Delivery</h2><p>Within <strong>2 days</strong> and <em>tracked</em>.<br>Promise.</p>' +
        '<h3>Zones</h3><h4>Metro</h4><ul><li>One</li></ul><ol><li>Two</li></ol>' +
        '<blockquote>Quoted</blockquote>' +
        '<table><thead><tr><th>Metal</th></tr></thead><tbody><tr><td>Brass</td></tr></tbody></table>',
    );
    expect(isEmpty).toBe(false);
    expect(headings).toEqual([{ id: 'section-delivery', text: 'Delivery' }]);
    expect(container.querySelector('h2')).toHaveAttribute('id', 'section-delivery');
    for (const tag of ['strong', 'em', 'br', 'h3', 'h4', 'ul', 'ol', 'blockquote', 'th', 'td']) {
      expect(container.querySelector(tag), tag).not.toBeNull();
    }
    expect(container.querySelector('table')?.parentElement).toHaveClass('overflow-x-auto');
    expect(container).toHaveTextContent('Within 2 days and tracked.');
    expectOnlyAllowed(container);
  });

  it('gives repeated and wordless headings their own anchors', () => {
    const { headings } = show('<h2>Care</h2><h2>Care</h2><h2>₹</h2><h2> </h2>');
    expect(headings).toEqual([
      { id: 'section-care', text: 'Care' },
      { id: 'section-care-2', text: 'Care' },
      { id: 'section-part', text: '₹' },
    ]);
  });

  it('drops script, style, iframe, form, svg and object with everything inside them', () => {
    const { container } = show(
      '<p>Before</p><script>window.hacked = true</script><style>p{display:none}</style>' +
        '<iframe src="https://evil.example"></iframe><object data="x"></object><embed src="x">' +
        '<form action="https://evil.example"><input name="card"><button>Pay</button></form>' +
        '<svg onload="window.hacked = true"><script>window.hacked = true</script><text>Vector</text></svg>' +
        '<math><mi>x</mi></math><noscript><p>No script</p></noscript>' +
        '<template><p>Template</p></template><textarea>Area</textarea><p>After</p>',
    );
    expect(container.textContent).toBe('BeforeAfter');
    expect(window.hacked).toBeUndefined();
    expectOnlyAllowed(container);
  });

  it('copies no event handler, style, class or id from the source', () => {
    const { container } = show(
      '<p onclick="window.hacked = true" onmouseover="window.hacked = true" style="position:fixed" ' +
        'class="fixed inset-0" id="main" data-x="1" contenteditable>Words</p>' +
        '<h2 id="root" onfocus="window.hacked = true" tabindex="0">Title</h2>' +
        '<a href="/pages/faq" target="_blank" onclick="window.hacked = true" style="color:red" ' +
        'download ping="https://evil.example">FAQ</a>',
    );
    const paragraph = container.querySelector('p');
    expect(paragraph?.getAttributeNames()).toEqual(['class']);
    expect(paragraph).not.toHaveClass('fixed');
    expect(container.querySelector('h2')?.getAttributeNames().sort()).toEqual(['class', 'id']);
    expect(container.querySelector('h2')).toHaveAttribute('id', 'section-title');
    expect(container.querySelector('a')?.getAttributeNames().sort()).toEqual([
      'class',
      'data-discover',
      'href',
    ]);
    paragraph?.click();
    container.querySelector('a')?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(window.hacked).toBeUndefined();
    expectOnlyAllowed(container);
  });

  it('keeps the words of a link that leads nowhere safe, without the link', () => {
    const { container } = show(
      [
        '<a href="javascript:window.hacked = true">one</a>',
        '<a href="JaVaScRiPt:window.hacked = true">two</a>',
        '<a href="java\nscript:window.hacked = true">three</a>',
        '<a href="&#106;avascript:window.hacked = true">four</a>',
        '<a href=" \tjavascript:window.hacked = true">five</a>',
        '<a href="data:text/html,<script>window.hacked = true</script>">six</a>',
        '<a href="vbscript:msgbox(1)">seven</a>',
        '<a href="//evil.example/phish">eight</a>',
        '<a href="/\\evil.example">nine</a>',
        '<a href="blob:https://evil.example/1">ten</a>',
        '<a href="file:///etc/passwd">eleven</a>',
        '<a href="relative/path">twelve</a>',
        '<a>thirteen</a>',
        '<a href="">fourteen</a>',
      ].join(' '),
    );
    expect(container.querySelectorAll('a')).toHaveLength(0);
    expect(container).toHaveTextContent(
      'one two three four five six seven eight nine ten eleven twelve thirteen fourteen',
    );
    expect(window.hacked).toBeUndefined();
  });

  it('makes site paths router links and gives every other link rel="noopener noreferrer"', () => {
    const { container } = show(
      '<a href="/pages/faq?x=1#top">inside</a>' +
        '<a href="https://courier.example/track" title="Courier" rel="opener">outside</a>' +
        '<a href="http://plain.example/">plain</a>' +
        '<a href="mailto:care@demo.example">mail</a>' +
        '<a href="#section-care">same page</a>',
    );
    const [inside, outside, plain, mail, samePage] = Array.from(container.querySelectorAll('a'));
    expect(inside).toHaveAttribute('href', '/pages/faq?x=1#top');
    expect(outside).toHaveAttribute('href', 'https://courier.example/track');
    expect(outside).toHaveAttribute('title', 'Courier');
    expect(plain).toHaveAttribute('href', 'http://plain.example/');
    expect(mail).toHaveAttribute('href', 'mailto:care@demo.example');
    expect(samePage).toHaveAttribute('href', '#section-care');
    for (const link of [outside, plain, mail, samePage]) {
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).not.toHaveAttribute('target');
    }
    expectOnlyAllowed(container);
  });

  it('shows images of the image service only, over https, and never runs onerror', () => {
    const { container } = show(
      '<img src="https://res.cloudinary.com/demo/image/upload/care.jpg" alt="Care card" ' +
        'title="Care" onerror="window.hacked = true" onload="window.hacked = true" srcset="https://evil.example/x 2x" style="width:9999px">' +
        '<img src="x" onerror="window.hacked = true">' +
        '<img src="https://evil.example/x.png" alt="Stranger">' +
        '<img src="http://res.cloudinary.com/demo/insecure.jpg">' +
        '<img src="https://res.cloudinary.com.evil.example/x.png">' +
        '<img src="https://res.cloudinary.com@evil.example/x.png">' +
        '<img src="//res.cloudinary.com/demo/x.png">' +
        '<img src="data:image/svg+xml,<svg onload=alert(1)>">' +
        '<img src="javascript:window.hacked = true">' +
        '<img>',
    );
    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/demo/image/upload/care.jpg',
    );
    expect(images[0]).toHaveAttribute('alt', 'Care card');
    expect(images[0]).toHaveAttribute('title', 'Care');
    expect(images[0]).toHaveAttribute('loading', 'lazy');
    expect(window.hacked).toBeUndefined();
    expectOnlyAllowed(container);
  });

  it('keeps the text of tags that are not on the list and drops the tags', () => {
    const { container } = show(
      '<div class="x"><span style="color:red">Kept</span> <u>text</u> <h1>Big</h1> ' +
        '<marquee>moving</marquee> <button onclick="window.hacked = true">Press</button>' +
        '<input value="typed"><video src="x" autoplay></video><audio src="x"></audio>' +
        '<link rel="stylesheet" href="https://evil.example/x.css"><meta http-equiv="refresh" content="0;url=https://evil.example">' +
        '<base href="https://evil.example/"></div>',
    );
    expect(container).toHaveTextContent('Kept text Big moving Press');
    expect(container.querySelectorAll('*')).toHaveLength(0);
  });

  it('does not mistake a tag for an entry of the list because an object has such a property', () => {
    const { container } = show(
      '<constructor>one</constructor><tostring>two</tostring><hasownproperty>three</hasownproperty>',
    );
    expect(container.querySelectorAll('*')).toHaveLength(0);
    expect(container).toHaveTextContent('onetwothree');
  });

  it('copes with unclosed, misnested and stray tags', () => {
    const { container } = show(
      '<p>Open <strong>bold <em>both</strong> italic</em> <a href="/c/earrings">link <p>next' +
        '</td></tr></div><li>stray item<table><tr><td>cell<td>second' +
        '<script>window.hacked = true',
    );
    expect(container).toHaveTextContent('Open bold both italic link next');
    expect(container).toHaveTextContent('stray item');
    expect(container.querySelectorAll('td')).toHaveLength(2);
    expect(container.querySelector('script')).toBeNull();
    expect(window.hacked).toBeUndefined();
    expectOnlyAllowed(container);
  });

  it('does not let markup escape through comments, CDATA, entities or a second body', () => {
    const { container } = show(
      '<!-- <script>window.hacked = true</script> --><![CDATA[<script>window.hacked = true</script>]]>' +
        '<p>&lt;script&gt;window.hacked = true&lt;/script&gt;</p>' +
        '</body></html><body onload="window.hacked = true"><p title="</p><script>window.hacked = true</script>">Safe</p>' +
        '<xmp><script>window.hacked = true</script></xmp><plaintext><img src=x onerror="window.hacked = true">',
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    // Escaped markup stays what it was: text.
    expect(container).toHaveTextContent('<script>window.hacked = true</script>');
    expect(window.hacked).toBeUndefined();
    expectOnlyAllowed(container);
  });

  it('keeps table rows valid: a footer becomes a row group, captions and stray text go', () => {
    const { container } = show(
      '<table> <caption>Sizes</caption> <colgroup><col></colgroup>\n' +
        '<tr> <td>Body</td> </tr> <tfoot><tr><td>Foot</td></tr></tfoot> </table>',
    );
    expect(container.querySelectorAll('tbody')).toHaveLength(2);
    expect(container.querySelector('tfoot')).toBeNull();
    expect(container.querySelector('caption')).toBeNull();
    expect(container).toHaveTextContent('BodyFoot');
    expectOnlyAllowed(container);
  });

  it('flattens absurd nesting to its text instead of exhausting the stack', () => {
    const depth = 400;
    const { container } = show(
      `${'<blockquote>'.repeat(depth)}deep<script>window.hacked = true</script>${'</blockquote>'.repeat(depth)}`,
    );
    expect(container.textContent).toBe('deep');
    expect(container.querySelectorAll('blockquote').length).toBeLessThanOrEqual(40);
    expect(window.hacked).toBeUndefined();
  });

  it('handles a very long flat page', () => {
    const { container } = show('<p>x</p>'.repeat(5_000));
    expect(container.querySelectorAll('p')).toHaveLength(5_000);
  });

  it('says when there is nothing to read', () => {
    expect(renderRichText('').isEmpty).toBe(true);
    expect(renderRichText('  <p> </p><br><script>var a = 1</script>').isEmpty).toBe(true);
    expect(renderRichText('<frameset><frame src="https://evil.example"></frameset>').isEmpty).toBe(
      true,
    );
    expect(renderRichText('<p>Text</p>').isEmpty).toBe(false);
    expect(
      renderRichText('<img src="https://res.cloudinary.com/demo/image/upload/a.jpg" alt="">')
        .isEmpty,
    ).toBe(false);
  });
});

describe('renderRichText as an FAQ', () => {
  const faq = (html: string) => {
    const result = renderRichText(html, { faq: true });
    const { container } = render(<MemoryRouter>{result.content}</MemoryRouter>);
    return { container, ...result };
  };

  it('turns every h3 with what follows it into a closed accordion item', () => {
    const { container, questions, headings, isEmpty } = faq(
      '<p>Answers to what customers ask most.</p>' +
        '<h2>Orders</h2>' +
        '<h3>How do I track my order?</h3><p>Open <a href="/account/orders">your orders</a>.</p>' +
        '<ul><li>Shipped</li><li>Delivered</li></ul>\n' +
        '<h3>Can I <em>change</em> my address?</h3><p>Before the order ships.</p>' +
        '<h2>Delivery</h2>' +
        '<h3>Do you ship abroad?</h3><p>Not yet.</p>',
    );
    expect(isEmpty).toBe(false);
    // The h2 headings stay headings and still make the "On this page" list.
    expect(headings.map((heading) => heading.text)).toEqual(['Orders', 'Delivery']);
    expect(container.querySelector('p')).toHaveTextContent('Answers to what customers ask most.');

    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'How do I track my order?',
      'Can I change my address?',
      'Do you ship abroad?',
    ]);
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button.closest('h3')).not.toBeNull();
    }
    // Questions under one h2 share an accordion; the next h2 starts another.
    const groups = Array.from(container.querySelectorAll('h2')).map(
      (h2) => h2.nextElementSibling as HTMLElement,
    );
    expect(groups.map((group) => within(group).getAllByRole('button').length)).toEqual([2, 1]);

    // The answer keeps its markup, its safe link and its list.
    const first = document.getElementById(buttons[0]!.getAttribute('aria-controls') ?? '')!;
    expect(first).not.toBeVisible();
    // Closed, so hidden from the accessibility tree too, but there to be opened.
    expect(within(first).getByRole('link', { name: 'your orders', hidden: true })).toHaveAttribute(
      'href',
      '/account/orders',
    );
    expect(within(first).getAllByRole('listitem', { hidden: true })).toHaveLength(2);

    expect(questions).toEqual([
      { question: 'How do I track my order?', answer: 'Open your orders. Shipped Delivered' },
      { question: 'Can I change my address?', answer: 'Before the order ships.' },
      { question: 'Do you ship abroad?', answer: 'Not yet.' },
    ]);
  });

  it('keeps a question without words or without an answer as a plain heading', () => {
    const { container, questions } = faq(
      '<h3>Asked but never answered</h3><h3> </h3><p>Orphan answer</p><h3>Real?</h3><p>Yes.</p>',
    );
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Real?']);
    expect(screen.getByRole('heading', { level: 3, name: 'Asked but never answered' })).toBe(
      container.querySelector('h3'),
    );
    expect(container).toHaveTextContent('Orphan answer');
    expect(questions).toEqual([{ question: 'Real?', answer: 'Yes.' }]);
  });

  it('builds nothing unsafe from a question or an answer', () => {
    const { container, questions } = faq(
      '<h3 onclick="window.hacked = true">Is <a href="javascript:window.hacked = true">this</a> safe?' +
        '<script>window.hacked = true</script></h3>' +
        '<p style="position:fixed">Yes<img src="x" onerror="window.hacked = true"></p>',
    );
    const button = screen.getByRole('button', { name: 'Is this safe?' });
    // The question is plain text: no link inside the button.
    expect(button.querySelector('a')).toBeNull();
    expect(container.querySelector('script, img, [style], [onclick]')).toBeNull();
    button.click();
    expect(window.hacked).toBeUndefined();
    expect(questions).toEqual([{ question: 'Is this safe?', answer: 'Yes' }]);
  });

  it('changes nothing for a page that is not an FAQ', () => {
    const { questions } = show('<h3>Question?</h3><p>Answer.</p>');
    expect(questions).toEqual([]);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Question?' })).toBeInTheDocument();
  });
});
