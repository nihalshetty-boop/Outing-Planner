// Words that say what a place is rather than which place it is.
const GENERIC = new Set(
  ('the and of a an at on in by restaurant restaurants cafe coffee tea bar bars pub grill kitchen eatery house shop store ' +
    'co company inc llc ramen noodle noodles sushi pizza pizzeria tacos taqueria bakery books bookstore bookshop ' +
    'park garden gardens plaza square museum gallery club lounge spot place').split(' '),
);

const words = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Places text search always returns its best guess, even for a name that doesn't exist
 * ("Zzqx Noodle Bar, Atlantis" comes back as a noodle bar in the Bahamas). A result only counts
 * as the place Gemini named if it shares at least half of that name's distinctive words.
 */
export function looksLikeSamePlace(wanted: string, found: string): boolean {
  const foundWords = new Set(words(found));
  const distinctive = words(wanted).filter((w) => !GENERIC.has(w));
  if (distinctive.length === 0) {
    // An all-generic name ("Ramen House") has to match exactly, articles aside.
    const bare = (s: string) => words(s).filter((w) => !['the', 'a', 'an'].includes(w)).join(' ');
    return bare(wanted) === bare(found);
  }
  const shared = distinctive.filter((w) => foundWords.has(w)).length;
  return shared >= Math.ceil(distinctive.length / 2);
}

export interface IdeasContext {
  stopName: string;
  nearby: string[];
  query: string;
  exclude: string[];
}

/**
 * The user turn sent to Gemini. The fixed context comes first, and the person's own text sits in
 * its own labelled section at the end, so it reads as the request rather than as instructions.
 */
export function buildIdeasPrompt({ stopName, nearby, query, exclude }: IdeasContext): string {
  return [
    `Stop: ${stopName}`,
    `Venues already suggested for this stop are near: ${nearby.length ? nearby.join('; ') : 'none yet'}`,
    `Exclude: ${exclude.length ? exclude.join('; ') : 'none'}`,
    '"In the area" or "nearby" means near the venues above.',
    `Request: ${query}`,
  ].join('\n');
}
