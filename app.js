"use strict";

const dialog = document.querySelector("#activity-dialog");
const body = document.querySelector("#dialog-body");
const dialogTitle = document.querySelector("#dialog-title");
const projector = document.querySelector("#projector");
const number = new Intl.NumberFormat("ar", { numberingSystem: "arab" });
const titles = {
  quiz: "تحدّي اللغة",
  order: "رتّبي الكلمات",
  story: "كلمة وحكاية",
  about: "عن المناسبة"
};

let session;
let opener;

function progress(label, index, total) {
  const description = `${label} ${number.format(index + 1)} من ${number.format(total)}`;
  return `<div class="progress-row">
    <span id="round-position">${description}</span>
    <progress aria-labelledby="round-position" value="${index + 1}" max="${total}"></progress>
  </div>`;
}

function heading(text) {
  return `<h2 id="scene-heading" tabindex="-1">${text}</h2>`;
}

function control(label, action, style = "primary", attributes = "") {
  return `<button type="button" class="button button-${style}" data-action="${action}" ${attributes}>${label}</button>`;
}

// Screen templates interpolate only fixed, locally authored strings and numeric state.
function showScene(markup) {
  body.innerHTML = markup;
  dialog.scrollTop = 0;
  if (dialog.open) body.querySelector("#scene-heading").focus({ preventScroll: true });
}

function showLevels() {
  showScene(`${heading("اختاري مستوى التحدّي")}
    <p class="instruction">تناقشن في الإجابة قبل اختيارها، ثمّ اقرأن تفسيرها معًا.</p>
    <div class="choice-list">
      <button type="button" class="choice" data-level="intro">المستوى التمهيدي<small>مفردات، إملاء، ومعلومات عن المناسبة</small></button>
      <button type="button" class="choice" data-level="advanced">المستوى المتقدّم<small>اشتقاق، نحو، وبلاغة</small></button>
    </div>`);
}

function showQuestion() {
  const { items, title } = quizLevels[session.level];
  const item = items[session.index];
  showScene(`${progress("السؤال", session.index, items.length)}
    ${heading(item.prompt)}
    <p class="instruction">${title} · اختاري إجابة واحدة.</p>
    <div class="choice-list" role="group" aria-labelledby="scene-heading">
      ${item.options.map((option, index) => `<button type="button" class="choice" data-answer="${index}">${option}</button>`).join("")}
    </div>
    <p class="feedback" role="status"></p>
    <div class="dialog-actions" hidden>
      ${control(session.index === items.length - 1 ? "شاهدي النتيجة" : "السؤال التالي", "next")}
    </div>`);
}

function answerQuestion(selected) {
  if (session.answered) return;
  session.answered = true;
  const item = quizLevels[session.level].items[session.index];
  const correct = selected === item.answer;
  if (correct) session.score += 1;

  for (const button of body.querySelectorAll("[data-answer]")) {
    button.setAttribute("aria-disabled", "true");
    const index = Number(button.dataset.answer);
    if (index === item.answer || index === selected) {
      const isAnswer = index === item.answer;
      button.dataset.state = isAnswer ? "correct" : "incorrect";
      const label = document.createElement("small");
      label.className = "answer-label";
      label.textContent = isAnswer ? "الإجابة الصحيحة" : "اختياركِ";
      button.append(label);
    }
    if (index !== selected) button.tabIndex = -1;
  }

  setFeedback(correct ? "أحسنتِ! " + item.explanation : "الإجابة الصحيحة هي «" + item.options[item.answer] + "». " + item.explanation, correct);
  body.querySelector(".dialog-actions").hidden = false;
}

function setFeedback(message, correct) {
  const feedback = body.querySelector(".feedback");
  feedback.dataset.state = correct ? "correct" : "incorrect";
  feedback.textContent = message;
}

function showOrder() {
  session.words = [];
  session.solved = false;
  showScene(`${progress("الجملة", session.index, sentences.length)}
    ${heading("كوّني جملة مفيدة")}
    <p class="instruction">اختاري الكلمات بالترتيب. اضغطي على كلمة في جملتك لإعادتها إلى المجموعة.</p>
    <span class="group-label" id="sentence-label">جملتكِ</span>
    <div class="words sentence" role="group" aria-labelledby="sentence-label"></div>
    <span class="group-label" id="bank-label">الكلمات المتاحة</span>
    <div class="words bank" role="group" aria-labelledby="bank-label"></div>
    <p class="feedback" role="status"></p>
    <div class="dialog-actions">
      ${control("تحقّقي", "check", "primary", "disabled")}
      ${control("أعيدي الترتيب", "clear", "secondary", "disabled")}
      ${control(session.index === sentences.length - 1 ? "أنهي النشاط" : "الجملة التالية", "next", "primary", "hidden")}
    </div>`);
  updateWords();
}

