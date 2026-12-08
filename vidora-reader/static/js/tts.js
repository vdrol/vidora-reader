// Read-aloud using the browser's built-in speech (free, offline on most devices, no API key).
// Highlights each word as it is spoken. Where a voice doesn't report word boundaries,
// it falls back to a timed estimate so the highlight still moves.
import { isDevanagariText } from "./indic.js";

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
let voices = [];
function loadVoices() { voices = synth ? synth.getVoices() : []; }
if (synth) { loadVoices(); synth.addEventListener?.("voiceschanged", loadVoices); }

export const ttsSupported = () => !!synth;

export function pickVoice(lang) {
  if (!voices.length) loadVoices();
  const want = lang === "hi" ? ["hi-IN", "hi"] : ["en-IN", "en-GB", "en-US", "en"];
  for (const w of want) {
    const v = voices.find((x) => x.lang && x.lang.replace("_", "-").toLowerCase().startsWith(w.toLowerCase()));
    if (v) return v;
  }
  return null;
}

export function hasVoice(lang) { return !!pickVoice(lang); }

let timer = null;
let current = null;

export function stop() {
  clearInterval(timer);
  timer = null;
  if (synth) synth.cancel();
  const c = current;
  current = null;
  c?.onEnd?.();
}

/**
 * speak(text, { rate, onWord(charIndex), onEnd(), lang })
 */
export function speak(text, { rate = 0.9, onWord, onEnd, lang } = {}) {
  stop();
  if (!synth || !text.trim()) { onEnd?.(); return; }
  const l = lang || (isDevanagariText(text) ? "hi" : "en");
  const u = new SpeechSynthesisUtterance(text.replace(/\n/g, ". "));
  const v = pickVoice(l);
  if (v) u.voice = v;
  u.lang = v ? v.lang : l === "hi" ? "hi-IN" : "en-IN";
  u.rate = Math.max(0.5, Math.min(1.3, Number(rate) || 0.9));
  let gotBoundary = false;
  const started = Date.now();
  // Fallback highlight: roughly 2.6 words per second at rate 1.
  const words = [...text.matchAll(/\S+/g)].map((m) => m.index);
  u.onstart = () => {
    timer = setInterval(() => {
      if (gotBoundary) { clearInterval(timer); return; }
      const idx = Math.floor(((Date.now() - started) / 1000) * 2.6 * u.rate);
      if (idx < words.length) onWord?.(words[idx]);
    }, 120);
  };
  u.onboundary = (e) => {
    if (e.name && e.name !== "word") return;
    gotBoundary = true;
    onWord?.(e.charIndex);
  };
  let done = false;
  const entry = {};
  const finish = () => {
    if (done) return;
    done = true;
    clearInterval(timer); timer = null;
    if (current === entry) current = null;
    onEnd?.();
  };
  entry.onEnd = finish;
  current = entry;
  u.onend = finish;
  u.onerror = finish;
  synth.speak(u);
}

/** Highlight helper: given a container with .w[data-o] spans, mark the word at a char offset. */
export function highlighter(container) {
  const spans = [...container.querySelectorAll(".w[data-o]")].map((el) => ({ el, o: Number(el.dataset.o) }));
  let last = null;
  return {
    at(ci) {
      let hit = null;
      for (const s of spans) { if (s.o <= ci) hit = s; else break; }
      if (hit && hit !== last) { last?.el.classList.remove("speaking"); hit.el.classList.add("speaking"); last = hit; }
    },
    clear() { last?.el.classList.remove("speaking"); last = null; },
  };
}
