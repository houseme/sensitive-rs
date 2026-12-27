"use strict";

const select = selector => document.querySelector(selector);
const language = select(".language");
const navigation = select(".navigation");
const menu = select(".menu");
const source = select("#source");
const result = select("#result");
const matches = select("#matches");
const word = select("#word");
const words = select("#words");
const message = select("#message");
const initialWords = ["spam", "phishing", "诈骗"];
const dictionary = new Set(initialWords);
let mode = "highlight";
let chinese = false;
let messageTimer;

function notify(text) {
  clearTimeout(messageTimer);
  message.textContent = text;
  messageTimer = setTimeout(() => { message.textContent = ""; }, 2200);
}

// A literal, leftmost-longest preview. Keep the user's punctuation and spacing intact.
function renderOutput() {
  const text = source.value;
  const terms = [...dictionary].sort((a, b) => b.length - a.length);
  const output = document.createDocumentFragment();
  let count = 0;
  let start = 0;
  for (let i = 0; i < text.length;) {
    const hit = terms.find(term => text.startsWith(term, i));
    if (!hit) {
      i++;
      continue;
    }
    output.append(text.slice(start, i));
    if (mode === "highlight") {
      const mark = document.createElement("mark");
      mark.textContent = hit;
      output.append(mark);
    } else if (mode === "replace") {
      output.append("*".repeat([...hit].length));
    }
    count++;
    i += hit.length;
    start = i;
  }
  output.append(text.slice(start));
  result.replaceChildren(output);
  matches.textContent = chinese ? `匹配 ${count} 处` : `${count} ${count === 1 ? "match" : "matches"}`;
  matches.classList.toggle("none", !count);
  select('[data-copy="result"]').disabled = !result.textContent;
}

function renderDictionary() {
  words.replaceChildren();
  for (const term of dictionary) {
    const button = document.createElement("button");
    button.textContent = term;
    button.setAttribute("aria-label", chinese ? `删除词条 ${term}` : `Remove word ${term}`);
    button.addEventListener("click", () => {
      dictionary.delete(term);
      button.remove();
      renderOutput();
      word.focus();
    });
    words.append(button);
  }
}

select("#add-word").addEventListener("submit", event => {
  event.preventDefault();
  const term = word.value.trim();
  if (term && !dictionary.has(term)) {
    dictionary.add(term);
    renderDictionary();
    renderOutput();
    word.value = "";
  } else {
    notify(chinese ? "请输入一个新词条" : "Enter a new word");
    word.select();
  }
  word.focus();
});
source.addEventListener("input", renderOutput);

function setMode(value) {
  mode = value;
  for (const button of document.querySelectorAll("[data-mode]")) {
    button.setAttribute("aria-pressed", button.dataset.mode === mode);
  }
  renderOutput();
}

for (const button of document.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}

select("#reset").addEventListener("click", () => {
  source.value = source.defaultValue;
  word.value = "";
  dictionary.clear();
  initialWords.forEach(term => dictionary.add(term));
  renderDictionary();
  setMode("highlight");
});

for (const button of document.querySelectorAll("[data-example]")) {
  button.addEventListener("click", () => {
    for (const tab of document.querySelectorAll("[data-example]")) {
      tab.setAttribute("aria-pressed", tab === button);
      document.getElementById(tab.dataset.example).hidden = tab !== button;
      document.getElementById("guide-" + tab.dataset.example).hidden = tab !== button;
    }
  });
}

for (const button of document.querySelectorAll("[data-copy]")) {
  let timer;
  button.addEventListener("click", async () => {
    const id = button.dataset.copy;
    const content = id === "snippet" ? select(".snippet pre:not([hidden])") : document.getElementById(id);
    try {
      await navigator.clipboard.writeText(content.textContent);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(content);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      if (!document.execCommand("copy")) {
        notify(chinese ? "已选中文本，请手动复制" : "Text selected. Copy it manually.");
        return;
      }
      selection.removeAllRanges();
    }
    const icon = button.querySelector("use");
    icon.setAttribute("href", "#check");
    button.classList.add("copied");
    notify(chinese ? "已复制" : "Copied to clipboard");
    clearTimeout(timer);
    timer = setTimeout(() => {
      icon.setAttribute("href", "#copy");
      button.classList.remove("copied");
    }, 1800);
  });
}

// English content also serves as the initial, script-independent document.
const translations = [...document.querySelectorAll("[data-zh]")].map(element => ({
  element, english: [...element.childNodes]
}));
const attributes = [];
for (const [name, attr] of [["aria-label", "data-zh-label"], ["placeholder", "data-zh-placeholder"]]) {
  for (const element of document.querySelectorAll(`[${attr}]`)) {
    attributes.push({element, name, en: element.getAttribute(name), zh: element.getAttribute(attr)});
  }
}
const description = select('meta[name="description"]');
const englishTitle = document.title;
const englishDescription = description.content;

function setLanguage(lang) {
  chinese = lang === "zh-CN";
  document.documentElement.lang = lang;
  document.title = chinese ? "sensitive-rs — Rust 中英文敏感词过滤库" : englishTitle;
  description.content = chinese
    ? "使用 sensitive-rs 在 Rust 中查找、校验、过滤和替换中英文敏感词。在线体验并查看 Rust、命令行与 WebAssembly 示例。"
    : englishDescription;
  for (const {element, english} of translations) {
    if (chinese) element.textContent = element.dataset.zh;
    else element.replaceChildren(...english);
  }
  for (const {element, name, en, zh} of attributes) {
    element.setAttribute(name, chinese ? zh : en);
  }
  for (const button of language.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.lang === lang);
  }
  renderDictionary();
  renderOutput();
}

for (const button of language.querySelectorAll("button")) {
  button.addEventListener("click", () => {
    setLanguage(button.lang);
    language.open = false;
    language.querySelector("summary").focus();
    try { localStorage.setItem("sensitive-rs-lang", button.lang); } catch { /* Storage may be disabled. */ }
  });
}

function setMenu(open) {
  navigation.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
  if (open) navigation.querySelector("a").focus({preventScroll: true});
}

menu.addEventListener("click", () => setMenu(!navigation.classList.contains("open")));
document.addEventListener("focusin", event => {
  if (!language.contains(event.target)) language.open = false;
  if (!navigation.contains(event.target) && !menu.contains(event.target)) setMenu(false);
});
document.addEventListener("click", event => {
  if (!language.contains(event.target)) language.open = false;
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (language.open) {
    language.open = false;
    language.querySelector("summary").focus();
  }
  if (navigation.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});

const links = [...navigation.querySelectorAll('a[href^="#"]')];
const header = select(".header");
function updateLocation() {
  const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atBottom ? links.at(-1)
    : links.findLast(link => select(link.hash).getBoundingClientRect().top <= header.offsetHeight + 60);
  if (current?.hasAttribute("aria-current")) return;
  for (const link of links) {
    if (link === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

let preferred = "en";
try {
  if (localStorage.getItem("sensitive-rs-lang") === "zh-CN") preferred = "zh-CN";
} catch { /* Use the English default. */ }
setLanguage(preferred);
updateLocation();
window.addEventListener("scroll", updateLocation, { passive: true });
window.addEventListener("resize", updateLocation);
