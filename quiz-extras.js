"use strict";

const quizExtras = (() => {
  const soundKey = "qwe-quiz-sound";
  let sound = true;
  let audio;
  try {
    sound = localStorage.getItem(soundKey) !== "off";
  } catch {
    // The toggle still works when storage is blocked.
  }

  function soundLabel() {
    return sound ? "الصوت مفعّل" : "الصوت مكتوم";
  }

  function toggleSound(button) {
    sound = !sound;
    button.setAttribute("aria-pressed", String(sound));
    button.textContent = soundLabel();
    try {
      localStorage.setItem(soundKey, sound ? "on" : "off");
    } catch {
      // The preference applies to the current page.
    }
  }

  async function playChime() {
    if (!sound) return;
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    try {
      audio ??= new Audio();
      if (audio.state === "suspended") await audio.resume();
      if (!sound || document.visibilityState === "hidden") return;

      const start = audio.currentTime;
      for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
        const note = audio.createOscillator();
        const volume = audio.createGain();
        const time = start + index * 0.095;
        note.type = "sine";
        note.frequency.value = frequency;
        volume.gain.setValueAtTime(0.001, time);
        volume.gain.exponentialRampToValueAtTime(0.11, time + 0.018);
        volume.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
        note.connect(volume).connect(audio.destination);
        note.addEventListener("ended", () => {
          note.disconnect();
          volume.disconnect();
        }, { once: true });
        note.start(time);
        note.stop(time + 0.23);
      }
    } catch {
      // Visual and textual feedback remain available on browsers with blocked audio.
    }
  }

  function celebrate(feedback) {
    void playChime();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const burst = document.createElement("span");
    burst.className = "answer-burst";
    burst.setAttribute("aria-hidden", "true");
    const colors = ["#186a4c", "#a57724", "#a04965", "#d68b43"];
    for (let index = 0; index < 12; index++) {
      const particle = document.createElement("span");
      const angle = index * Math.PI / 6;
      const distance = 18 + (index % 4) * 7;
      particle.style.setProperty("--x", Math.round(Math.cos(angle) * distance) + "px");
      particle.style.setProperty("--y", Math.round(Math.sin(angle) * distance) + "px");
      particle.style.setProperty("--particle-color", colors[index % colors.length]);
      burst.append(particle);
    }
    feedback.append(burst);
    window.setTimeout(() => burst.remove(), 760);
  }

  let worker;
  let nextId = 0;
  let active;

  function setTutorBusy(panel, busy) {
    for (const button of panel.querySelectorAll('[data-action="ai-explain"], [data-action="ai-example"]')) {
      button.setAttribute("aria-disabled", String(busy));
    }
    panel.querySelector('[data-action="ai-cancel"]').hidden = !busy;
  }

  function endTutor(message) {
    if (!active) return;
    const { panel } = active;
    panel.querySelector(".tutor-output").textContent = message;
    setTutorBusy(panel, false);
    active = null;
  }

  function stopWorker() {
    worker?.terminate();
    worker = null;
  }

  function tutorReply(matchIndex, fallback = false) {
    if (!active) return;
    const { item, selected, example, candidates } = active;
    const match = candidates[matchIndex];
    const reply = example
      ? `تمرين مشابه: ${match.prompt} الإجابة: ${match.answer}. ${match.explanation}`
      : `${selected === item.answer ? "إجابتكِ صحيحة. " : `اخترتِ «${selected}»، والإجابة «${item.answer}». `}${item.explanation} للمراجعة: ${match.prompt} الإجابة: ${match.answer}.`;
    endTutor((fallback ? "تعذّر تحميل المساعد. إليكِ تمرينًا من بنك الأسئلة. " : "") + reply);
  }

  function requestWorker() {
    if (worker) return worker;
    worker = new Worker(new URL("tutor-worker.js", document.baseURI), { type: "module" });
    worker.addEventListener("message", ({ data }) => {
      if (!active || data.id !== active.id) return;
      const output = active.panel.querySelector(".tutor-output");
      if (data.type === "progress") {
        output.textContent = `جارٍ تنزيل النموذج… ${data.percent}٪`;
      } else if (data.type === "matching") {
        output.textContent = "جارٍ اختيار مثال مرتبط بالسؤال وإجابتكِ…";
      } else if (data.type === "result") {
        tutorReply(data.matchIndex);
      } else if (data.type === "error") {
        tutorReply(0, true);
      }
    });
    worker.addEventListener("error", () => {
      stopWorker();
      tutorReply(0, true);
    });
    return worker;
  }

  function askTutor(panel, item, selected, example) {
    if (active?.panel === panel) return;
    const id = ++nextId;
    const candidates = Object.values(quizLevels).flatMap(level => level.items)
      .filter(candidate => candidate !== item && candidate.category === item.category);
    active = { id, panel, item, selected, example, candidates };
    setTutorBusy(panel, true);
    panel.querySelector(".tutor-output").textContent = "جارٍ تجهيز المساعد على جهازكِ…";
    try {
      requestWorker().postMessage({ id, item, selected, candidates });
    } catch {
      stopWorker();
      tutorReply(0, true);
    }
  }

  function cancelTutor(panel) {
    if (active?.panel !== panel) return;
    stopWorker();
    endTutor("أُوقفت المساعدة. يمكنكِ متابعة التحدّي أو المحاولة من جديد.");
    panel.querySelector('[data-action="ai-explain"]').focus();
  }

  return { soundEnabled: () => sound, soundLabel, toggleSound, celebrate, askTutor, cancelTutor };
})();