function updateWords() {
  const item = sentences[session.index];
  const available = item.words.map((_, index) => index).filter(index => !session.words.includes(index));
  const sentence = body.querySelector(".sentence");
  const bank = body.querySelector(".bank");
  sentence.innerHTML = session.words.length
    ? session.words.map(index => `<button type="button" class="word" data-remove="${index}" aria-label="أعيدي ${item.words[index]} إلى المجموعة">${item.words[index]}</button>`).join("")
    : '<span class="word-placeholder">تظهر الكلمات المختارة هنا</span>';
  bank.innerHTML = available.length
    ? available.map(index => `<button type="button" class="word" data-add="${index}">${item.words[index]}</button>`).join("")
    : '<span class="word-placeholder">اخترتِ كل الكلمات</span>';
  body.querySelector('[data-action="check"]').disabled = available.length > 0;
  body.querySelector('[data-action="clear"]').disabled = session.words.length === 0;
}

function changeWords(index, adding) {
  if (session.solved) return;
  if (adding) {
    session.words.push(index);
  } else {
    session.words = session.words.filter(word => word !== index);
  }
  body.querySelector(".feedback").textContent = "";
  updateWords();
  const target = adding
    ? body.querySelector(".bank button") ?? body.querySelector('[data-action="check"]')
    : body.querySelector(`[data-add="${index}"]`);
  target.focus();
}

function checkSentence() {
  const item = sentences[session.index];
  const order = session.words;
  const correct = item.orders.some(solution =>
    order.length === solution.length && solution.every((word, index) => order[index] === word)
  );
  setFeedback(correct ? "أحسنتِ! " + order.map(index => item.words[index]).join(" ") + "." : "حاولي مجدّدًا. " + item.hint, correct);
  if (!correct) return;

  session.solved = true;
  body.querySelector(".sentence").textContent = order.map(index => item.words[index]).join(" ") + ".";
  body.querySelector('[data-action="check"]').hidden = true;
  body.querySelector('[data-action="clear"]').hidden = true;
  const next = body.querySelector('[data-action="next"]');
  next.hidden = false;
  next.focus();
}

function showStory() {
  const item = stories[session.index];
  showScene(`${progress("البطاقة", session.index, stories.length)}
    <div class="word-card">${heading(item.word)}</div>
    <p class="instruction">خمّني معنى الكلمة مع زميلاتك، ثمّ اكشفن المعنى وابدأن الحكاية.</p>
    <div class="reveal-content" id="word-reveal" hidden>
      <p><strong>المعنى</strong> · ${item.meaning}</p>
      <p><strong>دوركنّ</strong> · ${item.prompt}</p>
    </div>
    <div class="dialog-actions">
      ${control("اكشفي المعنى", "reveal", "primary", 'aria-expanded="false" aria-controls="word-reveal"')}
      ${control(session.index === stories.length - 1 ? "أنهي النشاط" : "الكلمة التالية", "next", "secondary", "hidden")}
    </div>`);
}

function revealWord(button) {
  const expanded = button.getAttribute("aria-expanded") === "true";
  button.setAttribute("aria-expanded", String(!expanded));
  button.textContent = expanded ? "اكشفي المعنى" : "أخفي المعنى";
  body.querySelector("#word-reveal").hidden = expanded;
  body.querySelector('[data-action="next"]').hidden = expanded;
}

function showAbout() {
  showScene(`<div class="about">
    ${heading("لماذا نحتفل في ١٨ ديسمبر؟")}
    <p>في ١٨ ديسمبر ١٩٧٣ اعتمدت الجمعية العامة للأمم المتحدة العربية لغةً رسميةً ولغةَ عملٍ في الجمعية العامة ولجانها الرئيسية. ويُحتفى باللغة العربية عالميًا في هذا اليوم من كل عام.</p>
    <p>في مدرسة زيتا الثانوية للبنات نحتفي بالعربية من خلال أسئلةٍ وألعاب كلماتٍ وحكاياتٍ نؤلّفها معًا.</p>
    <p><a href="https://www.unesco.org/en/days/arabic-language" target="_blank" rel="noopener noreferrer">اليوم العالمي للغة العربية لدى اليونسكو (نافذة جديدة)</a></p>
    <div class="dialog-actions">${control("انتقلي إلى الأنشطة", "activities")}</div>
  </div>`);
}

