import type { Brand, Duet } from './types.ts';

/**
 * The facts as CSS variables. A colour or a curve goes by its own name, `--violet`.
 * Everything else has its group in front, `--size-16`. `--a` and `--b` are the duet a page or a part of it wears.
 */
export function css(brand: Brand): string {
  const { type, motion } = brand;
  const variables = new Map<string, string>(), hexes = new Map<string, string>();
  const add = <T>(group: string, facts: Record<string, T>, write: (fact: T) => string) => {
    for (const [key, fact] of Object.entries(facts)) {
      const name = `--${group && `${group}-`}${key}`;
      if (variables.has(name)) throw new Error(`Two facts in brand/ want to be ${name}`);
      variables.set(name, write(fact));
    }
  };
  const px = (n: number) => `${n}px`;

  const [a, b] = wear(brand.leraniode.duet);
  add('', { a, b }, String);
  // Not as hex: a browser mixes a gradient of oklch colours in OKLab, and one of hexes in sRGB. The duets would look different.
  for (const colours of [brand.neutrals, brand.tones]) {
    add('', colours, c => `oklch(${c.oklch.join(' ')})`);
    for (const { name, hex } of Object.values(colours)) hexes.set(`--${name}`, ` /* ${hex} */`);
  }
  add('', motion.curve, c => `cubic-bezier(${c.join(', ')})`);
  add('time', motion.time, ms => `${ms}ms`);
  add('family', type.family, names => names.map(quoted).join(', '));
  add('size', type.size, px);
  add('line', type.line, String);
  add('space', type.space, px);
  add('corner', type.corner, px);

  const duets = Object.values(brand.duets).map(duet => {
    const [a, b] = wear(duet);
    return `[data-duet=${duet.name}] { --a: ${a}; --b: ${b}; }`;
  });
  return `/* Made from brand/ by npm run css. Don't edit by hand. */
:root {
${[...variables].map(([name, value]) => `  ${name}: ${value};${hexes.get(name) ?? ''}`).join('\n')}
}
${duets.join('\n')}
`;
}

const wear = ({ colours: [first, second] }: Duet) => [`var(--${first.name})`, `var(--${second.name})`] as const;

/** A name with a space needs quotes. A word like sans-serif must not have them. */
const quoted = (name: string) => /^[\w-]+$/.test(name) ? name : `"${name}"`;
