const STORAGE_KEY = "choiceReviewState.v1";
const CHAPTER_ORDER = ["导论", "第一章", "第二章", "第三章", "第四章", "第五章", "第六章", "第七章"];
const DIFFICULTY_ORDER = ["简单", "中等", "困难", "未标注"];

const defaultState = {
  currentQuestionId: null,
  selectedAnswers: {},
  submitted: {},
  correctMap: {},
  explanationVisible: {},
  wrongIds: [],
  favoriteIds: [],
  mode: "ordered",
  filters: {
    chapter: "all",
    difficulty: "all",
    type: "all"
  },
  randomOrderIds: [],
  randomSignature: ""
};

let state = loadState();
let allQuestions = [];
let currentQuestions = [];

const els = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  bindEvents();
  loadQuestions();
});

function cacheElements() {
  [
    "modeSelect",
    "chapterFilter",
    "difficultyFilter",
    "typeFilter",
    "enterWrongBtn",
    "clearWrongBtn",
    "restartBtn",
    "clearAllBtn",
    "messageArea",
    "emptyState",
    "emptyTitle",
    "emptyText",
    "questionCard",
    "progressText",
    "answerStateText",
    "favoriteBtn",
    "metaRow",
    "questionText",
    "optionsForm",
    "resultPanel",
    "resultBadge",
    "userAnswerText",
    "correctAnswerText",
    "explanationText",
    "prevBtn",
    "submitBtn",
    "explanationBtn",
    "removeWrongBtn",
    "nextBtn",
    "totalCount",
    "practiceCount",
    "answeredCount",
    "correctCount",
    "wrongCount",
    "accuracyRate",
    "wrongBookCount",
    "favoriteCount"
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
  els.modeSelect.addEventListener("change", () => {
    state.mode = els.modeSelect.value;
    state.currentQuestionId = null;
    applyPracticeList({ preserveCurrent: false, reshuffle: state.mode === "random" });
  });

  [els.chapterFilter, els.difficultyFilter, els.typeFilter].forEach((select) => {
    select.addEventListener("change", () => {
      state.filters = {
        chapter: els.chapterFilter.value,
        difficulty: els.difficultyFilter.value,
        type: els.typeFilter.value
      };
      state.currentQuestionId = null;
      applyPracticeList({ preserveCurrent: false, reshuffle: state.mode === "random" });
    });
  });

  els.enterWrongBtn.addEventListener("click", () => {
    state.mode = "wrong";
    els.modeSelect.value = "wrong";
    state.currentQuestionId = null;
    applyPracticeList({ preserveCurrent: false });
  });

  els.clearWrongBtn.addEventListener("click", () => {
    if (!state.wrongIds.length) {
      showMessage("错题本已经是空的。");
      return;
    }
    if (!window.confirm("确定要清空错题本吗？")) return;
    state.wrongIds = [];
    if (state.mode === "wrong") state.currentQuestionId = null;
    applyPracticeList({ preserveCurrent: false });
  });

  els.restartBtn.addEventListener("click", restartPractice);
  els.clearAllBtn.addEventListener("click", clearAllLocalData);

  els.favoriteBtn.addEventListener("click", toggleFavorite);
  els.optionsForm.addEventListener("change", handleAnswerChange);
  els.submitBtn.addEventListener("click", submitAnswer);
  els.explanationBtn.addEventListener("click", toggleExplanation);
  els.removeWrongBtn.addEventListener("click", removeCurrentFromWrongBook);
  els.prevBtn.addEventListener("click", () => moveQuestion(-1));
  els.nextBtn.addEventListener("click", () => moveQuestion(1));
}

async function loadQuestions() {
  showMessage("正在加载题目...");

  try {
    const response = await fetch("questions.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("questions.json 必须是数组");
    }

    allQuestions = data.map(normalizeQuestion).filter(Boolean);
    if (!allQuestions.length) {
      throw new Error("questions.json 中没有有效题目");
    }

    syncStateWithQuestions();
    populateFilters();
    hydrateControls();
    hideMessage();
    applyPracticeList({ preserveCurrent: true });
  } catch (error) {
    allQuestions = [];
    currentQuestions = [];
    renderStats();
    renderEmptyState(
      "题目加载失败",
      "题目加载失败，请确认 questions.json 文件是否存在，或者是否通过本地服务器打开网页。"
    );
    showMessage(`题目加载失败：${error.message}`);
  }
}

function normalizeQuestion(question) {
  if (!question || question.id === undefined || !question.question || !question.options) {
    return null;
  }

  const type = question.type === "multiple" ? "multiple" : "single";
  return {
    id: question.id,
    type,
    chapter: question.chapter || "未分类",
    difficulty: question.difficulty || "未标注",
    tags: Array.isArray(question.tags) ? question.tags : [],
    question: question.question,
    options: question.options,
    answer: Array.isArray(question.answer) ? question.answer.map(String) : [],
    explanation: question.explanation || "暂无解析。"
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const saved = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...saved,
      filters: {
        ...defaultState.filters,
        ...(saved.filters || {})
      },
      selectedAnswers: saved.selectedAnswers || {},
      submitted: saved.submitted || {},
      correctMap: saved.correctMap || {},
      explanationVisible: saved.explanationVisible || {},
      wrongIds: Array.isArray(saved.wrongIds) ? saved.wrongIds.map(String) : [],
      favoriteIds: Array.isArray(saved.favoriteIds) ? saved.favoriteIds.map(String) : [],
      randomOrderIds: Array.isArray(saved.randomOrderIds) ? saved.randomOrderIds.map(String) : []
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function syncStateWithQuestions() {
  const validIds = new Set(allQuestions.map((question) => getId(question)));
  state.wrongIds = uniqueIds(state.wrongIds).filter((id) => validIds.has(id));
  state.favoriteIds = uniqueIds(state.favoriteIds).filter((id) => validIds.has(id));
  state.randomOrderIds = uniqueIds(state.randomOrderIds).filter((id) => validIds.has(id));

  ["selectedAnswers", "submitted", "correctMap", "explanationVisible"].forEach((key) => {
    Object.keys(state[key]).forEach((id) => {
      if (!validIds.has(id)) delete state[key][id];
    });
  });

  if (state.currentQuestionId && !validIds.has(String(state.currentQuestionId))) {
    state.currentQuestionId = null;
  }
}

function populateFilters() {
  fillSelect(els.chapterFilter, "全部章节", sortByPreferredOrder(uniqueValues(allQuestions.map((item) => item.chapter)), CHAPTER_ORDER));
  fillSelect(els.difficultyFilter, "全部难度", sortByPreferredOrder(uniqueValues(allQuestions.map((item) => item.difficulty)), DIFFICULTY_ORDER));
}

function fillSelect(select, allText, values) {
  const currentValue = select.value;
  select.innerHTML = "";

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = allText;
  select.appendChild(allOption);

  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });

  select.value = values.includes(currentValue) ? currentValue : "all";
}

function hydrateControls() {
  els.modeSelect.value = ["ordered", "random", "wrong", "favorite"].includes(state.mode) ? state.mode : "ordered";
  state.mode = els.modeSelect.value;

  els.chapterFilter.value = optionExists(els.chapterFilter, state.filters.chapter) ? state.filters.chapter : "all";
  els.difficultyFilter.value = optionExists(els.difficultyFilter, state.filters.difficulty) ? state.filters.difficulty : "all";
  els.typeFilter.value = ["all", "single", "multiple"].includes(state.filters.type) ? state.filters.type : "all";

  state.filters = {
    chapter: els.chapterFilter.value,
    difficulty: els.difficultyFilter.value,
    type: els.typeFilter.value
  };
}

function optionExists(select, value) {
  return Array.from(select.options).some((option) => option.value === value);
}

function applyPracticeList({ preserveCurrent = true, reshuffle = false } = {}) {
  const baseQuestions = getFilteredQuestions();

  if (state.mode === "random") {
    const signature = baseQuestions.map((question) => getId(question)).join("|");
    if (reshuffle || state.randomSignature !== signature) {
      state.randomOrderIds = shuffle(baseQuestions.map((question) => getId(question)));
      state.randomSignature = signature;
    }
    const questionById = new Map(baseQuestions.map((question) => [getId(question), question]));
    currentQuestions = state.randomOrderIds.map((id) => questionById.get(id)).filter(Boolean);
  } else {
    currentQuestions = baseQuestions;
  }

  const currentId = state.currentQuestionId ? String(state.currentQuestionId) : null;
  const hasCurrent = currentId && currentQuestions.some((question) => getId(question) === currentId);

  if (!preserveCurrent || !hasCurrent) {
    state.currentQuestionId = currentQuestions.length ? getId(currentQuestions[0]) : null;
  } else {
    state.currentQuestionId = currentId;
  }

  saveState();
  render();
}

function getFilteredQuestions() {
  const wrongSet = new Set(state.wrongIds);
  const favoriteSet = new Set(state.favoriteIds);

  return allQuestions.filter((question) => {
    if (state.filters.chapter !== "all" && question.chapter !== state.filters.chapter) return false;
    if (state.filters.difficulty !== "all" && question.difficulty !== state.filters.difficulty) return false;
    if (state.filters.type !== "all" && question.type !== state.filters.type) return false;
    if (state.mode === "wrong" && !wrongSet.has(getId(question))) return false;
    if (state.mode === "favorite" && !favoriteSet.has(getId(question))) return false;
    return true;
  });
}

function render() {
  renderStats();

  if (!allQuestions.length) {
    renderEmptyState("暂无题目", "请先确认 questions.json 中有题目数据。");
    return;
  }

  if (!currentQuestions.length) {
    renderEmptyState(...getEmptyStateCopy());
    return;
  }

  els.emptyState.classList.add("hidden");
  els.questionCard.classList.remove("hidden");
  renderQuestion();
}

function renderQuestion() {
  const question = getCurrentQuestion();
  if (!question) return;

  const id = getId(question);
  const index = getCurrentIndex();
  const selected = getSelectedAnswer(id);
  const submitted = Boolean(state.submitted[id]);
  const visibleExplanation = Boolean(state.explanationVisible[id]);
  const isCorrect = Boolean(state.correctMap[id]);

  els.progressText.textContent = `第 ${index + 1} / ${currentQuestions.length} 题`;
  els.answerStateText.textContent = `当前状态：${getAnswerStateText(id)}`;
  els.favoriteBtn.textContent = isFavorite(id) ? "取消收藏" : "收藏";
  els.favoriteBtn.classList.toggle("button-primary", isFavorite(id));
  els.favoriteBtn.classList.toggle("button-secondary", !isFavorite(id));

  els.metaRow.innerHTML = "";
  [
    { text: question.type === "single" ? "单选题" : "多选题", className: "badge-type" },
    { text: question.chapter },
    { text: question.difficulty, className: "badge-difficulty" },
    ...question.tags.map((tag) => ({ text: tag }))
  ].forEach((badge) => {
    const span = document.createElement("span");
    span.className = `badge ${badge.className || ""}`.trim();
    span.textContent = badge.text;
    els.metaRow.appendChild(span);
  });

  els.questionText.textContent = question.question;
  renderOptions(question, selected, submitted, visibleExplanation);
  renderResult(question, selected, submitted, visibleExplanation, isCorrect);

  els.prevBtn.disabled = index <= 0;
  els.nextBtn.disabled = index >= currentQuestions.length - 1;
  els.submitBtn.disabled = submitted;
  els.explanationBtn.textContent = visibleExplanation ? "隐藏解析" : "查看解析";
  els.removeWrongBtn.classList.toggle("hidden", !isWrong(id));
}

function renderOptions(question, selected, submitted, visibleExplanation) {
  const correctAnswer = normalizeAnswer(question.answer);
  const shouldMark = submitted || visibleExplanation;
  const inputType = question.type === "multiple" ? "checkbox" : "radio";

  els.optionsForm.innerHTML = "";
  getOptionKeys(question.options).forEach((key) => {
    const label = document.createElement("label");
    label.className = "option-item";
    if (selected.includes(key)) label.classList.add("option-selected");
    if (shouldMark && correctAnswer.includes(key)) label.classList.add("option-correct");
    if (shouldMark && selected.includes(key) && !correctAnswer.includes(key)) label.classList.add("option-wrong");

    const input = document.createElement("input");
    input.type = inputType;
    input.name = "answer";
    input.value = key;
    input.checked = selected.includes(key);
    input.disabled = submitted;

    const keySpan = document.createElement("span");
    keySpan.className = "option-key";
    keySpan.textContent = key;

    const textSpan = document.createElement("span");
    textSpan.className = "option-text";
    textSpan.textContent = question.options[key];

    label.append(input, keySpan, textSpan);
    els.optionsForm.appendChild(label);
  });
}

function renderResult(question, selected, submitted, visibleExplanation, isCorrect) {
  if (!submitted && !visibleExplanation) {
    els.resultPanel.classList.add("hidden");
    return;
  }

  const answerText = formatAnswer(question.answer);
  els.resultPanel.classList.remove("hidden");
  els.resultBadge.className = "result-badge";

  if (submitted) {
    els.resultBadge.classList.add(isCorrect ? "success" : "danger");
    els.resultBadge.textContent = isCorrect ? "回答正确" : "回答错误";
    els.userAnswerText.textContent = `你的答案：${selected.length ? formatAnswer(selected) : "未选择"}`;
  } else {
    els.resultBadge.classList.add("neutral");
    els.resultBadge.textContent = "已查看解析";
    els.userAnswerText.textContent = `当前选择：${selected.length ? formatAnswer(selected) : "未选择"}`;
  }

  els.correctAnswerText.textContent = `正确答案：${answerText}`;
  els.explanationText.textContent = `解析：${question.explanation}`;
}

function renderStats() {
  const currentIds = currentQuestions.map((question) => getId(question));
  const answered = currentIds.filter((id) => state.submitted[id]).length;
  const correct = currentIds.filter((id) => state.submitted[id] && state.correctMap[id]).length;
  const wrong = answered - correct;
  const accuracy = answered ? `${((correct / answered) * 100).toFixed(1)}%` : "0%";

  els.totalCount.textContent = String(allQuestions.length);
  els.practiceCount.textContent = String(currentQuestions.length);
  els.answeredCount.textContent = String(answered);
  els.correctCount.textContent = String(correct);
  els.wrongCount.textContent = String(wrong);
  els.accuracyRate.textContent = accuracy;
  els.wrongBookCount.textContent = String(state.wrongIds.length);
  els.favoriteCount.textContent = String(state.favoriteIds.length);
}

function renderEmptyState(title, text) {
  els.questionCard.classList.add("hidden");
  els.emptyState.classList.remove("hidden");
  els.emptyTitle.textContent = title;
  els.emptyText.textContent = text;
}

function getEmptyStateCopy() {
  if (state.mode === "wrong") {
    return ["错题本为空", "当前没有符合筛选条件的错题。答错题目后会自动加入错题本。"];
  }
  if (state.mode === "favorite") {
    return ["收藏题为空", "当前没有符合筛选条件的收藏题。点击题目右上角的收藏按钮即可加入。"];
  }
  return ["暂无题目", "当前筛选条件下没有题目，请调整章节、难度或题型。"];
}

function handleAnswerChange() {
  const question = getCurrentQuestion();
  if (!question) return;

  const id = getId(question);
  if (state.submitted[id]) return;

  state.selectedAnswers[id] = readSelectedAnswer(question);
  saveState();
  els.answerStateText.textContent = `当前状态：${getAnswerStateText(id)}`;
}

function submitAnswer() {
  const question = getCurrentQuestion();
  if (!question) return;

  const id = getId(question);
  const selected = readSelectedAnswer(question);
  if (!selected.length) {
    showMessage("请先选择答案，再提交。");
    return;
  }

  hideMessage();
  state.selectedAnswers[id] = selected;
  state.submitted[id] = true;
  state.correctMap[id] = isSameAnswer(selected, question.answer);
  state.explanationVisible[id] = true;

  if (!state.correctMap[id]) {
    state.wrongIds = uniqueIds([...state.wrongIds, id]);
  }

  saveState();
  render();
}

function toggleExplanation() {
  const question = getCurrentQuestion();
  if (!question) return;

  const id = getId(question);
  state.explanationVisible[id] = !state.explanationVisible[id];
  saveState();
  renderQuestion();
}

function toggleFavorite() {
  const question = getCurrentQuestion();
  if (!question) return;

  const id = getId(question);
  state.favoriteIds = isFavorite(id)
    ? state.favoriteIds.filter((item) => item !== id)
    : uniqueIds([...state.favoriteIds, id]);

  if (state.mode === "favorite" && !isFavorite(id)) {
    state.currentQuestionId = null;
    applyPracticeList({ preserveCurrent: false });
    return;
  }

  saveState();
  render();
}

function removeCurrentFromWrongBook() {
  const question = getCurrentQuestion();
  if (!question) return;

  const id = getId(question);
  state.wrongIds = state.wrongIds.filter((item) => item !== id);

  if (state.mode === "wrong") {
    state.currentQuestionId = null;
    applyPracticeList({ preserveCurrent: false });
    return;
  }

  saveState();
  render();
}

function moveQuestion(step) {
  const index = getCurrentIndex();
  const nextIndex = index + step;
  if (nextIndex < 0 || nextIndex >= currentQuestions.length) return;

  state.currentQuestionId = getId(currentQuestions[nextIndex]);
  saveState();
  hideMessage();
  renderQuestion();
}

function restartPractice() {
  state.selectedAnswers = {};
  state.submitted = {};
  state.correctMap = {};
  state.explanationVisible = {};
  state.currentQuestionId = currentQuestions.length ? getId(currentQuestions[0]) : null;
  saveState();
  applyPracticeList({ preserveCurrent: false });
  showMessage("已重新开始练习，错题本和收藏题已保留。");
}

function clearAllLocalData() {
  if (!window.confirm("确定要清空所有本地数据吗？答题记录、错题本、收藏和筛选条件都会被清除。")) return;

  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(defaultState);
  hydrateControls();
  applyPracticeList({ preserveCurrent: false, reshuffle: true });
  showMessage("所有本地数据已清空。");
}

function readSelectedAnswer(question = getCurrentQuestion()) {
  const validOptions = question ? new Set(getOptionKeys(question.options)) : null;
  return Array.from(els.optionsForm.querySelectorAll("input[name='answer']:checked"))
    .map((input) => input.value)
    .filter((value) => !validOptions || validOptions.has(value))
    .sort();
}

// Compare answers as exact sets so multi-select, missed, or wrong options all fail.
function isSameAnswer(userAnswer, correctAnswer) {
  const user = normalizeAnswer(userAnswer);
  const correct = normalizeAnswer(correctAnswer);
  if (user.length !== correct.length) return false;
  return user.every((item, index) => item === correct[index]);
}

function normalizeAnswer(answer) {
  const normalized = (Array.isArray(answer) ? answer : [])
    .map((item) => String(item).trim().toUpperCase())
    .filter(Boolean);

  return Array.from(new Set(normalized)).sort();
}

function getSelectedAnswer(id) {
  return normalizeAnswer(state.selectedAnswers[id] || []);
}

function getAnswerStateText(id) {
  if (state.submitted[id]) {
    return state.correctMap[id] ? "已提交，回答正确" : "已提交，回答错误";
  }

  const selected = getSelectedAnswer(id);
  return selected.length ? `已选择 ${formatAnswer(selected)}` : "未作答";
}

function getCurrentQuestion() {
  if (!state.currentQuestionId) return currentQuestions[0] || null;
  return currentQuestions.find((question) => getId(question) === String(state.currentQuestionId)) || currentQuestions[0] || null;
}

function getCurrentIndex() {
  const question = getCurrentQuestion();
  if (!question) return -1;
  return currentQuestions.findIndex((item) => getId(item) === getId(question));
}

function getOptionKeys(options) {
  return Object.keys(options).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

function formatAnswer(answer) {
  return normalizeAnswer(answer).join("、");
}

function getId(question) {
  return String(question.id);
}

function isWrong(id) {
  return state.wrongIds.includes(String(id));
}

function isFavorite(id) {
  return state.favoriteIds.includes(String(id));
}

function uniqueIds(ids) {
  return Array.from(new Set((ids || []).map(String)));
}

function uniqueValues(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
}

function sortByPreferredOrder(values, preferredOrder) {
  const orderMap = new Map(preferredOrder.map((value, index) => [value, index]));
  return [...values].sort((a, b) => {
    const aOrder = orderMap.has(a) ? orderMap.get(a) : Number.MAX_SAFE_INTEGER;
    const bOrder = orderMap.has(b) ? orderMap.get(b) : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.localeCompare(b, "zh-Hans-CN");
  });
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
}

function showMessage(text) {
  els.messageArea.textContent = text;
  els.messageArea.classList.remove("hidden");
}

function hideMessage() {
  els.messageArea.classList.add("hidden");
  els.messageArea.textContent = "";
}
