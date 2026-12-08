// Reader website: the question travels inside the QR code, after the '#'.
// Nothing is fetched except these page files, so it works on any network and the laptop can be off.
// The part after '#' is never sent to the web server by the browser.
import { esc } from "./sheet.js";
import { showQuestion } from "./listen-view.js";

const main = document.getElementById("main");

function fromB64(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === "undefined") throw new Error("old-browser");
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new TextDecoder().decode(await new Response(stream).arrayBuffer());
}

// Short names used inside the code (see PROFILE_SHORT in app/reader.py).
const SHORT = { f: "font", lh: "lineHeight", ls: "letterSpacing", ws: "wordSpacing", bg: "background",
  ak: "aksharaSpacing", mc: "matraColours", cj: "conjunctHelp", r: "ttsRate" };
function longProfile(p) {
  const out = {};
  for (const [k, v] of Object.entries(p || {})) out[SHORT[k] || k] = v;
  return out;
}

export async function decode(code) {
  if (code.startsWith("z")) return JSON.parse(await inflateRaw(fromB64(code.slice(1))));
  if (code.startsWith("j")) return JSON.parse(new TextDecoder().decode(fromB64(code.slice(1))));
  throw new Error("bad-code");
}

async function run() {
  const code = decodeURIComponent(location.hash.slice(1));
  if (!code || code === "hello") {
    main.innerHTML = `<div class="ok-box"><div class="tick">✓</div><h1>QR codes work on this phone</h1>
      <p>QR कोड इस फ़ोन पर काम करते हैं।</p>
      <p class="small">Printed worksheets will open here on any network: mobile data or any Wi-Fi.</p></div>`;
    return;
  }
  try {
    const data = await decode(code);
    document.getElementById("ws-title").textContent = data.t || "";
    const ws = { id: "", title: data.t || "", data: { gloss_language: data.g || "", items: [] } };
    showQuestion(main, ws, { id: "q", kind: "question", ...data.q }, longProfile(data.p));
  } catch (e) {
    main.innerHTML = e.message === "old-browser"
      ? `<p>This browser is too old to open the question. Please open the QR code in Chrome or update this phone's browser.</p>`
      : `<p>This QR code couldn't be read. Try scanning it again, holding the phone steady.</p><p class="small">${esc(e.message)}</p>`;
  }
}

window.addEventListener("hashchange", run);
run();
