import { createChristmasScene } from "./scene.js";
import { createMusicBox } from "./music.js";

const sceneContainer = document.getElementById("sceneContainer");
const nameInput = document.getElementById("nameInput");
const toggleLightsBtn = document.getElementById("toggleLightsBtn");
const powerLabel = document.getElementById("powerLabel");
const colorButtons = Array.from(document.querySelectorAll("[data-color]"));
const effectButtons = Array.from(document.querySelectorAll("[data-effect]"));

const chosenBadge = document.getElementById("chosenBadge");
const giftTooltip = document.getElementById("giftTooltip");
const musicBtn = document.getElementById("musicBtn");
const showcaseBtn = document.getElementById("showcaseBtn");
const shareBtn = document.getElementById("shareBtn");
const toastEl = document.getElementById("toast");

const musicBox = createMusicBox();
let autoShowcase = false;
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

// Largest right gift box: original greeting card (unchanged)
const cardOverlay = document.getElementById("cardOverlay");
const cardGreeting = document.getElementById("cardGreeting");
const closeCardBtn = document.getElementById("closeCardBtn");

// 3 choice gift boxes: Son YSL, Túi xách, Vòng tay
const giftChoiceOverlay = document.getElementById("giftChoiceOverlay");
const giftChoiceCard = document.getElementById("giftChoiceCard");
const choiceArt = document.getElementById("choiceArt");
const choiceTitle = document.getElementById("choiceTitle");
const choiceGreeting = document.getElementById("choiceGreeting");
const choiceDesc = document.getElementById("choiceDesc");
const selectGiftBtn = document.getElementById("selectGiftBtn");
const closeChoiceBtn = document.getElementById("closeChoiceBtn");

