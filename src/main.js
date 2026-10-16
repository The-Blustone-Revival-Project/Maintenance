import "./styles.css";
import frame1 from "./assets/frame-1.png";
import frame2 from "./assets/frame-2.png";
import frame3 from "./assets/frame-3.png";
import frame4 from "./assets/frame-4.png";
import { languages } from "./languages.js";

const frameSources = [frame1, frame2, frame3, frame4];
const backgroundFrames = document.querySelectorAll(".background__fill, .background__frame");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const pageLanguages = Object.freeze({
  en: "en",
  ja: "ja",
  ko: "ko",
  "zh-cn": "zh-CN",
  "zh-tw": "zh-TW",
});

const resolvePageLanguage = () => {
  const pathLanguage = window.location.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  return pageLanguages[pathLanguage] || "en";
};

const language = resolvePageLanguage();
const text = languages[language];
document.documentElement.lang = language;
document.title = text.documentTitle;

const defaultConfig = {
  timerType: "countdown",
  targetDate: "2026-12-31T23:59:59Z",
  frameDurationMs: 140,
  community: { url: "" },
  promos: { visible: true, items: [{ url: "#" }, { url: "#" }] },
};

let config = defaultConfig;
let animationId;
let timerId;
let currentFrame = 0;
let lastFrameTime = 0;

const setMultilineText = (element, value) => {
  element.replaceChildren();
  String(value).split("\n").forEach((line, index) => {
    if (index > 0) element.append(document.createElement("br"));
    element.append(document.createTextNode(line));
  });
};

const resolvePublicUrl = (value) => {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
};

const loadConfig = async () => {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}config.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const fileConfig = await response.json();
    return {
      ...defaultConfig,
      ...fileConfig,
      community: { ...defaultConfig.community, ...fileConfig.community },
      promos: { ...defaultConfig.promos, ...fileConfig.promos },
    };
  } catch (error) {
    console.warn("Could not load the configuration resource; using built-in defaults.", error);
    return defaultConfig;
  }
};

const applyConfig = () => {
  setMultilineText(document.querySelector("#headline"), text.headline);
  setMultilineText(document.querySelector("#message"), text.message);
  const isCountup = String(config.timerType).toLowerCase() === "countup";
  document.querySelector("#countdown-title").textContent = isCountup ? text.countupTitle : text.countdownTitle;
  const communityLink = document.querySelector("#community-link");
  communityLink.textContent = text.communityLabel;
  const communityUrl = resolvePublicUrl(config.community.url);
  communityLink.hidden = communityUrl === "";
  if (communityUrl !== "") communityLink.href = communityUrl;
  const promos = document.querySelector("#promos");
  promos.hidden = config.promos.visible === false;
  document.querySelector("#promos-title").textContent = text.promosTitle;
  const promoElements = [
    [document.querySelector("#promo-one"), document.querySelector("#promo-one-title")],
    [document.querySelector("#promo-two"), document.querySelector("#promo-two-title")],
  ];
  const promoItems = Array.isArray(config.promos.items) ? config.promos.items : [];
  promoElements.forEach(([link, title], index) => {
    const item = promoItems[index];
    link.hidden = !item;
    if (item) {
      link.href = item.url || "#";
      title.textContent = text.promoLabels[index] || "";
    }
  });
};

const pad = (value) => String(value).padStart(2, "0");
const updateTimer = () => {
  const target = Date.parse(config.targetDate);
  const status = document.querySelector("#status");
  if (!Number.isFinite(target)) {
    clearInterval(timerId);
    status.textContent = text.invalidTimerMessage;
    return;
  }
  const timerType = String(config.timerType).toLowerCase() === "countup" ? "countup" : "countdown";
  const difference = timerType === "countup" ? Date.now() - target : target - Date.now();
  const totalSeconds = Math.floor(Math.max(0, difference) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  document.querySelector("#days").textContent = days;
  document.querySelector(".countdown__unit").textContent = days === 1 ? text.dayOne : text.dayOther;
  document.querySelector("#clock").textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  if (timerType === "countdown" && difference <= 0) {
    clearInterval(timerId);
    status.textContent = text.expiredMessage;
  } else {
    status.textContent = "";
  }
};

const preloadFrames = () => Promise.all(frameSources.map((source) => new Promise((resolve) => {
  const image = new Image();
  image.onload = resolve;
  image.onerror = resolve;
  image.src = source;
})));

const showFrame = (index) => {
  backgroundFrames.forEach((frame) => { frame.src = frameSources[index]; });
};

const drawFrame = (time) => {
  const duration = Math.max(50, Number(config.frameDurationMs) || 140);
  if (time - lastFrameTime >= duration) {
    currentFrame = (currentFrame + 1) % frameSources.length;
    showFrame(currentFrame);
    lastFrameTime = time;
  }
  animationId = requestAnimationFrame(drawFrame);
};

const updateMotion = async () => {
  cancelAnimationFrame(animationId);
  if (reduceMotion.matches) {
    currentFrame = 0;
    showFrame(currentFrame);
    return;
  }
  await preloadFrames();
  lastFrameTime = performance.now();
  animationId = requestAnimationFrame(drawFrame);
};

const start = async () => {
  showFrame(0);
  config = await loadConfig();
  applyConfig();
  timerId = setInterval(updateTimer, 1000);
  updateTimer();
  updateMotion();
};

reduceMotion.addEventListener("change", updateMotion);
start();