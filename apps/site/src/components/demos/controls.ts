// The controls above each live demo in the docs: on/off toggles and the three-way color-mode switch.
import type { ColorMode } from 'affect-kit';

/** A toggle button (aria-pressed) that calls `on` with its new state. */
export function toggle(root: ParentNode, name: string, on: (next: boolean) => void): void {
  const btn = root.querySelector<HTMLButtonElement>(`[data-toggle="${name}"]`);
  btn?.addEventListener('click', () => {
    const next = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(next));
    on(next);
  });
}

/** The off / bg / words switch for `color-mode`. */
export function colorMode(root: ParentNode, on: (value: ColorMode | null) => void): void {
  const btns = [...root.querySelectorAll<HTMLButtonElement>('[data-color-mode] button')];
  for (const b of btns) {
    b.addEventListener('click', () => {
      btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      const value = b.dataset.val;
      on(value === 'background' || value === 'words' ? value : null);
    });
  }
}

/** A select that calls `on` with its value. */
export function select(root: ParentNode, name: string, on: (value: string) => void): void {
  root.querySelector<HTMLSelectElement>(`[data-select="${name}"]`)?.addEventListener('change', (e) => on((e.target as HTMLSelectElement).value));
}
