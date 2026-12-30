/** Runs in the browser that takes the pictures. The page it is on is empty, and has Underlight's fonts and colours. */
import { product as named } from '../brand/named.ts';
import type { Brand } from '../brand/types.ts';
import { TEMPLATES, type Made, type Template, type TemplateName, type Words } from './templates.ts';

const at = async (brand: Brand, id: string, name: TemplateName, words: Words): Promise<{ template: Template; made: Made }> => {
  await Promise.all(['600 20px Sora', '400 20px "IBM Plex Sans"', '400 20px "Martian Mono"'].map(font => document.fonts.load(font)));
  const product = named(brand, id), shape = new Image(960, 960);
  // drawn large, so it's still sharp when a header cuts with it
  shape.src = `data:image/svg+xml,${encodeURIComponent(product.mark.replace(/width="96" height="96"/, 'width="2400" height="2400"'))}`;
  await shape.decode();
  const template: Template = TEMPLATES(shape)[name];
  return { template, made: template.make(brand, product, words) };
};

function painted(film: Made['film'], width: number, height: number, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), surface = canvas.getContext('2d')!;
  canvas.width = width * scale;
  canvas.height = height * scale;
  surface.scale(scale, scale);
  film?.(surface);
  return canvas;
}

const studio = {
  /** Sets the page up as one picture. */
  async show(brand: Brand, id: string, name: TemplateName, words: Words): Promise<{ width: number; height: number; clear: boolean }> {
    const { template: { width, height }, made } = await at(brand, id, name, words), { body, documentElement: root } = document;
    root.dataset.duet = named(brand, id).duet.name;
    root.classList.toggle('clear', !!made.clear);
    Object.assign(body.style, { width: `${width}px`, height: `${height}px` });
    body.innerHTML = made.html;
    if (made.film) body.prepend(painted(made.film, width, height, devicePixelRatio));
    await document.fonts.ready;
    return { width, height, clear: !!made.clear };
  },
  /** One picture as an SVG file, with its film as a photo inside. */
  async svg(brand: Brand, id: string, name: 'lockup' | 'edge'): Promise<string> {
    const { template: { width, height }, made } = await at(brand, id, name, {}), title = `${named(brand, id).name}, by Leraniode`, photo = painted(surface => {
      surface.fillStyle = brand.neutrals.page!.hex;
      surface.fillRect(0, 0, width, height);
      made.film!(surface);
    }, width, height, 1);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${title}"><title>${title}</title>`
      + `<image width="${width}" height="${height}" href="${photo.toDataURL('image/jpeg', 0.92)}"/>${made.html.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
  },
};
export type Studio = typeof studio;
Object.assign(window, { studio });
