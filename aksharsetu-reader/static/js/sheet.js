// Renders an adapted worksheet for one reading profile. Shared by the review preview,
// the print view, the student screen view and (partly) the listen page.
import { conjuncts, isDevanagariText, DEV, devanagariHTML } from "./indic.js";
import { formatLines, blankWordFor } from "./format.js";

export const FONTS = {
  lexend: { label: "Lexend", css: '"Lexend"' },
  opendyslexic: { label: "OpenDyslexic", css: '"OpenDyslexic"' },
  atkinson: { label: "Atkinson Hyperlegible", css: '"Atkinson Hyperlegible"' },
  system: { label: "Arial (school default)", css: "Arial" },
};
export const BACKGROUNDS = {
  cream: { label: "Cream", css: "#fbf5e6" },
  blue: { label: "Soft blue", css: "#e6eef7" },
  green: { label: "Soft green", css: "#e8f2e3" },
  peach: { label: "Peach", css: "#fbe9dc" },
  white: { label: "White", css: "#ffffff" },
};
export const DEFAULT_PROFILE = {
  font: "lexend", size: 17, lineHeight: 1.8, letterSpacing: 0.03, wordSpacing: 0.12, background: "cream",
  lineWidth: 62, aksharaSpacing: true, matraColours: false, conjunctHelp: true, gloss: true,
  answerFormat: "lines", ttsRate: 0.9, ruler: false,
};

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function sheetStyle(profile) {
  const p = { ...DEFAULT_PROFILE, ...profile };
  return [
    `--s-font:${(FONTS[p.font] || FONTS.lexend).css}`,
    `--s-size:${Number(p.size) || 17}px`,
    `--s-lh:${Number(p.lineHeight) || 1.8}`,
    `--s-ls:${Number(p.letterSpacing) || 0}em`,
    `--s-ws:${Number(p.wordSpacing) || 0}em`,
    `--s-bg:${(BACKGROUNDS[p.background] || BACKGROUNDS.cream).css}`,
    `--s-width:${Number(p.lineWidth) || 62}ch`,
  ].join(";");
}

export function sheetClasses(profile) {
  const p = { ...DEFAULT_PROFILE, ...profile };
  return ["sheet", p.aksharaSpacing ? "ak-on" : "", p.matraColours ? "mt-on" : ""].filter(Boolean).join(" ");
}

const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1A9 9 0 0 0 14 3.2z"/></svg>';

/** Text lines an item shows (adapted text, or original when there is no adaptation). */
export function itemLines(item, useOriginal = false) {
  if (useOriginal) return (item.original || "").split("\n").filter((l) => l.trim());
  if (item.steps && item.steps.length) return null; // rendered as steps
  return (item.adapted || item.original || "").split("\n").filter((l) => l.trim());
}

function answerArea(item, p, ws, lang, fmt) {
  const hi = lang === "hi";
  let html = "";
  const opts = (item.options_adapted && item.options_adapted.length ? item.options_adapted : item.options) || [];
  if (item.type === "mcq" && opts.length) {
    html += `<ul class="opts">${opts.map((o) => `<li><span class="box" aria-hidden="true"></span><span>${formatLines([o], fmt).html[0]}</span></li>`).join("")}</ul>`;
  } else if (item.type === "tf") {
    html += `<div class="tf"><span><span class="box"></span>${hi ? "सही" : "True"}</span><span><span class="box"></span>${hi ? "गलत" : "False"}</span></div>`;
  }
  if (p.answerFormat === "wordbank" && item.word_bank && item.word_bank.length && item.type !== "mcq") {
    html += `<div class="wb"><span class="wb-label">${hi ? "शब्द चुनो" : "Word bank"}</span>${item.word_bank.map((w) => `<span class="word">${formatLines([w], fmt).html[0]}</span>`).join("")}</div>`;
  } else if (item.type === "short" || item.type === "long" || item.type === "match") {
    const maths = /math|गणित/i.test(ws.subject || "") || /math|exponent|algebra|fraction|गणित/i.test(ws.title || "") ||
      /[÷×√⁰¹²³⁴⁵⁶⁷⁸⁹]|\d\s*[+\-−]\s*\d|\d\/\d/.test(item.original || "");
    const parts = ((item.adapted || item.original || "").match(/^\s*\(([a-h]|[ivx]{1,4})\)/gm) || []).length;
    if (maths && item.type === "short") {
      const h = parts ? 2.6 * parts + 1 : 5;
      html += `<div class="work" style="height:calc(var(--s-size) * ${h})" aria-label="${hi ? "हल करने की जगह" : "Working space"}"></div>`;
    } else {
      html += `<div class="lines">${"<i></i>".repeat(item.type === "long" ? 5 : Math.max(2, parts * 2))}</div>`;
    }
  }
  return html;
}

/**
 * renderSheet(ws, profile, opts) -> { html, spoken: {itemId: text} }
 * opts: { qr: bool, baseUrl, studentId, studentName, screen: bool, answers: bool, original: bool }
 */
