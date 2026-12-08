// One question, large, with a big Listen button. Used by the laptop's /listen page
// and by the reader website (where the question arrives inside the QR code).
import { renderSheet, esc, DEFAULT_PROFILE } from "./sheet.js";
import { speak, stop, highlighter, hasVoice, ttsSupported } from "./tts.js";
import { isDevanagariText } from "./indic.js";

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1A9 9 0 0 0 14 3.2z"/></svg>';

/** Draw `item` from worksheet `ws` into `main`, in the child's `profile`. */
export function showQuestion(main, ws, item, profile = DEFAULT_PROFILE) {
  profile = { ...DEFAULT_PROFILE, ...(profile || {}) };
  const hi = isDevanagariText(item.adapted || (item.steps || []).join(" ") || item.original || "");
  document.documentElement.lang = hi ? "hi" : "en";
  const big = { ...profile, size: Math.max(22, Number(profile.size) || 18), gloss: true };
  const r = renderSheet({ ...ws, data: { ...(ws.data || {}), items: [item] } }, big, {});
  const glossText = item.gloss || "";
  let rate = Number(profile.ttsRate) || 0.85;

  main.innerHTML = `<div class="qlabel">${hi ? "प्रश्न" : "Question"} ${esc(item.number || "")}</div>
    <div id="q">${r.html}</div>
    <button class="play" id="play" aria-pressed="false">${PLAY}<span>${hi ? "सुनो" : "Listen"}</span></button>
    <div class="controls">
      <button id="slow" class="${rate < 0.8 ? "on" : ""}">${hi ? "धीरे" : "Slower"}</button>
      <button id="normal" class="${rate >= 0.8 ? "on" : ""}">${hi ? "सामान्य" : "Normal"}</button>
      ${glossText ? `<button id="hint">${hi ? "Hint in English" : "हिंदी में सुनो"}</button>` : ""}
    </div>
    ${ttsSupported() ? (!hasVoice(hi ? "hi" : "en") ? `<p class="warn">${hi ? "This phone has no Hindi voice installed, so it may sound unusual." : ""}</p>` : "") : '<p class="warn">This browser cannot read aloud. Try Chrome.</p>'}`;
  // Hide the worksheet header/footer for a cleaner single-question view.
  main.querySelectorAll(".sheet-head, .sheet-foot, .sheet-help, .lines, .work").forEach((el) => el.remove());

  const hl = highlighter(main.querySelector(".sheet"));
  const btn = document.getElementById("play");
  const label = btn.querySelector("span");
  const idle = hi ? "सुनो" : "Listen";
  btn.addEventListener("click", () => {
    if (btn.getAttribute("aria-pressed") === "true") { stop(); return; }
    btn.setAttribute("aria-pressed", "true");
    label.textContent = hi ? "रोको" : "Stop";
    speak(r.spoken[item.id], { rate, onWord: (ci) => hl.at(ci), onEnd: () => { hl.clear(); btn.setAttribute("aria-pressed", "false"); label.textContent = idle; } });
  });
  document.getElementById("slow").addEventListener("click", (e) => { rate = 0.65; e.target.classList.add("on"); document.getElementById("normal").classList.remove("on"); });
  document.getElementById("normal").addEventListener("click", (e) => { rate = 0.9; e.target.classList.add("on"); document.getElementById("slow").classList.remove("on"); });
  document.getElementById("hint")?.addEventListener("click", () => { stop(); speak(glossText, { rate }); });
}
