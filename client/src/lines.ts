import type { CSSProperties } from 'react';

const LINE_COUNT = 6;

/** Each stop is a "line" on the route map; colors cycle through the `--line-N` tokens. */
export const lineStyle = (index: number) => ({ '--line': `var(--line-${(index % LINE_COUNT) + 1})` }) as CSSProperties;
