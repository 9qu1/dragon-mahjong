// 音量の画面: 音の種類ごとのつまみ。はなすと、その音が試しに鳴る
import { MIX, mix, setMix, setMute, resetMix, tryOut, unlock } from "./sound.js?v=c7f18ad";
const $ = (s) => document.querySelector(s);
export function initMixer() {
  const box = $("#mix"), rows = [{ k: "all", t: "全体" }, ...MIX];
  box.innerHTML = rows.map((m) => `<label class="${m.k === "all" ? "all" : ""}"><span>${m.t}</span><input type="range" min="0" max="100" step="5" data-k="${m.k}" aria-label="${m.t}の音量"><output></output></label>`).join("");
  const draw = () => { const v = mix(); for (const e of box.querySelectorAll("input")) { e.value = v[e.dataset.k]; e.style.setProperty("--v", v[e.dataset.k] + "%"); e.nextElementSibling.textContent = v[e.dataset.k] || "なし"; } box.classList.toggle("off", v.mute); $("#mute").textContent = v.mute ? "音を出す" : "音を消す"; $("#snd").textContent = v.mute || !v.all ? "音 なし" : "音量"; };
  box.addEventListener("input", (e) => { setMix(e.target.dataset.k, +e.target.value); draw(); }); box.addEventListener("change", (e) => tryOut(e.target.dataset.k));
  const open = (on) => { if (on) { unlock(); draw(); } $("#sound").classList.toggle("on", on); };
  $("#snd").onclick = $("#snd0").onclick = () => open(true); $("#mixclose").onclick = () => open(false); $("#sound").onclick = (e) => { if (e.target.id === "sound") open(false); };
  $("#mute").onclick = () => { setMute(!mix().mute); draw(); tryOut("all"); }; $("#mixreset").onclick = () => { resetMix(); draw(); tryOut("all"); }; draw();
}
