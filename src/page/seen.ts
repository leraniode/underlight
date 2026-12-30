/** Someone who asked for less motion sees everything finished and still. */
export const still = matchMedia('(prefers-reduced-motion: reduce)');

const waiting = new Map<Element, () => void>();
const watch = new IntersectionObserver(entries => {
  for (const { target, intersectionRatio, intersectionRect } of entries) {
    // most of it is there, or it fills most of the screen
    if (intersectionRatio < 0.6 && intersectionRect.height < innerHeight * 0.6) continue;
    watch.unobserve(target);
    waiting.get(target)?.();
    waiting.delete(target);
  }
}, { threshold: [0, 0.3, 0.6, 0.9] });

/** Once, when an element is properly in view. */
export function once(element: Element, then: () => void): void {
  waiting.set(element, then);
  watch.observe(element);
}
