/**
 * Turns a page that is only words into a finished one. It runs when a site is built, so everything here is in the HTML
 * already: a page without any script still has its name, mark, colours, links and pictures.
 */
import { duet, product } from '../brand/named.ts';
import type { Brand, Product } from '../brand/types.ts';
import type { Facts } from './facts.ts';

export interface Where {
  /** Where underlight.css and underlight.js are. */
  files?: string;
  /** What to write in the page where it says <!-- facts: name -->. */
  facts?: Record<string, (brand: Brand) => string>;
}

/** What can do each move. A move that isn't in brand/moves.json isn't used. */
const CAN: Record<string, RegExp> = {
  dance: /^canvas$/, arrive: /^canvas$/, become: /^canvas$/,
  look: /^h[1-3]$/, say: /^(div|section)$/, unfold: /^(section|header|footer)$/,
};

export function dress(html: string, brand: Brand, { files = 'underlight/', facts: written = {} }: Where = {}): string {
  html = html.replace(/<!-- facts: ([\w-]+) -->/g, (_, name: string) => {
    if (!Object.hasOwn(written, name)) throw new Error(`There are no facts called "${name}". There are: ${Object.keys(written).join(', ')}`);
    return written[name]!(brand);
  });
  const { leraniode } = brand, moves = brand.moves.map(move => move.name.split(' ')[0]!.toLowerCase());
  const root = read(find(html, 'html', 'The page has no <html>'));
  const own = root['data-product'] === undefined ? undefined : product(brand, root['data-product']);
  const drawn = new Map<string, Product>(), duets: Facts['duets'] = {}, used = new Set<string>();

  const still = (svg: string) => `url(${picture(svg)})`;
  html = each(html, '[a-z][a-z0-9]*', (name, attributes) => {
    const { 'data-film': film, 'data-move': move, 'data-duet': worn } = attributes, does = move?.split(/\s+/).filter(Boolean) ?? [];
    if (worn !== undefined) duet(brand, worn);
    for (const one of does) {
      if (!moves.includes(one)) throw new Error(`There is no move called "${one}". There are: ${moves.join(', ')}`);
      if (!CAN[one]?.test(name)) throw new Error(`<${name}> can't do the move "${one}"`);
      if (one === 'dance' && own) throw new Error(`Dance is for Leraniode only, and this is ${own.name}'s page`);
      if ((one === 'arrive' || one === 'become') && film === undefined) throw new Error('A canvas that moves needs data-film, with the name of a product');
      used.add(one);
    }
    if (name === 'canvas' && film === 'strip') {
      if (worn === undefined) throw new Error('A strip of film needs data-duet');
      duets[worn] = duet(brand, worn);
      return { role: 'img', 'aria-label': `A strip of film in ${worn}`, ...attributes };
    }
    if (name !== 'canvas' || film === undefined && !does.length) return;
    const shown = film === undefined ? undefined : product(brand, film);
    if (shown) drawn.set(shown.id, shown);
    return { role: 'img', 'aria-label': shown?.name ?? 'Two ribbons close into a ring', ...shown && { style: `--still:${still(shown.mark)}` }, ...attributes };
  });

  const worn = root['data-duet'] ?? (own?.duet ?? leraniode.duet).name;
  html = each(html, 'html', () => ({ ...root, 'data-duet': worn }));

  // the head: what a tab, a search and a link preview show
  const [, head = ''] = /<head\b[^>]*>([^]*?)<\/head>/i.exec(html) ?? fail('The page has no <head>');
  const name = own?.name ?? 'Leraniode', said = /<title>([^]*?)<\/title>/i.exec(head)?.[1]?.trim();
  const title = !said ? name : said.includes(name) ? said : `${said}, ${name}`;
  const about = /<meta\s[^>]*name="description"[^>]*content="([^"]*)"/i.exec(head)?.[1], line = about ?? escape(own ? own.line ?? '' : brand.words.one);
  const preview = own ? `${leraniode.pictures}${own.id}/png/${own.id}-readme-header-3200x1280.png` : `${leraniode.pictures}social/github/leraniode-1280x640.png`;
  const meta = (key: string, value: string, kind = 'name') => new RegExp(`<meta\\s[^>]*${kind}="${key}"`, 'i').test(head) || !value ? '' : `<meta ${kind}="${key}" content="${value}">\n`;
  const top = (/<meta\s[^>]*charset/i.test(head) ? '' : '<meta charset="utf-8">\n') + meta('viewport', 'width=device-width, initial-scale=1') + meta('color-scheme', 'dark');
  const rest = `<title>${title}</title>\n${meta('description', line)}${meta('og:title', title, 'property')}${meta('og:description', line, 'property')}${meta('og:image', preview, 'property')}${meta('twitter:card', 'summary_large_image')}`
    + `<link rel="icon" href="${picture(own ? own.markSmall ?? own.mark : leraniode.mark)}">\n`
    + `<script>${EARLY}</script>\n<link rel="stylesheet" href="${files}underlight.css">\n<script defer src="${files}underlight.js"></script>\n`;
  html = html.replace(/(<head\b[^>]*>)[^]*?<\/head>/i, (_, open: string) => `${open}\n${top}${rest}${head.replace(/<title>[^]*?<\/title>\s*/i, '').trim()}\n</head>`);

  // the crown, with the page's own links in it
  let links = '';
  html = html.replace(/(<body\b[^>]*>)\s*<nav\b[^>]*>([^]*?)<\/nav>/i, (_, body: string, inside: string) => { links = inside.trim(); return body; });
  if (own) links += `<a class="back" href="${leraniode.home}" aria-label="Leraniode"><span class="word">leraniode</span></a>`;
  const crown = `<a class="skip" href="#start">Skip to the content</a>
<header class="crown" style="--white:${/fill="(#[^"]+)"/.exec(leraniode.markWhite)?.[1] ?? 'white'}">
<a class="name" href="/" aria-label="${name}, home"><span class="mark" aria-hidden="true"><img src="${picture(own?.mark ?? leraniode.mark)}" alt="">${own ? '' : `<img class="white" src="${picture(leraniode.markWhite)}" alt="">`}</span><i>${own ? `<span class="own">${own.name}</span>` : '<span class="word">leraniode</span>'}<span class="where"></span></i></a>
${links ? `<nav class="pages" id="pages" aria-label="Pages">${links}</nav>\n` : ''}<button class="see" type="button" aria-pressed="false"><svg viewBox="0 0 34 18" aria-hidden="true"><path class="bar" d="M4 9H30"/><rect class="end" x="1.5" y="6.5" width="5" height="5"/><rect class="end" x="27.5" y="6.5" width="5" height="5"/><circle class="dot" cx="9" cy="9" r="5"/></svg><span>See inside</span></button>
${links ? '<button class="more" type="button" aria-expanded="false" aria-controls="pages" aria-label="All pages"><span></span></button>\n' : ''}</header>`;
  html = html.replace(/<body\b[^>]*>/i, body => `${body}\n${crown}`);
  find(html, 'main', 'The page has no <main>');
  html = each(html, 'main', (_, attributes) => ({ tabindex: '-1', ...attributes, id: 'start' }));

  // the ending: the film folds back into the mark, over the word and the tagline
  html = html.replace(/<footer\b[^>]*data-move="unfold"[^>]*>[^]*?(?=<\/footer>)/i, footer =>
    `${footer}<div class="sign-off"><div><span class="lands"><img src="${picture(leraniode.mark)}" alt=""></span><span class="word">leraniode</span><p>${brand.words.tagline}</p></div></div>\n`);

  const { outline, sheet } = leraniode;
  const facts: Facts = {
    ink: brand.neutrals.primary!, duet: duet(brand, worn), outlines: brand.outlines,
    leraniode: { duet: leraniode.duet, ...used.has('unfold') && { outline, sheet } },
    duets,
    products: Object.fromEntries([...drawn].map(([id, { mark: _, markSmall: __, ...shape }]) => [id, shape])),
  };
  return html.replace(/<\/body>/i, () => `<script type="application/json" id="underlight">${JSON.stringify(facts).replaceAll('<', '\\u003c')}</script>\n</body>`);
}