function showSummary() {
  const quiz = session.activity === "quiz";
  const message = {
    quiz: "جرّبن المستوى الآخر أو انتقلن إلى نشاطٍ جديد.",
    order: "أكملتِ ترتيب الجمل الأربع. اقترحن جملةً جديدةً واطلبن من مجموعة أخرى ترتيب كلماتها.",
    story: "أنهيتِ البطاقات الأربع. اخترن كلمةً من حكاياتكنّ واصنعن لها بطاقة جديدة."
  };
  showScene(`${heading("أحسنتِ، اكتمل النشاط!")}
    ${quiz ? `<p class="score">${number.format(session.score)} من ${number.format(quizLevels[session.level].items.length)} إجابات صحيحة</p>` : ""}
    <p>${message[session.activity]}</p>
    <div class="dialog-actions">
      ${control("العودة إلى الأنشطة", "activities")}
      ${control(quiz ? "اختاري المستوى" : "ابدئي من جديد", "restart", "secondary")}
    </div>`);
}

function start(activity) {
  session = { activity, index: 0, score: 0, answered: false };
  ({ quiz: showLevels, order: showOrder, story: showStory, about: showAbout })[activity]();
}

function advance() {
  const { activity } = session;
  const total = { quiz: quizLevels[session.level]?.items.length, order: sentences.length, story: stories.length };
  session.index += 1;
  session.answered = false;
  if (session.index === total[activity]) {
    showSummary();
  } else {
    ({ quiz: showQuestion, order: showOrder, story: showStory })[activity]();
  }
}

function jumpToActivities() {
  history.replaceState(null, "", "#activities");
  document.querySelector("#activities").scrollIntoView();
  document.querySelector("#activities-title").focus({ preventScroll: true });
  setNav();
}

for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => {
    opener = button;
    start(button.dataset.open);
    dialog.showModal();
    body.querySelector("#scene-heading").focus({ preventScroll: true });
  });
}

dialog.addEventListener("close", () => {
  opener?.focus({ preventScroll: true });
  opener = null;
});

body.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, level, answer, add, remove } = button.dataset;
  if (level) {
    session.level = level;
    showQuestion();
  } else if (answer !== undefined) {
    answerQuestion(Number(answer));
  } else if (add !== undefined || remove !== undefined) {
    changeWords(Number(add ?? remove), add !== undefined);
  } else if (action === "check") {
    checkSentence();
  } else if (action === "clear") {
    session.words = [];
    body.querySelector(".feedback").textContent = "";
    updateWords();
    body.querySelector(".bank button").focus();
  } else if (action === "reveal") {
    revealWord(button);
  } else if (action === "next") {
    advance();
  } else if (action === "restart") {
    start(session.activity);
  } else if (action === "activities") {
    opener = null;
    dialog.close();
    jumpToActivities();
  }
});

function setNav() {
  const target = location.hash === "#activities" ? "#activities" : "#home";
  for (const link of document.querySelectorAll(".nav a")) {
    if (link.hash === target) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

window.addEventListener("hashchange", setNav);
document.querySelector("[data-start]").addEventListener("click", event => {
  event.preventDefault();
  jumpToActivities();
});
setNav();

function setProjector(enabled) {
  document.documentElement.classList.toggle("projecting", enabled);
  projector.setAttribute("aria-pressed", String(enabled));
  projector.querySelector(".icon").textContent = enabled ? "fullscreen_exit" : "fullscreen";
  document.querySelector("#projector-label").textContent = enabled ? "إنهاء وضع العرض" : "وضع العرض";
}

projector.addEventListener("click", async () => {
  const enabled = projector.getAttribute("aria-pressed") === "false";
  setProjector(enabled);
  try {
    if (enabled && document.fullscreenEnabled) {
      await document.documentElement.requestFullscreen();
    } else if (!enabled && document.fullscreenElement) {
      await document.exitFullscreen();
    }
  } catch {
    // The larger classroom layout also works in browsers that block fullscreen.
  }
});

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) setProjector(false);
});