const GIFT_CHOICES = {
  ysl: {
    id: "ysl",
    title: "Son YSL",
    themeClass: "theme-ysl",
    desc: "Một thỏi son YSL sang trọng với sắc đỏ quyến rũ — để nụ cười mùa Giáng sinh 2026 luôn rạng rỡ và tự tin theo cách riêng.",
    svg: `<svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="yslGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#c99c45"/>
          <stop offset="32%" stop-color="#f7df99"/>
          <stop offset="68%" stop-color="#d7ae57"/>
          <stop offset="100%" stop-color="#9e7428"/>
        </linearGradient>
        <linearGradient id="yslRed" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#8b1121"/>
          <stop offset="45%" stop-color="#cf2338"/>
          <stop offset="100%" stop-color="#690a17"/>
        </linearGradient>
      </defs>
      <ellipse cx="70" cy="124" rx="28" ry="6" fill="rgba(0,0,0,0.4)"/>
      <path d="M58 28 Q70 12 82 26 L82 62 L58 62 Z" fill="url(#yslRed)"/>
      <path d="M58 28 Q70 18 82 26 Q72 34 58 28 Z" fill="#e64558" opacity="0.85"/>
      <rect x="54" y="60" width="32" height="16" rx="2" fill="url(#yslGold)"/>
      <rect x="52" y="76" width="36" height="48" rx="3" fill="url(#yslGold)"/>
      <rect x="52" y="88" width="36" height="22" fill="#1b161e"/>
      <text x="70" y="103" text-anchor="middle" fill="#f5d988" font-family="Times New Roman, serif" font-weight="700" font-size="13" letter-spacing="1.6">YSL</text>
      <rect x="56" y="78" width="5" height="44" rx="2" fill="#fff4d1" opacity="0.35"/>
      <path d="M98 30 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 z" fill="#fce49f"/>
      <path d="M38 50 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 z" fill="#fce49f" opacity="0.8"/>
    </svg>`,
  },
  bag: {
    id: "bag",
    title: "Túi xách",
    themeClass: "theme-bag",
    desc: "Một chiếc túi xách thanh lịch với điểm nhấn khóa vàng tinh tế — sẵn sàng đồng hành trong mọi buổi hẹn cuối năm và hành trình mới.",
    svg: `<svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bagGreen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1e6b54"/>
          <stop offset="55%" stop-color="#144d3c"/>
          <stop offset="100%" stop-color="#0d352a"/>
        </linearGradient>
        <linearGradient id="bagGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f5dc95"/>
          <stop offset="100%" stop-color="#b88732"/>
        </linearGradient>
      </defs>
      <ellipse cx="70" cy="118" rx="44" ry="7" fill="rgba(12,45,35,0.22)"/>
      <path d="M48 52 C48 24, 92 24, 92 52" fill="none" stroke="#134637" stroke-width="7" stroke-linecap="round"/>
      <path d="M48 52 C48 26, 92 26, 92 52" fill="none" stroke="#2c7f66" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
      <rect x="28" y="50" width="84" height="65" rx="10" fill="url(#bagGreen)"/>
      <path d="M28 60 Q28 50 38 50 L102 50 Q112 50 112 60 L106 82 Q70 96 34 82 Z" fill="#217259" stroke="#124234" stroke-width="1.5"/>
      <rect x="61" y="76" width="18" height="14" rx="3" fill="url(#bagGold)"/>
      <circle cx="70" cy="83" r="2.6" fill="#5e4010"/>
      <circle cx="44" cy="54" r="3" fill="url(#bagGold)"/>
      <circle cx="96" cy="54" r="3" fill="url(#bagGold)"/>
      <path d="M35 62 L35 106" stroke="#2e876c" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.6"/>
      <path d="M105 62 L105 106" stroke="#2e876c" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.6"/>
      <path d="M108 32 l1.8 4.5 l4.5 1.8 l-4.5 1.8 l-1.8 4.5 l-1.8 -4.5 l-4.5 -1.8 l4.5 -1.8 z" fill="#d4a346"/>
    </svg>`,
  },
  bracelet: {
    id: "bracelet",
    title: "Vòng tay",
    themeClass: "theme-bracelet",
    desc: "Một chiếc vòng tay vàng hồng điểm ngọc trai nhỏ nhắn — như lời chúc bình an, dịu dàng và may mắn luôn bên bạn mỗi ngày.",
    svg: `<svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="roseGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f5c6b8"/>
          <stop offset="50%" stop-color="#d48978"/>
          <stop offset="100%" stop-color="#a85e50"/>
        </linearGradient>
        <radialGradient id="pearlGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="65%" stop-color="#f3e9e4"/>
          <stop offset="100%" stop-color="#ccb4aa"/>
        </radialGradient>
      </defs>
      <ellipse cx="70" cy="116" rx="40" ry="6" fill="rgba(120,60,55,0.16)"/>
      <ellipse cx="70" cy="72" rx="42" ry="34" fill="none" stroke="url(#roseGold)" stroke-width="7"/>
      <ellipse cx="70" cy="72" rx="42" ry="34" fill="none" stroke="#ffe8df" stroke-width="1.5" opacity="0.7" stroke-dasharray="14 20"/>
      <circle cx="38" cy="50" r="6" fill="url(#pearlGrad)" stroke="#d8a293" stroke-width="1"/>
      <circle cx="102" cy="50" r="6" fill="url(#pearlGrad)" stroke="#d8a293" stroke-width="1"/>
      <circle cx="48" cy="100" r="6.5" fill="url(#pearlGrad)" stroke="#d8a293" stroke-width="1"/>
      <circle cx="92" cy="100" r="6.5" fill="url(#pearlGrad)" stroke="#d8a293" stroke-width="1"/>
      <circle cx="70" cy="106" r="8.5" fill="url(#pearlGrad)" stroke="#cf8273" stroke-width="1.5"/>
      <path d="M70 112 L70 120" stroke="#c98070" stroke-width="2"/>
      <path d="M70 119 L74 125 L70 131 L66 125 Z" fill="#f7d5ca" stroke="#b96d5e" stroke-width="1.2"/>
      <path d="M70 28 l2.2 6 l6 2.2 l-6 2.2 l-2.2 6 l-2.2 -6 l-6 -2.2 l6 -2.2 z" fill="#d99282"/>
      <path d="M104 28 l1.4 3.5 l3.5 1.4 l-3.5 1.4 l-1.4 3.5 l-1.4 -3.5 l-3.5 -1.4 l3.5 -1.4 z" fill="#e6a695"/>
    </svg>`,
  },
};

let lightsOn = true;
let activeChoiceId = null;
let selectedGiftId = null;

function formatGreeting() {
  const trimmedName = nameInput.value.trim();
  return trimmedName ? `Gửi ${trimmedName},` : "Gửi bạn,";
}

function hideTooltip() {
  giftTooltip.hidden = true;
  giftTooltip.setAttribute("aria-hidden", "true");
}

function openGreetingCard() {
  hideTooltip();
  closeGiftChoice();
  cardGreeting.textContent = formatGreeting();
  cardOverlay.hidden = false;
  cardOverlay.setAttribute("aria-hidden", "false");
  closeCardBtn.focus({ preventScroll: true });
}

