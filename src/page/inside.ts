/** See inside: one switch. The letters open, the film shows its lines, and the notes say where things come from. */
export function inside(change: (on: boolean) => void): void {
  const root = document.documentElement, button = document.querySelector<HTMLButtonElement>('.see')!;

  /** The heading or film nearest to where people read, and where it is. */
  const near = () => [...document.querySelectorAll('main :is(h1, h2, h3, canvas)')]
    .map(element => [element, element.getBoundingClientRect().top] as const)
    .filter(([, top]) => top > -40)
    .sort(([, a], [, b]) => Math.abs(a - innerHeight * 0.3) - Math.abs(b - innerHeight * 0.3))[0];

  const show = (on: boolean) => {
    const held = near();
    root.toggleAttribute('data-inside', on);
    button.ariaPressed = String(on);
    // notes take room above it, and what you were reading stays where it was
    if (held) scrollBy({ top: held[0].getBoundingClientRect().top - held[1], behavior: 'instant' });
    change(on);
    try { sessionStorage.setItem('underlight-inside', on ? '1' : ''); } catch { /* then it isn't remembered */ }
  };
  button.addEventListener('click', () => show(!root.hasAttribute('data-inside')));
  try { if (sessionStorage.getItem('underlight-inside')) show(true); } catch { /* the same */ }
}
