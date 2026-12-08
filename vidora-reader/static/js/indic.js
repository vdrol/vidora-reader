// Devanagari helpers: akshara (syllable unit) segmentation, matra detection and conjunct breakdown.

export const DEV = /[ऀ-ॿ]/;
const DEV_G = /[ऀ-ॿ]/g;
const LAT_G = /[A-Za-z]/g;

// Dependent vowel signs (matras). U+093F (ि, short i) is written BEFORE the consonant but said after it,
// a classic source of confusion, so it gets its own colour.
const MATRA = /[ऺऻा-ौॎॏॕ-ॗॢॣ]/;
const MATRA_I = "ि";
const VIRAMA = "्";
const CONJUNCT = /(?:[क-हक़-य़]़?्)+[क-हक़-य़]़?/g;

export function isDevanagariText(text) {
  const d = (text.match(DEV_G) || []).length;
  const l = (text.match(LAT_G) || []).length;
  return d > l;
}

let segmenter = null;
try { segmenter = new Intl.Segmenter("hi", { granularity: "grapheme" }); } catch (e) { segmenter = null; }

/** Split text into aksharas. Joins clusters linked by a virama so conjuncts like क्ष stay whole. */
export function aksharas(text) {
  const raw = segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
  const out = [];
  for (const g of raw) {
    const prev = out[out.length - 1];
    if (prev && prev.endsWith(VIRAMA) && /^[क-हक़-य़]/.test(g)) out[out.length - 1] = prev + g;
    else out.push(g);
  }
  return out;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** CSS class for an akshara's matra colour. The whole akshara is coloured, because browsers
 *  shape a Devanagari cluster as one glyph and ignore colour on part of it. */
function matraClass(a) {
  if (a.includes(MATRA_I)) return "mt mt-i";
  return MATRA.test(a) ? "mt" : "";
}

/** Format a chunk of text: Devanagari aksharas get spans for spacing/colour; Latin text is escaped. */
export function devanagariHTML(text, { akshara = false, matra = false } = {}) {
  if (!DEV.test(text) || (!akshara && !matra)) return esc(text);
  let html = "";
  for (const a of aksharas(text)) {
    if (!DEV.test(a)) { html += esc(a); continue; }
    const cls = [akshara ? "ak" : "", matra ? matraClass(a) : ""].filter(Boolean).join(" ");
    html += cls ? `<span class="${cls}">${esc(a)}</span>` : esc(a);
  }
  return html;
}

/** Unique conjuncts in a text, with their parts: [{conj: "क्ष", parts: ["क्", "ष"]}] */
export function conjuncts(text, limit = 8) {
  const seen = new Map();
  for (const m of text.matchAll(CONJUNCT)) {
    const c = m[0];
    if (seen.has(c)) continue;
    const pieces = c.split(VIRAMA);
    const parts = pieces.map((p, i) => (i < pieces.length - 1 ? p + VIRAMA : p));
    seen.set(c, { conj: c, parts });
    if (seen.size >= limit) break;
  }
  return [...seen.values()];
}