function closeGreetingCard() {
  cardOverlay.hidden = true;
  cardOverlay.setAttribute("aria-hidden", "true");
}

function syncSelectButton() {
  const isChosen = activeChoiceId && selectedGiftId === activeChoiceId;
  selectGiftBtn.classList.toggle("is-selected", Boolean(isChosen));
  selectGiftBtn.textContent = isChosen ? "Đã chọn món quà này ✓" : "Chọn món quà này";
}

function openGiftChoice(giftId) {
  const item = GIFT_CHOICES[giftId];
  if (!item) return;
  hideTooltip();
  closeGreetingCard();
  activeChoiceId = giftId;
  giftChoiceCard.className = `greeting-card gift-choice-card ${item.themeClass}`;
  choiceArt.innerHTML = item.svg;
  choiceTitle.textContent = item.title;
  choiceGreeting.textContent = formatGreeting();
  choiceDesc.textContent = item.desc;
  syncSelectButton();
  giftChoiceOverlay.hidden = false;
  giftChoiceOverlay.setAttribute("aria-hidden", "false");
  selectGiftBtn.focus({ preventScroll: true });
}

function closeGiftChoice() {
  giftChoiceOverlay.hidden = true;
  giftChoiceOverlay.setAttribute("aria-hidden", "true");
  activeChoiceId = null;
}

const treeScene = createChristmasScene(sceneContainer, {
  onGiftSelect(giftId) {
    if (giftId === "greeting") {
      openGreetingCard();
    } else {
      openGiftChoice(giftId);
    }
  },
  onGiftHover(giftId, giftLabel, clientX, clientY) {
    if (!giftId || !cardOverlay.hidden || !giftChoiceOverlay.hidden) {
      hideTooltip();
      return;
    }
    giftTooltip.textContent = giftLabel;
    giftTooltip.style.left = `${clientX}px`;
    giftTooltip.style.top = `${clientY}px`;
    giftTooltip.hidden = false;
    giftTooltip.setAttribute("aria-hidden", "false");
  },
});

// Expose minimal read/inspection handle for verification
window.__christmasScene = treeScene;

const NAME_STORAGE_KEY = "christmas2026_board_name";
const GIFT_STORAGE_KEY = "christmas2026_selected_gift";
const SETTINGS_STORAGE_KEY = "christmas2026_settings";

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    if (value != null && value !== "") {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors (e.g., strict private browsing)
  }
}

function getNameFromUrl() {
  try {
    const sp = new URLSearchParams(window.location.search);
    const q = sp.get("to");
    if (q && q.trim()) return q.trim().slice(0, 40);
    if (window.location.hash.includes("to=")) {
      const hp = new URLSearchParams(window.location.hash.slice(1));
      const h = hp.get("to");
      if (h && h.trim()) return h.trim().slice(0, 40);
    }
  } catch {
    // Ignore URL parsing errors
  }
  return "";
}

function saveSettings(colorMode, effectMode) {
  safeSet(SETTINGS_STORAGE_KEY, JSON.stringify({ colorMode, effectMode }));
}

function applyChosenGift(giftId) {
  const item = GIFT_CHOICES[giftId];
  if (!item) return;
  selectedGiftId = giftId;
  treeScene.setSelectedGift(giftId);
  chosenBadge.textContent = `Đã chọn: ${item.title} ✓`;
  chosenBadge.hidden = false;
  safeSet(GIFT_STORAGE_KEY, giftId);
}

// 1. Restore name (URL ?to=... takes priority over saved localStorage name)
const urlName = getNameFromUrl();
const initialName = urlName || safeGet(NAME_STORAGE_KEY) || "";
if (initialName) {
  nameInput.value = initialName;
  treeScene.setName(initialName);
  if (urlName) safeSet(NAME_STORAGE_KEY, urlName);
}

// 2. Restore saved LED color & effect settings
let currentColorMode = "warm";
let currentEffectMode = "steady";
try {
  const saved = JSON.parse(safeGet(SETTINGS_STORAGE_KEY) || "null");
  if (saved?.colorMode) {
    currentColorMode = saved.colorMode;
    treeScene.setColorMode(currentColorMode);
    for (const b of colorButtons) b.classList.toggle("is-active", b.dataset.color === currentColorMode);
  }
  if (saved?.effectMode) {
    currentEffectMode = saved.effectMode;
    treeScene.setEffectMode(currentEffectMode);
    for (const b of effectButtons) b.classList.toggle("is-active", b.dataset.effect === currentEffectMode);
  }
} catch {
  // Ignore malformed settings
}

