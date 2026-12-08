// Turns one item's text into formatted HTML (key words, numbers, blanks, Devanagari spacing)
// and, at the same time, the exact string that read-aloud will speak. Every word span carries
// data-o = its offset in that spoken string, so speech boundary events can highlight it.
import { DEV, devanagariHTML, isDevanagariText } from "./indic.js";
import { tidyMathLine, mathHTML, fractionHTML, FRACTION, isOperatorToken, spokenToken, SUP_CHARS, renderExpression } from "./math.js";

const BLANK = /_{2,}|\.{4,}|…+/g;
const NUMBER = new RegExp(`₹\\s?\\d[\\d,]*(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?[${SUP_CHARS}]*(?:\\s?(?:sq\\s?cm|cm|mm|km|kg|ml|m|g|l|litres?|millilitres?|%))?(?![\\w])|[०-९]+`, "g");

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function markRanges(line, keyTerms) {
  const marks = new Array(line.length).fill(0); // 0 plain, 1 key term, 2 number, 3 blank
  const lower = line.toLowerCase();
  for (const term of keyTerms || []) {
    const t = term.trim().toLowerCase();
    if (!t) continue;
    let i = lower.indexOf(t);
    while (i !== -1) {
      for (let k = i; k < i + t.length; k++) marks[k] = 1;
      i = lower.indexOf(t, i + t.length);
    }
  }
  for (const m of line.matchAll(NUMBER)) for (let k = m.index; k < m.index + m[0].length; k++) if (!marks[k]) marks[k] = 2;
  for (const m of line.matchAll(BLANK)) for (let k = m.index; k < m.index + m[0].length; k++) marks[k] = 3;
  return marks;
}

function wordInner(word, wordMarks, opts) {
  let html = "", i = 0;
  while (i < word.length) {
    const kind = wordMarks[i];
    let j = i;
    while (j < word.length && wordMarks[j] === kind) j++;
    const piece = word.slice(i, j);
    const chunk = DEV.test(piece) ? devanagariHTML(piece, opts) : mathHTML(piece);
    html += kind === 1 ? `<strong class="kt">${chunk}</strong>` : kind === 2 ? `<b class="nm">${chunk}</b>` : chunk;
    i = j;
  }
  return html;
}

/**
 * formatLines(lines, opts) -> { html: [lineHTML...], spoken: "..." }
 * opts: { keyTerms, akshara, matra, blankWord, startOffset, spokenSoFar }
 */
export function formatLines(lines, opts = {}) {
  const htmlLines = [];
  let spoken = opts.spokenSoFar || "";
  const lang = opts.lang || "en";
  for (const rawLine of lines) {
    const line = tidyMathLine(rawLine);
    if (spoken) spoken += "\n";
    const marks = markRanges(line, opts.keyTerms);
    const parts = [];
    // Tokenise into blanks and whitespace-separated words, keeping char positions.
    const re = /_{2,}|\.{4,}|…+|[^\s_…]+(?:_(?!_)[^\s_…]*)*|\S/g;
    for (const m of line.matchAll(re)) {
      const tok = m[0];
      if (marks[m.index] === 3) {
        const o = spoken.length;
        spoken += (spoken && !spoken.endsWith("\n") ? " " : "") + opts.blankWord;
        parts.push(`<span class="w blank" data-o="${o}" aria-label="${opts.blankWord}"></span>`);
        continue;
      }
      // Punctuation sticks to the previous word or blank so it never wraps onto its own line.
      if (/^[.,!?।:;)\]’”'"]+$/.test(tok) && parts.length) {
        spoken += tok;
        parts[parts.length - 1] = `<span class="nowrap">${parts[parts.length - 1]}${esc(tok)}</span>`;
        continue;
      }
      if (spoken && !spoken.endsWith("\n")) spoken += " ";
      const o = spoken.length;
      const ex = renderExpression(tok, lang);
      spoken += ex ? ex.spoken : spokenToken(tok, lang);
      let inner;
      if (ex) inner = ex.html;
      else if (isOperatorToken(tok)) inner = `<span class="op">${esc(tok)}</span>`;
      else if (FRACTION.test(tok)) inner = fractionHTML(tok);
      else inner = wordInner(tok, marks.slice(m.index, m.index + tok.length), opts);
      parts.push(`<span class="w${DEV.test(tok) ? " dv" : ""}" data-o="${o}">${inner}</span>`);
    }
    htmlLines.push(parts.join(" "));
  }
  return { html: htmlLines, spoken };
}

export function blankWordFor(text) {
  return isDevanagariText(text) ? "खाली जगह" : "blank";
}