export function renderSheet(ws, profile = {}, opts = {}) {
  const p = { ...DEFAULT_PROFILE, ...profile };
  const items = (ws.data && ws.data.items) || [];
  const allText = items.map((i) => (opts.original ? i.original : (i.adapted || (i.steps || []).join(" ") || i.original))).join(" ");
  const lang = isDevanagariText(allText) ? "hi" : "en";
  const glossLang = (ws.data && ws.data.gloss_language) || (lang === "hi" ? "en" : "hi");
  const glossLabel = glossLang === "hi" ? "हिंदी में:" : "In English:";
  const fmt = { akshara: p.aksharaSpacing, matra: p.matraColours, blankWord: blankWordFor(allText), lang };
  const spoken = {};
  let body = "";

  for (const item of items) {
    if (item.kind === "meta" || item.kind === "heading") {
      const r = formatLines(item.original.split("\n"), fmt);
      body += `<p class="sheet-meta">${item.kind === "heading" ? "<b>" : ""}${r.html.join("<br>")}${item.kind === "heading" ? "</b>" : ""}</p>`;
      continue;
    }
    const f = { ...fmt, keyTerms: opts.original ? [] : item.key_terms };
    let textHTML;
    let said = "";
    const lines = itemLines(item, opts.original);
    if (lines) {
      const r = formatLines(lines, f);
      textHTML = r.html.map((l) => `<span class="ln">${l}</span>`).join("");
      said = r.spoken;
    } else {
      const r = formatLines(item.steps, f);
      textHTML = `<ol class="steps">${r.html.map((l) => `<li>${l}</li>`).join("")}</ol>`;
      said = r.spoken;
    }
    const opts2 = (item.options_adapted && item.options_adapted.length ? item.options_adapted : item.options) || [];
    if (item.type === "mcq" && opts2.length) said += "\n" + opts2.join(". ");
    spoken[item.id] = said;

    let gloss = "";
    if (p.gloss && item.gloss && !opts.original) {
      const g = formatLines([item.gloss], { ...fmt, keyTerms: [] });
      gloss = `<span class="gloss" data-label="${esc(glossLabel)}" lang="${glossLang}">${g.html[0]}</span>`;
    }

    let side = "";
    if (opts.qr && item.kind === "question") {
      // The server builds the code: with a reader website the question travels inside it,
      // otherwise it points to this computer's /listen page.
      const src = `/api/qr/item?w=${encodeURIComponent(ws.id)}&i=${encodeURIComponent(item.id)}${opts.studentId ? "&s=" + encodeURIComponent(opts.studentId) : ""}${opts.qrStamp ? "&v=" + encodeURIComponent(opts.qrStamp) : ""}`;
      side = `<div class="qr${opts.bigQr ? " big" : ""}"><img alt="QR code: listen to question ${esc(item.number)}" src="${src}">${lang === "hi" ? "सुनो" : "Listen"}</div>`;
    } else if (opts.screen) {
      side = `<button class="speak" type="button" data-speak="${esc(item.id)}" aria-pressed="false" title="Read aloud" aria-label="Read aloud">${SPEAKER}</button>`;
    }

    const key = opts.answers && item.answer ? `<div class="answer-key">Answer: ${esc(item.answer)}</div>` : "";
    if (item.kind === "instruction") {
      body += `<div class="item instruction" data-item="${esc(item.id)}"><div class="num">${item.number ? esc(item.number) + "." : ""}</div><div class="body">${textHTML}${gloss}</div>${opts.screen ? side : ""}</div>`;
    } else {
      body += `<div class="item question" data-item="${esc(item.id)}"><div class="num">${esc(item.number)}${item.number ? "." : ""}</div>` +
        `<div class="body">${textHTML}${gloss}${opts.original ? "" : answerArea(item, p, ws, lang, fmt)}${key}</div>${side}</div>`;
    }
  }

  let help = "";
  if (p.conjunctHelp && !opts.original && DEV.test(allText)) {
    const cj = conjuncts(allText, 6);
    if (cj.length) {
      help = `<div class="sheet-help"><b>${lang === "hi" ? "जुड़े अक्षर:" : "Joined letters:"}</b> ` +
        cj.map((c) => `<span class="cj">${esc(c.conj)} = ${c.parts.map(esc).join(" + ")}</span>`).join("") + "</div>";
    }
  }

  const sub = [ws.class_name ? (lang === "hi" ? `कक्षा ${ws.class_name}` : `Class ${ws.class_name}`) : "", ws.subject].filter(Boolean).map(esc).join(" · ");
  const footRight = [opts.studentName ? esc(opts.studentName) : "", opts.qr ? (lang === "hi" ? "कोड स्कैन करके सवाल सुनो" : "Scan a code to hear the question") : ""].filter(Boolean).join(" · ");
  const html = `<article class="${sheetClasses(p)}" style="${sheetStyle(p)}" lang="${lang}">` +
    `<header class="sheet-head"><h2 class="sheet-title">${esc(ws.title)}</h2><span class="sheet-sub">${sub}</span></header>` +
    help + body +
    `<footer class="sheet-foot"><span>AksharSetu</span><span>${footRight}</span></footer></article>`;
  return { html, spoken, lang };
}
