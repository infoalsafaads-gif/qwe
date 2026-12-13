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
let activityOwnsFullscreen = false;
const roundSize = 12;
const levelNames = { mixed: "متدرّج", intro: quizLevels.intro.title, advanced: quizLevels.advanced.title };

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

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const random = Math.floor(Math.random() * (index + 1));
    [result[index], result[random]] = [result[random], result[index]];
  }
  return result;
}

function remaining(level) {
  return quizLevels[level].items.filter(item => !session.seen.has(item));
}

function beginRound(level = session.level) {
  const intro = level === "advanced" ? [] : shuffle(remaining("intro"));
  const advanced = level === "intro" ? [] : shuffle(remaining("advanced"));
  const round = [];
  while (round.length < roundSize && (intro.length || advanced.length)) {
    if (intro.length) round.push(intro.pop());
    if (round.length < roundSize && advanced.length) round.push(advanced.pop());
  }
  session.level = level;
  session.round = round.map(item => ({ item, options: shuffle(item.options) }));
  session.index = 0;
  session.score = 0;
  session.answered = false;
  session.roundFinished = false;
  showQuestion();
}

function showLevels() {
  const intro = remaining("intro").length;
  const advanced = remaining("advanced").length;
  const options = [
    ["mixed", "أسئلة تمهيدية ومتقدّمة", intro + advanced],
    ["intro", "مفردات وإملاء وقراءة", intro],
    ["advanced", "اشتقاق ونحو وبلاغة", advanced]
  ];
  showScene(`${heading("اختاري مستوى التحدّي")}
    <div class="choice-list">
      ${options.map(([level, description, available]) => `<button type="button" class="choice" data-level="${level}" ${available ? "" : "disabled"}>${levelNames[level]}<small>${description} · ${number.format(available)} متبقّية</small></button>`).join("")}
    </div>
    <div class="dialog-actions">${control("عودة", "return-to-quiz", "secondary")}</div>`);
}

function soundControl() {
  return `<button type="button" class="sound-control" data-action="sound" aria-label="صوت الاحتفال" aria-pressed="${quizExtras.soundEnabled()}">${quizExtras.soundLabel()}</button>`;
}

function showQuestion() {
  const { item, options } = session.round[session.index];
  const last = session.index === session.round.length - 1;
  showScene(`<div class="quiz-context">
      <span class="quiz-category">${item.category}</span>
      <span class="quiz-round">الجولة ${number.format(session.roundNumber)} · ${levelNames[session.level]}</span>
      ${soundControl()}
    </div>
    ${progress("السؤال", session.index, session.round.length)}
    ${heading(item.prompt)}
    <div class="choice-list" role="group" aria-labelledby="scene-heading">
      ${options.map((option, index) => `<button type="button" class="choice" data-answer="${index}">${option}</button>`).join("")}
    </div>
    <p class="feedback" role="status"></p>
    <div class="dialog-actions quiz-next" hidden>
      ${control(last ? "شاهدي النتيجة" : "السؤال التالي", "next")}
    </div>
    ${session.index === 0 ? `<div class="dialog-actions" id="quiz-level-control">${control("اختاري المستوى", "levels", "secondary")}</div>` : ""}
    <details class="tutor" hidden>
      <summary>المساعدة بالذكاء الاصطناعي</summary>
      <p class="tutor-note">يعمل المساعد على جهازكِ. عند أول استخدام ينزّل المتصفّح النموذج (نحو ١٥٠ ميغابايت). يبحث المساعد في الأسئلة المراجَعة عن أمثلة مرتبطة بإجابتكِ.</p>
      <div class="dialog-actions">
        ${control("راجعي الإجابة", "ai-explain", "secondary")}
        ${control("مثال مشابه", "ai-example", "secondary")}
        ${control("إيقاف", "ai-cancel", "secondary", "hidden")}
      </div>
      <p class="tutor-output" role="status"></p>
    </details>`);
}

function answerQuestion(selected) {
  if (session.answered) return;
  session.answered = true;
  const { item, options } = session.round[session.index];
  const chosen = options[selected];
  const correct = chosen === item.answer;
  session.selected = chosen;
  session.seen.add(item);
  if (correct) {
    session.score += 1;
    session.totalCorrect += 1;
  }

  for (const button of body.querySelectorAll("[data-answer]")) {
    button.setAttribute("aria-disabled", "true");
    const index = Number(button.dataset.answer);
    const isAnswer = options[index] === item.answer;
    if (isAnswer || index === selected) {
      button.dataset.state = isAnswer ? "correct" : "incorrect";
      const label = document.createElement("small");
      label.className = "answer-label";
      label.textContent = isAnswer ? "الإجابة الصحيحة" : "اختياركِ";
      button.append(label);
    }
    if (index !== selected) button.tabIndex = -1;
  }

  setFeedback(correct ? "أحسنتِ! " + item.explanation : "الإجابة الصحيحة هي «" + item.answer + "». " + item.explanation, correct);
  if (correct) quizExtras.celebrate(body.querySelector(".feedback"));
  body.querySelector(".quiz-next").hidden = false;
  body.querySelector(".tutor").hidden = false;
  const levelControl = body.querySelector("#quiz-level-control");
  if (levelControl) levelControl.hidden = true;
  body.querySelector(".feedback").scrollIntoView({ block: "nearest" });
}

