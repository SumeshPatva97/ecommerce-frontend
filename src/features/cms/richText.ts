import { createElement, Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';

import { Accordion, AccordionItem } from '@/components/ui/Accordion';

/**
 * CMS rich text → React elements.
 *
 * The API sanitises this HTML when a page is saved (ecommerce-api `lib/sanitizeHtml.ts`). The
 * storefront does not rely on that alone: the HTML is parsed into a separate, inert document
 * (nothing in it runs or loads) and only the tags and attributes of the same allow-list are
 * rebuilt as React elements. No markup from the API is ever inserted into the page as it came,
 * and no attribute is copied over: each one is read, checked and set by name.
 */

export type RichTextHeading = { id: string; text: string };
/** One question of an FAQ page with its answer, both as plain text (for `FAQPage` JSON-LD). */
export type RichTextQuestion = { question: string; answer: string };
export type RichText = {
  content: ReactNode;
  /** The `h2` headings, for an "On this page" list. */
  headings: RichTextHeading[];
  /** The questions that became accordion items; empty unless the text was read as an FAQ. */
  questions: RichTextQuestion[];
  isEmpty: boolean;
};
export type RichTextOptions = {
  /**
   * Read the text as an FAQ (CUSTOMER_WEBSITE_LAYOUT §19: "FAQ uses accordions"). The API's
   * allow-list has no tag for a question, so the convention is: every `h3` at the top level is a
   * question, and what follows it up to the next `h2` or `h3` is its answer. `h2` headings stay
   * as they are and can group the questions ("Orders", "Delivery").
   */
  faq?: boolean;
};

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
/** Deeper nesting than any real page has is flattened to its text. */
const MAX_DEPTH = 40;

/**
 * The allow-list of the API, with the classes each tag gets here (no typography plugin). A Map,
 * not an object: a tag named like an object method ("constructor") must not be found in it.
 * `br`, `img`, `a`, `h2` and `table` are on the list too and are built separately below.
 */
const TAG_CLASSES: ReadonlyMap<string, string> = new Map([
  ['p', 'mb-4'],
  ['h3', 'mb-2 mt-8 text-[1.375rem]'],
  ['h4', 'mb-2 mt-6 font-body text-base font-semibold text-ink-900'],
  ['ul', 'mb-4 list-disc pl-6'],
  ['ol', 'mb-4 list-decimal pl-6'],
  ['li', 'mb-1'],
  ['strong', 'font-semibold'],
  ['em', 'italic'],
  ['blockquote', 'mb-4 border-l-2 border-gold-500 pl-4 italic text-ink-600'],
  ['thead', ''],
  ['tbody', ''],
  ['tr', ''],
  ['th', 'border border-line-200 bg-blush-100 px-3 py-2 font-semibold'],
  ['td', 'border border-line-200 px-3 py-2 align-top'],
]);
const H2_CLASSES = 'mb-3 mt-10 scroll-mt-40 text-[clamp(1.5rem,2.4vw,2rem)] first:mt-0';
const TABLE_CLASSES = 'w-full border-collapse text-left text-sm';
const LINK_CLASSES = 'text-wine-700 underline underline-offset-4';

/** Dropped with everything inside them; any other unknown tag keeps its text. */
const REMOVED: ReadonlySet<string> = new Set([
  'script',
  'style',
  'textarea',
  'option',
  'select',
  'noscript',
  'iframe',
  'frame',
  'frameset',
  'svg',
  'math',
  'form',
  'template',
  'object',
  'embed',
  'caption',
  'colgroup',
  'col',
  'title',
]);
/** Text directly inside these is the indentation of the source, and React objects to it. */
const NO_TEXT_CHILDREN: ReadonlySet<string> = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr']);

const SITE_PATH = /^\/(?!\/)[^\s\\]*$/;
const SAME_PAGE = /^#[\w-]+$/;
const LINK_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:', 'mailto:']);
const IMAGE_HOST = 'res.cloudinary.com';

type LinkTarget = { internal: true; to: string } | { internal: false; href: string };

/**
 * Where a link may lead: a path of this site, a place on this page, or an absolute http(s) or
 * mailto address. The address is read the way a browser reads it, so "java\nscript:" does not
 * slip through. Anything else (javascript:, data:, //host, a relative path) is no link.
 */
function linkTarget(raw: string | null): LinkTarget | null {
  const href = raw?.trim() ?? '';
  if (SITE_PATH.test(href)) return { internal: true, to: href };
  if (SAME_PAGE.test(href)) return { internal: false, href };
  try {
    const url = new URL(href);
    return LINK_PROTOCOLS.has(url.protocol) ? { internal: false, href: url.href } : null;
  } catch {
    return null;
  }
}

/** Images come from the store's image service only, over https — the API's own rule. */
function imageSource(raw: string | null): string | null {
  try {
    const url = new URL(raw?.trim() ?? '');
    return url.protocol === 'https:' && url.hostname === IMAGE_HOST ? url.href : null;
  } catch {
    return null;
  }
}

/** Elements whose words are kept apart from the next ones when a node is read as plain text. */
const BLOCKS: ReadonlySet<string> = new Set([
  'p',
  'h2',
  'h3',
  'h4',
  'li',
  'blockquote',
  'tr',
  'th',
  'td',
  'br',
]);

/**
 * The words inside a node, without those of the removed tags (a script's code is not text). With
 * `blocks`, a paragraph, list item or cell is followed by a space, so "<li>A</li><li>B</li>"
 * reads "A B" and not "AB".
 */
function textOf(node: Node, blocks = false): string {
  let text = '';
  // An explicit stack instead of recursion: the nesting can be as deep as the parser allows. A
  // string on the stack is a separator, written once the element's children are done.
  const stack: (Node | string)[] = [node];
  for (let current = stack.pop(); current !== undefined; current = stack.pop()) {
    if (typeof current === 'string') {
      text += current;
    } else if (current.nodeType === TEXT_NODE) {
      text += current.textContent ?? '';
    } else if (current.nodeType === ELEMENT_NODE && !REMOVED.has(current.nodeName.toLowerCase())) {
      if (blocks && BLOCKS.has(current.nodeName.toLowerCase())) stack.push(' ');
      const children = current.childNodes;
      for (let index = children.length - 1; index >= 0; index -= 1) {
        const child = children[index];
        if (child !== undefined) stack.push(child);
      }
    }
  }
  return text;
}

type Context = { headings: RichTextHeading[]; ids: Set<string>; hasContent: boolean };

function headingId(text: string, ids: Set<string>): string {
  const base = `section-${
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'part'
  }`;
  let id = base;
  for (let n = 2; ids.has(id); n += 1) id = `${base}-${n}`;
  ids.add(id);
  return id;
}

/** The children as one keyed list, so a very long page does not become a very long call. */
function convertChildren(parent: Node, context: Context, depth: number): ReactNode[] {
  const skipText = NO_TEXT_CHILDREN.has(parent.nodeName.toLowerCase());
  const children: ReactNode[] = [];
  parent.childNodes.forEach((child, index) => {
    if (skipText && child.nodeType === TEXT_NODE) return;
    const converted = convert(child, context, depth, index);
    if (converted !== null) children.push(converted);
  });
  return children;
}

function convert(node: Node, context: Context, depth: number, key: number): ReactNode {
  if (node.nodeType === TEXT_NODE) {
    if ((node.textContent ?? '').trim() !== '') context.hasContent = true;
    return node.textContent;
  }
  if (node.nodeType !== ELEMENT_NODE) return null;
  const element = node as Element;
  const tag = element.tagName.toLowerCase();
  if (REMOVED.has(tag)) return null;
  if (depth >= MAX_DEPTH) {
    const text = textOf(element);
    if (text.trim() !== '') context.hasContent = true;
    return text;
  }

  if (tag === 'br') return createElement('br', { key });
  if (tag === 'img') {
    const src = imageSource(element.getAttribute('src'));
    if (src === null) return null;
    context.hasContent = true;
    return createElement('img', {
      key,
      src,
      alt: element.getAttribute('alt') ?? '',
      title: element.getAttribute('title') ?? undefined,
      loading: 'lazy',
      decoding: 'async',
      className: 'my-4 h-auto max-w-full rounded-sm',
    });
  }

  const children = convertChildren(element, context, depth + 1);
  if (tag === 'a') {
    const target = linkTarget(element.getAttribute('href'));
    // A link that leads nowhere safe keeps its words and loses the link.
    if (target === null) return createElement(Fragment, { key }, children);
    if (target.internal) {
      return createElement(Link, { key, to: target.to, className: LINK_CLASSES }, children);
    }
    return createElement(
      'a',
      {
        key,
        href: target.href,
        rel: 'noopener noreferrer',
        title: element.getAttribute('title') ?? undefined,
        className: LINK_CLASSES,
      },
      children,
    );
  }
  if (tag === 'h2') {
    const text = textOf(element).replace(/\s+/g, ' ').trim();
    const id = headingId(text, context.ids);
    if (text !== '') context.headings.push({ id, text });
    return createElement('h2', { key, id, className: H2_CLASSES }, children);
  }
  if (tag === 'table') {
    // A wide table scrolls inside its own box instead of widening the page.
    return createElement(
      'div',
      { key, className: 'mb-4 overflow-x-auto' },
      createElement('table', { className: TABLE_CLASSES }, children),
    );
  }
  // Not on the API's list, but its rows must stay inside a row group to remain a valid table.
  if (tag === 'tfoot') return createElement('tbody', { key }, children);
  const classes = TAG_CLASSES.get(tag);
  if (classes === undefined) return createElement(Fragment, { key }, children);
  return createElement(tag, classes === '' ? { key } : { key, className: classes }, children);
}

const isElement = (node: Node, tag: string): boolean =>
  node.nodeType === ELEMENT_NODE && node.nodeName.toLowerCase() === tag;

const plainText = (nodes: readonly Node[]): string =>
  nodes
    .map((node) => textOf(node, true))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The top level of an FAQ page: each `h3` with the nodes after it becomes an accordion item, and
 * items that follow one another share one accordion. A question without words, or without an
 * answer, stays a plain heading; everything outside the questions is rendered as usual.
 */
function convertFaq(body: Node, context: Context, questions: RichTextQuestion[]): ReactNode[] {
  const output: ReactNode[] = [];
  let run: ReactNode[] = [];
  let open: { heading: Element; key: number; answer: { node: Node; key: number }[] } | null = null;

  const endRun = (): void => {
    if (run.length === 0) return;
    output.push(
      createElement(Accordion, { key: `faq-${output.length}`, className: 'mb-6', children: run }),
    );
    run = [];
  };
  const plain = (node: Node, key: number): void => {
    const converted = convert(node, context, 0, key);
    if (converted === null) return;
    // Whitespace between two questions does not split their accordion.
    if (node.nodeType === TEXT_NODE && (node.textContent ?? '').trim() === '') {
      if (run.length === 0) output.push(converted);
      return;
    }
    endRun();
    output.push(converted);
  };
  const close = (): void => {
    if (open === null) return;
    const { heading, key, answer } = open;
    open = null;
    const question = plainText([heading]);
    const hadContent = context.hasContent;
    context.hasContent = false;
    const answerContent = answer.flatMap(({ node, key: childKey }) => {
      const converted = convert(node, context, 0, childKey);
      return converted === null ? [] : [converted];
    });
    const answered = context.hasContent;
    context.hasContent = hadContent || answered;
    if (question === '' || !answered) {
      plain(heading, key);
      if (answerContent.length > 0) {
        output.push(createElement(Fragment, { key: `a-${key}` }, answerContent));
      }
      return;
    }
    context.hasContent = true;
    questions.push({ question, answer: plainText(answer.map(({ node }) => node)) });
    run.push(
      createElement(AccordionItem, { key, title: question, level: 3, children: answerContent }),
    );
  };

  body.childNodes.forEach((child, key) => {
    if (isElement(child, 'h3')) {
      close();
      open = { heading: child as Element, key, answer: [] };
    } else if (isElement(child, 'h2')) {
      close();
      plain(child, key);
    } else if (open !== null) {
      open.answer.push({ node: child, key });
    } else {
      plain(child, key);
    }
  });
  close();
  endRun();
  return output;
}

export function renderRichText(html: string, options: RichTextOptions = {}): RichText {
  // The doctype makes the parser follow the standard rules (a table ends an open paragraph).
  // A document made by DOMParser has no window: its scripts never run and its images never load.
  const parsed = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html');
  const context: Context = { headings: [], ids: new Set(), hasContent: false };
  const questions: RichTextQuestion[] = [];
  // `body` is a frameset when the text starts with one; then there is nothing to show.
  const isBody = parsed.body.nodeName.toLowerCase() === 'body';
  let children: ReactNode[] = [];
  if (isBody) {
    children =
      options.faq === true
        ? convertFaq(parsed.body, context, questions)
        : convertChildren(parsed.body, context, 0);
  }
  return {
    content: createElement(Fragment, null, children),
    headings: context.headings,
    questions,
    isEmpty: !context.hasContent,
  };
}
