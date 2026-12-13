const model = "Xenova/multilingual-e5-small";
const revision = "761b726dd34fb83930e26aab4e9ac3899aa1fa78";
let extractor;
let pending;
let current;
let lastPercent = -1;

async function loadModel() {
  const { env, pipeline } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
  return pipeline("feature-extraction", model, {
    revision,
    device: "wasm",
    dtype: "q8",
    progress_callback(update) {
      if (update.status !== "progress" || !update.file?.endsWith(".onnx")) return;
      if (!Number.isFinite(update.progress)) return;
      const percent = Math.floor(update.progress / 10) * 10;
      if (percent <= lastPercent) return;
      lastPercent = percent;
      self.postMessage({ id: (pending ?? current).id, type: "progress", percent });
    }
  });
}

const skills = [
  /ضدّ|عكس|متضاد/,
  /مرادف|معنىً قريبًا/,
  /جمع كلمة|مفرد كلمة/,
  /المدّ|حرف مدّ/,
  /همزة/,
  /الجذر/,
  /التشبيه|المشبّه/,
  /ما إعراب|علامة رفع/
];

async function matchQuestion({ item, selected, candidates }) {
  const query = `query: ${item.prompt} ${item.explanation} اختيار الطالبة: ${selected}`;
  const passages = candidates.map(candidate =>
    `passage: ${candidate.prompt} ${candidate.answer} ${candidate.explanation}`
  );
  const [question, ...examples] = (await extractor([query, ...passages], {
    pooling: "mean",
    normalize: true
  })).tolist();
  const skill = skills.find(pattern => pattern.test(item.prompt));
  let bestIndex = 0;
  let bestScore = -Infinity;
  for (const [index, example] of examples.entries()) {
    // Prefer the same named skill when the question explicitly identifies one.
    const similarity = example.reduce((sum, value, dimension) => sum + value * question[dimension], 0);
    const score = similarity + (skill?.test(candidates[index].prompt) ? 0.15 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }
  return bestIndex;
}

self.addEventListener("message", async ({ data }) => {
  pending = data;
  if (current) return;
  while (pending) {
    current = pending;
    pending = null;
    try {
      extractor ??= await loadModel();
      if (pending) continue;

      self.postMessage({ id: current.id, type: "matching" });
      const matchIndex = await matchQuestion(current);
      if (pending) continue;

      self.postMessage({ id: current.id, type: "result", matchIndex });
    } catch {
      self.postMessage({ id: (pending ?? current).id, type: "error" });
      pending = null;
      lastPercent = -1;
    }
  }
  current = null;
});