function showQuizSummary() {
  const available = remaining("intro").length + remaining("advanced").length;
  const total = quizLevels.intro.items.length + quizLevels.advanced.items.length;
  showScene(`${heading(available ? "أحسنتِ، اكتملت الجولة!" : "أحسنتِ، أكملتِ بنك الأسئلة!")}
    <p class="score">${number.format(session.score)} من ${number.format(session.round.length)} إجابات صحيحة في هذه الجولة</p>
    <p>الإجابات الصحيحة في جميع الجولات: ${number.format(session.totalCorrect)} من ${number.format(session.seen.size)}.</p>
    <p>${available ? `تبقّى ${number.format(available)} من أصل ${number.format(total)} سؤالًا.` : "يمكنكِ البدء من جديد بترتيب مختلف للأسئلة."}</p>
    <div class="dialog-actions">
      ${available ? control("تابعي إلى جولة جديدة", "next-round") + control("اختاري المستوى", "levels", "secondary") : control("ابدئي تحدّيًا جديدًا", "restart")}
      ${control("العودة إلى الأنشطة", "activities", "secondary")}
    </div>`);
}

function setFeedback(message, correct) {
  const feedback = body.querySelector(".feedback");
  feedback.dataset.state = correct ? "correct" : "incorrect";
  feedback.textContent = message;
}

function showOrder() {
  session.words = [];
  session.solved = false;
  showScene(`<div class="quiz-context">${soundControl()}</div>
    ${progress("الجملة", session.index, sentences.length)}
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
  quizExtras.celebrate(body.querySelector(".feedback"));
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
    <p>في مدرسة بنات زيتا الثانويه للبنات نحتفي بالعربية من خلال أسئلةٍ وألعاب كلماتٍ وحكاياتٍ نؤلّفها معًا.</p>
    <p><a href="https://www.unesco.org/en/days/arabic-language" target="_blank" rel="noopener noreferrer">اليوم العالمي للغة العربية لدى اليونسكو (نافذة جديدة)</a></p>
    <div class="dialog-actions">${control("انتقلي إلى الأنشطة", "activities")}</div>
  </div>`);
}

function showSummary() {
  const message = {
    order: "أكملتِ ترتيب الجمل الأربع. اقترحن جملةً جديدةً واطلبن من مجموعة أخرى ترتيب كلماتها.",
    story: "أنهيتِ البطاقات الأربع. اخترن كلمةً من حكاياتكنّ واصنعن لها بطاقة جديدة."
  };
  showScene(`${heading("أحسنتِ، اكتمل النشاط!")}
    <p>${message[session.activity]}</p>
    <div class="dialog-actions">
      ${control("العودة إلى الأنشطة", "activities")}
      ${control("ابدئي من جديد", "restart", "secondary")}
    </div>`);
}

function beginActivity(activity) {
  dialogTitle.textContent = titles[activity];
  session = { activity, index: 0 };
  if (activity === "quiz") {
    Object.assign(session, { level: "mixed", roundNumber: 1, seen: new Set(), totalCorrect: 0 });
    beginRound();
  } else {
    ({ order: showOrder, story: showStory, about: showAbout })[activity]();
  }
}

function advance() {
  const { activity } = session;
  session.index += 1;
  if (activity === "quiz") {
    session.answered = false;
    if (session.index === session.round.length) {
      session.roundFinished = true;
      showQuizSummary();
    } else {
      showQuestion();
    }
  } else {
    const list = activity === "order" ? sentences : stories;
    if (session.index === list.length) showSummary();
    else (activity === "order" ? showOrder : showStory)();
  }
}

function continueQuiz(level) {
  if (session.roundFinished) session.roundNumber += 1;
  if (level !== "mixed" && !remaining(level).length) level = "mixed";
  beginRound(level);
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
    const isActivity = button.dataset.open !== "about";
    dialog.classList.toggle("activity-screen", isActivity);
    dialog.querySelector(".icon-button").setAttribute("aria-label", isActivity ? "إغلاق الفعالية" : "إغلاق");
    beginActivity(button.dataset.open);
    dialog.showModal();
    if (isActivity && document.fullscreenEnabled && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        if (dialog.open && dialog.classList.contains("activity-screen")) {
          activityOwnsFullscreen = true;
        } else if (document.fullscreenElement === document.documentElement) {
          return document.exitFullscreen();
        }
      }).catch(() => {
        // The activity still covers the browser viewport when fullscreen is blocked.
      });
    }
    body.querySelector("#scene-heading").focus({ preventScroll: true });
  });
}

dialog.addEventListener("close", () => {
  if (activityOwnsFullscreen && document.fullscreenElement === document.documentElement) {
    void document.exitFullscreen().catch(() => {});
  }
  activityOwnsFullscreen = false;
  opener?.focus({ preventScroll: true });
  opener = null;
});

body.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, level, answer, add, remove } = button.dataset;
  if (level) {
    continueQuiz(level);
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
  } else if (action === "levels") {
    showLevels();
  } else if (action === "return-to-quiz") {
    if (session.roundFinished) showQuizSummary();
    else showQuestion();
  } else if (action === "next-round") {
    continueQuiz(session.level);
  } else if (action === "sound") {
    quizExtras.toggleSound(button);
  } else if (action === "ai-cancel") {
    quizExtras.cancelTutor(body.querySelector(".tutor"));
  } else if (action === "ai-explain" || action === "ai-example") {
    const { item } = session.round[session.index];
    quizExtras.askTutor(body.querySelector(".tutor"), item, session.selected, action === "ai-example");
  } else if (action === "restart") {
    beginActivity(session.activity);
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
  if (!document.fullscreenElement) {
    activityOwnsFullscreen = false;
    setProjector(false);
  }
});