/** Runs before the first picture, so nothing jumps: the page has a script, and may have an opening nobody has seen yet. */
const EARLY = `{const r=document.documentElement;r.dataset.live="";try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("underlight-open"))r.classList.add("opening")}catch{}}`;

type Attributes = Record<string, string>;

const fail = (message: string): never => { throw new Error(message); };
const escape = (text: string) => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const picture = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg.trim()).replace(/[()']/g, c => `%${c.charCodeAt(0).toString(16)}`)}`;

const read = (attributes: string): Attributes =>
  Object.fromEntries([...attributes.matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map(([, name, a, b, c]) => [name!.toLowerCase(), a ?? b ?? c ?? '']));

/** The attributes of the first tag with this name. */
function find(html: string, name: string, message: string): string {
  let found: string | undefined;
  html.replace(tags(name), (all, tag?: string, attributes = '') => { if (tag) found ??= attributes as string; return all; });
  return found ?? fail(message);
}

/** Every opening tag with this name, or a comment or script or style, which is stepped over whole. */
const tags = (name: string) => new RegExp(`<!--[^]*?-->|<(?:script|style)\\b[^]*?</(?:script|style)>|<(${name})\\b((?:"[^"]*"|'[^']*'|[^"'>])*)>`, 'gi');

function each(html: string, name: string, change: (name: string, attributes: Attributes) => Attributes | undefined | void): string {
  return html.replace(tags(name), (all: string, tag?: string, attributes = '') => {
    const changed = tag && change(tag.toLowerCase(), read(attributes));
    return changed ? `<${tag}${Object.entries(changed).map(([key, value]) => value ? ` ${key}="${value.replaceAll('"', '&quot;')}"` : ` ${key}`).join('')}>` : all;
  });
}
