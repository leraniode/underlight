/** One value from a file in brand/. It knows its file and its name, so whatever is wrong with it can say where. */
export class Fact {
  readonly file: string;
  readonly name: string;
  readonly value: unknown;

  constructor(file: string, name: string, value: unknown) {
    this.file = file;
    this.name = name;
    this.value = value;
  }

  /** The error for this value. The caller throws it. */
  wrong(says: string): Error {
    return new Error(`${this.file}: ${this.name}${this.name && ' '}${says}`);
  }

  shouldBe(what: string): Error {
    return this.wrong(`is ${JSON.stringify(this.value)}, and should be ${what}`);
  }

  private inside(key: string, value: unknown): Fact {
    return new Fact(this.file, this.name ? `${this.name}.${key}` : key, value);
  }

  private object(): Record<string, unknown> {
    if (typeof this.value !== 'object' || this.value === null || Array.isArray(this.value)) throw this.shouldBe('a group of names');
    return this.value as Record<string, unknown>;
  }

  /** A group with known names. A missing name is refused, and so is one nobody reads: it's usually a typing mistake. */
  fields<K extends string, O extends string = never>(needed: K[], optional: O[] = []): Record<K, Fact> & Partial<Record<O, Fact>> {
    const object = this.object();
    for (const key of needed) if (!Object.hasOwn(object, key)) throw this.inside(key, undefined).wrong('is missing');
    const known = new Set<string>([...needed, ...optional]);
    for (const key of Object.keys(object)) if (!known.has(key)) throw this.inside(key, undefined).wrong("isn't a name used here");
    return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, this.inside(key, value)])) as Record<K, Fact> & Partial<Record<O, Fact>>;
  }

  /** A group where the names are facts too, such as the tones. */
  group<T>(read: (fact: Fact, key: string) => T): Record<string, T> {
    return Object.fromEntries(Object.entries(this.object())
      .filter(([key]) => !key.startsWith('$'))
      .map(([key, value]) => [key, read(this.inside(key, value), key)]));
  }

  list(count?: number, why = ''): Fact[] {
    if (!Array.isArray(this.value)) throw this.shouldBe('a list');
    if (count !== undefined && this.value.length !== count) throw this.wrong(`has ${this.value.length}, and should have ${count}${why}`);
    return this.value.map((value, i) => new Fact(this.file, `${this.name}[${i}]`, value));
  }

  text(): string {
    if (typeof this.value !== 'string' || this.value === '') throw this.shouldBe('text');
    return this.value;
  }

  number(from = -Infinity, to = Infinity): number {
    if (typeof this.value !== 'number') throw this.shouldBe('a number');
    if (this.value < from || this.value > to) throw this.shouldBe(to === Infinity ? `a number from ${from}` : `a number from ${from} to ${to}`);
    return this.value;
  }

  /** The place of something in a list of `count` things. */
  place(count: number, what: string): number {
    if (!Number.isInteger(this.value) || (this.value as number) < 0 || (this.value as number) >= count) throw this.shouldBe(what);
    return this.value as number;
  }

  oneOf<T extends string>(...allowed: T[]): T {
    if (!allowed.includes(this.value as T)) throw this.shouldBe(`one of: ${allowed.join(', ')}`);
    return this.value as T;
  }

  matching(pattern: RegExp, what: string): string {
    if (typeof this.value !== 'string' || !pattern.test(this.value)) throw this.shouldBe(what);
    return this.value;
  }
}
