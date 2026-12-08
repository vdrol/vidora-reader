// Maths on the worksheet: how it looks (spaced operators, clear powers, stacked fractions)
// and how it sounds when read aloud ("144 divided by 12", "2 cubed", "3 over 4").

export const SUP_CHARS = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ";
const FROM_SUP = Object.fromEntries([...SUP_CHARS].map((c, i) => [c, "0123456789+-=()abcdefghijklmnoprstuvwxyz"[i]]));
const TO_SUP = Object.fromEntries(Object.entries(FROM_SUP).map(([k, v]) => [v, k]));
const SUP_RUN = new RegExp(`[${SUP_CHARS}]+`, "g");
export const OPS = "+−×÷=<>≤≥≠";
const OP_RE = /[+−×÷=<>≤≥≠]/;

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const isOperatorToken = (tok) => tok.length === 1 && OP_RE.test(tok);
export const FRACTION = /^(\(?)(\d+)\/(\d+)([.,;:)?]*)$/;

/** Space out operators and use a real minus sign, but only inside maths (never "x-ray"). */
export function tidyMathLine(line) {
  if (!/\d/.test(line) || !/[+\-−–×÷=*^/]|[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(line)) return line;
  return line.split(/(\s+)/).map((tok) => {
    if (/^\s+$/.test(tok) || /\//.test(tok)) return tok;       // fractions stay compact: one token
    let s = tok;
    s = s.replace(/(\d|\))\s*[*]\s*(?=[\d(])/g, "$1 × ");
    s = s.replace(/(\d)\s*[xX]\s*(?=\d)/g, "$1 × ");
    s = s.replace(/(\d|\)|[⁰¹²³⁴⁵⁶⁷⁸⁹])\s*[-–]\s*(?=[\d(√])/g, "$1 − ");
    s = s.replace(/(\d|\)|[⁰¹²³⁴⁵⁶⁷⁸⁹])\s*([+−×÷=<>≤≥≠])\s*(?=[\d(√_])/g, "$1 $2 ");
    s = s.replace(/\^\(?(\w+)\)?/g, (m, p) => ([...p].every((c) => TO_SUP[c]) ? [...p].map((c) => TO_SUP[c]).join("") : m));
    s = s.replace(/([\d)⁰¹²³⁴⁵⁶⁷⁸⁹ᵃ-ᶻ])([+−×÷=])$/, "$1 $2");
    return s;
  }).join("").replace(/(\S)\s*–\s*(?=\S)/g, (m, a) => (/[\d)⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(a) ? `${a} − ` : m))
    .replace(/\)\s*-\s*(?=\()/g, ") − ")
    .replace(/(\d)\s+[xX]\s+(?=\d)/g, "$1 × ");
}

/** HTML for a Latin/number chunk: powers become <sup>, operators get their own styling. */
export function mathHTML(text) {
  let html = "";
  let last = 0;
  for (const m of text.matchAll(SUP_RUN)) {
    html += opsHTML(text.slice(last, m.index));
    html += `<sup class="pw">${esc([...m[0]].map((c) => FROM_SUP[c]).join("").replace(/-/g, "−"))}</sup>`;
    last = m.index + m[0].length;
  }
  return html + opsHTML(text.slice(last));
}

function opsHTML(t) {
  return esc(t).replace(/√/g, '<span class="rt">√</span>').replace(/[÷×]/g, (c) => `<span class="op">${c}</span>`);
}

export function fractionHTML(tok) {
  const m = tok.match(FRACTION);
  return `${esc(m[1])}<span class="frac" aria-label="${m[2]} over ${m[3]}"><span class="fn">${m[2]}</span><span class="fd">${m[3]}</span></span>${esc(m[4])}`;
}

// ---------------------------------------------------------------- speech

const WORDS = {
  en: { "÷": "divided by", "×": "times", "+": "plus", "−": "minus", "=": "equals", "<": "is less than", ">": "is greater than",
        "≤": "is less than or equal to", "≥": "is greater than or equal to", "≠": "is not equal to", "%": "percent", "π": "pi",
        sq: "squared", cube: "cubed", pow: "to the power", root: (x) => `the square root of ${x}`, over: "over" },
  hi: { "÷": "भाग", "×": "गुणा", "+": "धन", "−": "ऋण", "=": "बराबर", "<": "से छोटा", ">": "से बड़ा",
        "≤": "से छोटा या बराबर", "≥": "से बड़ा या बराबर", "≠": "बराबर नहीं", "%": "प्रतिशत", "π": "पाई",
        sq: "का वर्ग", cube: "का घन", pow: "की घात", root: (x) => `${x} का वर्गमूल`, over: "बटा" },
};

/** What read-aloud should say for one token. Leaves ordinary words untouched. */
export function spokenToken(tok, lang) {
  const w = WORDS[lang === "hi" ? "hi" : "en"];
  if (tok.length === 1 && w[tok]) return w[tok];
  const frac = tok.match(FRACTION);
  if (frac) return `${frac[2]} ${w.over} ${frac[3]}${frac[4] ? "," : ""}`;
  if (!/[√%π]|[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]/.test(tok)) return tok;
  let t = tok.replace(/√\(?([\w.]+)\)?/g, (m, x) => w.root(x));
  t = t.replace(SUP_RUN, (m) => {
    const p = [...m].map((c) => FROM_SUP[c]).join("");
    return p === "2" ? ` ${w.sq}` : p === "3" ? ` ${w.cube}` : ` ${w.pow} ${p}`;
  });
  return t.replace(/%/g, ` ${w["%"]}`).replace(/π/g, w["π"]);
}

/** Turn selected text into a power: "2" -> "²". Characters without a superscript form use ^( ). */
export function toPower(text) {
  return [...text].every((c) => TO_SUP[c]) ? [...text].map((c) => TO_SUP[c]).join("") : `^(${text})`;
}

// ---------------------------------------------------------------- expressions with fractions
// A tiny parser for one compact maths token such as  (5ᵐ×5³×5⁻²)/(5⁻⁵)=5¹²  or  [(1/3)⁻²+(1/2)⁻³]÷(1/4)⁻²
// It draws stacked fractions and brackets, and writes what read-aloud should say, in order.

const OPEN = { "(": ")", "[": "]", "{": "}" };
const BIN = new Set(["+", "−", "-", "–", "×", "÷", "=", "<", ">", "≤", "≥", "≠", "/", "·"]);

function parseSeq(s, i, close) {
  const nodes = [];
  while (i < s.length) {
    const c = s[i];
    if (close && c === close) return { nodes, i: i + 1, closed: true };
    if (OPEN[c]) {
      const inner = parseSeq(s, i + 1, OPEN[c]);
      if (!inner.closed) { nodes.push({ t: "ch", v: c }); i += 1; continue; }   // unbalanced: plain bracket
      nodes.push({ t: "grp", open: c, close: OPEN[c], kids: inner.nodes });
      i = inner.i;
    } else if (BIN.has(c)) {
      nodes.push({ t: "op", v: c === "-" || c === "–" ? "−" : c });
      i += 1;
    } else if (/[\d.,]/.test(c)) {
      let j = i;
      while (j < s.length && /[\d.,]/.test(s[j])) j++;
      nodes.push({ t: "num", v: s.slice(i, j).replace(/[.,]$/, "") });
      if (/[.,]$/.test(s.slice(i, j))) nodes.push({ t: "ch", v: s[j - 1] });
      i = j;
    } else if (SUP_CHARS.includes(c)) {
      let j = i;
      while (j < s.length && SUP_CHARS.includes(s[j])) j++;
      const prev = nodes[nodes.length - 1];
      const pw = [...s.slice(i, j)].map((x) => FROM_SUP[x]).join("");
      if (prev) prev.pow = pw; else nodes.push({ t: "ch", v: s.slice(i, j) });
      i = j;
    } else if (c === "√") {
      nodes.push({ t: "root" });
      i += 1;
    } else {
      nodes.push({ t: /[A-Za-z]/.test(c) ? "var" : "ch", v: c });
      i += 1;
    }
  }
  return { nodes, i, closed: !close };
}

/** Turn  a / b  (a, b = numbers, variables or bracket groups) into fraction nodes. */
function fractions(nodes) {
  const out = [];
  for (let k = 0; k < nodes.length; k++) {
    const n = nodes[k];
    if (n.t === "grp") n.kids = fractions(n.kids);
    if (n.t === "op" && n.v === "/" && out.length && k + 1 < nodes.length) {
      const left = out[out.length - 1], right = nodes[k + 1];
      if (["num", "var", "grp"].includes(left.t) && ["num", "var", "grp"].includes(right.t) && !left.pow) {
        if (right.t === "grp") right.kids = fractions(right.kids);
        // A leading minus belongs in the numerator: −3/2
        let neg = false;
        if (out.length >= 2 && out[out.length - 2].t === "op" && out[out.length - 2].v === "−" &&
            (out.length === 2 || ["op", "grp"].includes(out[out.length - 3].t) || out[out.length - 3].t === "ch")) {
          if (out.length === 2 || out[out.length - 3].t !== "num") { out.splice(out.length - 2, 1); neg = true; }
        }
        out.pop();
        out.push({ t: "frac", num: left, den: right, neg, pow: right.pow });
        right.pow = undefined;
        k += 1;
        continue;
      }
    }
    out.push(n);
  }
  return out;
}

const E = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function powHTML(p) { return p ? `<sup class="pw">${E(p.replace(/-/g, "−"))}</sup>` : ""; }
/** Keep a base and its power together so the power sits right at the base's top-right corner. */
function withPow(base, p) { return p ? `<span class="pb">${base}${powHTML(p)}</span>` : `<span class="pb">${base}</span>`; }
const hasFrac = (n) => n.t === "frac" || (n.kids || []).some(hasFrac);

function nodeHTML(n, bare = false) {
  switch (n.t) {
    case "num": return withPow(`<b class="nm">${E(n.v)}</b>`, n.pow);
    case "var": return withPow(`<i class="vr">${E(n.v)}</i>`, n.pow);
    case "op": return n.v === "/" ? "/" : `<span class="op">${E(n.v)}</span>`;
    case "root": return `<span class="rt">√</span>`;
    case "grp": {
      const inner = n.kids.map((k) => nodeHTML(k)).join("");
      if (bare && !n.pow) return inner;
      const tall = n.kids.some(hasFrac) ? " tall" : "";
      return withPow(`<span class="br${tall}">${E(n.open)}</span>${inner}<span class="br${tall}">${E(n.close)}</span>`, n.pow);
    }
    case "frac":
      return withPow(`<span class="frac"><span class="fn">${n.neg ? "−" : ""}${nodeHTML(n.num, true)}</span><span class="fd">${nodeHTML(n.den, true)}</span></span>`, n.pow);
    default: return withPow(E(n.v), n.pow);
  }
}

function powWords(p, w) {
  if (!p) return "";
  const said = p.replace(/-/g, ` ${w["−"]} `).replace(/\s+/g, " ").trim();
  return p === "2" ? ` ${w.sq}` : p === "3" ? ` ${w.cube}` : ` ${w.pow} ${said}`;
}

function nodeSpeech(n, w) {
  switch (n.t) {
    case "num": case "var": return n.v + powWords(n.pow, w);
    case "op": return n.v === "/" ? w.over : w[n.v] || n.v;
    case "root": return w.rootWord;
    case "grp": {
      const inner = n.kids.map((k) => nodeSpeech(k, w)).join(" ");
      return n.pow ? `${w.open} ${inner} ${w.close}${powWords(n.pow, w)}` : `${w.open} ${inner} ${w.close}`;
    }
    case "frac": {
      const top = n.num.t === "grp" ? n.num.kids.map((k) => nodeSpeech(k, w)).join(" ") : nodeSpeech(n.num, w);
      const bot = n.den.t === "grp" ? n.den.kids.map((k) => nodeSpeech(k, w)).join(" ") : nodeSpeech(n.den, w);
      const complex = n.num.t === "grp" && n.num.kids.length > 1;
      const f = `${n.neg ? w["−"] + " " : ""}${top} ${complex ? w.allOver : w.over} ${bot}`;
      return n.pow ? `${w.open} ${f} ${w.close}${powWords(n.pow, w)}` : f;
    }
    default: return (n.v === "," ? "," : "") + powWords(n.pow, w);
  }
}

/** A compact maths token -> {html, spoken}, or null if it isn't maths worth parsing. */
export function renderExpression(tok, lang) {
  if (!/\//.test(tok) && !/[([{].*[⁰¹²³⁴⁵⁶⁷⁸⁹⁻ᵃ-ᶻ]/.test(tok)) return null;
  if (/[\u0900-\u097F]/.test(tok) || /[A-Za-z]{3,}/.test(tok)) return null;  // words, not maths
  const parsed = parseSeq(tok, 0, null);
  const nodes = fractions(parsed.nodes);
  const w = { ...WORDS[lang === "hi" ? "hi" : "en"] };
  w.open = lang === "hi" ? "कोष्ठक" : "bracket";
  w.close = lang === "hi" ? "कोष्ठक बंद" : "close bracket";
  w.rootWord = lang === "hi" ? "वर्गमूल" : "square root of";
  w.allOver = lang === "hi" ? "पूरे को बटा" : "all over";
  return {
    html: `<span class="ex">${nodes.map((n) => nodeHTML(n)).join("")}</span>`,
    spoken: nodes.map((n) => nodeSpeech(n, w)).join(" ").replace(/\s+/g, " ").trim(),
  };
}
