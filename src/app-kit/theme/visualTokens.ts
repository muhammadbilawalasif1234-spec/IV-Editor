/** Keep visual identity separate from screen actions and native media engines. */
export const Typography = {
  display: {fontSize: 30, fontWeight: '800', letterSpacing: -0.7},
  heading: {fontSize: 21, fontWeight: '700', letterSpacing: -0.3},
  title: {fontSize: 17, fontWeight: '700'},
  body: {fontSize: 15, lineHeight: 22, fontWeight: '400'},
  caption: {fontSize: 13, lineHeight: 19, fontWeight: '400'},
  label: {fontSize: 14, fontWeight: '700'},
  eyebrow: {fontSize: 11, fontWeight: '700', letterSpacing: 1.3},
} as const;
export const Radii = {control: 14, card: 20, hero: 24, pill: 999} as const;
export const TouchTarget = 48;
export function clampProgress(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
}
