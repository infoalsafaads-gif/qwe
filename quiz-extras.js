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

  return { soundEnabled: () => sound, soundLabel, toggleSound, celebrate };
})();
