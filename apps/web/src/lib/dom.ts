/** React 18 has no `fetchPriority` prop yet; pass the HTML attribute through as-is. */
export const HIGH_PRIORITY = { fetchpriority: 'high' } as Record<string, string>;
