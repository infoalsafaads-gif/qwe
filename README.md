# اليوم العالمي للغة العربية

أنشطة اليوم العالمي للغة العربية في **مدرسة بنات زيتا الثانويه للبنات | Zayta Girls Secondary School**. بإشراف المديرة **أسماء أبو صفا**. تصميم وتطوير **لينا أبو صفا | Lina Abu Safa**.

## الاستخدام في الصف

- افتحي [موقع الفعالية](https://infoalsafaads-gif.github.io/qwe/) على حاسوب الصف. عند اختيار أي فعالية يملأ العرض الشاشة بخط كبير. إذا منع المتصفّح ملء الشاشة، تظل الفعالية تملأ مساحة الصفحة. اختاري «إغلاق الفعالية» للعودة.
- اضغطي «ابدئي التحدّي» لفتح السؤال الأول مباشرة. يتضمّن بنك الأسئلة ٨٠ سؤالًا بمستويين، ويمكن اختيار مستوى محدّد قبل الإجابة عن السؤال الأول في الجولة أو عند انتهائها. لا تتكرّر الأسئلة خلال التحدّي الواحد.
- للإجابة الصحيحة مؤثّر صوتي وبصري قصير. يوفر التحدّي زرًا لكتم الصوت، ويحترم الموقع تفضيل تقليل الحركة في الجهاز.
- بعد الإجابة، يتوفّر الشرح المكتوب فورًا. من «المساعدة بالذكاء الاصطناعي» يمكن مراجعة الإجابة أو اختيار تمرين مشابه من بنك الأسئلة. ينزّل المتصفّح النموذج عند تهيئة المساعد (نحو ١٥٠ ميغابايت). يمكن متابعة الأسئلة أثناء التنزيل.
- في «رتّبي الكلمات»، اختاري الكلمات بالترتيب. لا تتطلّب اللعبة السحب، ويمكن النقر على الكلمة لإعادتها إلى المجموعة.
- في «كلمة وحكاية»، خمّنّ المعنى قبل كشفه، ثم استخدمن الكلمة في الحكاية أو المناقشة المقترحة.

## Project

The QWE classroom sequence is **Question → Work with words → Explore**. Start with the quiz, work together on sentence ordering, then explore vocabulary through collaborative storytelling. Each activity also works independently. The site uses static HTML, CSS, and JavaScript. It collects no student information and needs no account, server, or build step.

The optional quiz tutor runs the multilingual E5-small model locally in a Web Worker using Transformers.js and WebAssembly. It fetches the pinned model weights from Hugging Face and the pinned inference library from jsDelivr. The model computes semantic similarity between the current question, selected answer, and related Arabic exercises. The tutor presents the best match with an authored explanation. Quiz inputs stay in the browser, and standard quiz feedback is available independently of the tutor.

To run locally, open `index.html` or serve the repository with `python3 -m http.server 3000`. GitHub Pages serves the root of the **gh-pages** branch. After changing **main**, publish the same revision with `git push origin main:gh-pages`.

Edit the question bank in `quiz.js` and the other activities in `activities.js`. The manuscript artwork was generated for this website and serves as decoration. The self-hosted fonts are distributed with their licenses in `assets/`.