// 3. Restore previously chosen gift box + pulsing 3D golden ring
const savedGift = safeGet(GIFT_STORAGE_KEY);
if (savedGift && GIFT_CHOICES[savedGift]) {
  applyChosenGift(savedGift);
}

// Live update wooden sign & auto-save latest text as user types or clears input
nameInput.addEventListener("input", (e) => {
  const val = e.target.value;
  treeScene.setName(val);
  safeSet(NAME_STORAGE_KEY, val);
});

// Top-right quick actions: Music box, Gentle showcase sway, Share personalized link
musicBtn.addEventListener("click", () => {
  const isPlaying = musicBox.toggle();
  musicBtn.classList.toggle("is-active", isPlaying);
  musicBtn.setAttribute("aria-pressed", String(isPlaying));
  showToast(isPlaying ? "♪ Đang phát nhạc hộp Giáng sinh" : "Đã tắt nhạc");
});

showcaseBtn.addEventListener("click", () => {
  autoShowcase = !autoShowcase;
  treeScene.setAutoShowcase(autoShowcase);
  showcaseBtn.classList.toggle("is-active", autoShowcase);
  showcaseBtn.setAttribute("aria-pressed", String(autoShowcase));
  showToast(autoShowcase ? "Đang xoay nhẹ ngắm cây thông" : "Đã dừng xoay tự động");
});

shareBtn.addEventListener("click", async () => {
  const url = new URL(window.location.href);
  const trimmed = nameInput.value.trim();
  if (trimmed) {
    url.searchParams.set("to", trimmed);
  } else {
    url.searchParams.delete("to");
  }
  const shareUrl = url.toString();
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("Đã chép link gửi tặng!");
  } catch {
    showToast(trimmed ? `Link kèm tên: ?to=${encodeURIComponent(trimmed)}` : "Không chép tự động được");
  }
});

// Toggle all LEDs + star + room lighting
toggleLightsBtn.addEventListener("click", () => {
  lightsOn = !lightsOn;
  treeScene.setLightsOn(lightsOn);
  toggleLightsBtn.classList.toggle("is-on", lightsOn);
  toggleLightsBtn.setAttribute("aria-pressed", String(lightsOn));
  powerLabel.textContent = lightsOn ? "Đèn: Bật" : "Đèn: Tắt";
});

// Color mode selection
for (const btn of colorButtons) {
  btn.addEventListener("click", () => {
    currentColorMode = btn.dataset.color;
    treeScene.setColorMode(currentColorMode);
    saveSettings(currentColorMode, currentEffectMode);
    for (const b of colorButtons) {
      b.classList.toggle("is-active", b === btn);
    }
  });
}

// Effect mode selection
for (const btn of effectButtons) {
  btn.addEventListener("click", () => {
    currentEffectMode = btn.dataset.effect;
    treeScene.setEffectMode(currentEffectMode);
    saveSettings(currentColorMode, currentEffectMode);
    for (const b of effectButtons) {
      b.classList.toggle("is-active", b === btn);
    }
  });
}

// Select gift choice inside modal (+ persist + 3D golden ring + gentle pulse)
selectGiftBtn.addEventListener("click", () => {
  if (!activeChoiceId) return;
  applyChosenGift(activeChoiceId);
  syncSelectButton();
  selectGiftBtn.classList.remove("just-picked");
  void selectGiftBtn.offsetWidth;
  selectGiftBtn.classList.add("just-picked");
  const item = GIFT_CHOICES[activeChoiceId];
  if (item) showToast(`Đã chọn quà: ${item.title} ✓`);
});

// Close Christmas card & gift choice modals via "Đóng", backdrop click, or Escape
closeCardBtn.addEventListener("click", closeGreetingCard);
cardOverlay.addEventListener("click", (e) => {
  if (e.target === cardOverlay) closeGreetingCard();
});

closeChoiceBtn.addEventListener("click", closeGiftChoice);
giftChoiceOverlay.addEventListener("click", (e) => {
  if (e.target === giftChoiceOverlay) closeGiftChoice();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!cardOverlay.hidden) closeGreetingCard();
    if (!giftChoiceOverlay.hidden) closeGiftChoice();
  }
});
