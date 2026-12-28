import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import subsetFont from "subset-font";
import * as simpleIcons from "simple-icons";

const root = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(root, "..");
const cardsDir = resolve(root, "cards");
const config = JSON.parse(await readFile(resolve(root, "config.json"), "utf8"));
const dataPath = resolve(root, "data/github.json");
const fontPath = resolve(projectRoot, "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2");
const fontBuffer = await readFile(fontPath);

const themes = {
  light: {
    bg: "#FBF3EC", border: "#EAD3CC", text: "#1E0B0C", secondary: "#7A5E5A",
    empty: "#F1E2DD", levels: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"],
    face: ["#6F080D", "#9A0B10", "#C20D14", "#E1141A", "#ED665F", "#F7B1A8", "#F1E2DD"],
    accent: "#E1141A", faint: "#F6E8E2", white: "#FFFFFF"
  },
  dark: {
    bg: "#140A0B", border: "#2E1A1C", text: "#FBF3EC", secondary: "#A98F8B",
    empty: "#24100F", levels: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"],
    face: ["#24100F", "#4A1012", "#701015", "#9A1218", "#C81920", "#E1141A", "#FF5A5E"],
    accent: "#FF5A5E", faint: "#211112", white: "#FFFFFF"
  }
};

const iconNames = {
  "JavaScript": "siJavascript", "Python": "siPython", "C++": "siCplusplus", "React": "siReact",
  "Next.js": "siNextdotjs", "Node.js": "siNodedotjs", "Express": "siExpress",
  "MongoDB": "siMongodb", "MySQL": "siMysql", "Tailwind CSS": "siTailwindcss",
  "Flutter": "siFlutter", "Dart": "siDart", "LangChain": "siLangchain",
  "LangGraph": "siLanggraph", "GitHub": "siGithub"
};
const languageColors = {
  "JavaScript": "#F1E05A", "TypeScript": "#3178C6", "Python": "#3572A5", "C++": "#F34B7D",
  "C": "#555555", "HTML": "#E34C26", "CSS": "#563D7C", "Dart": "#00B4AB",
  "Jupyter Notebook": "#DA5B0B", "Java": "#B07219", "Shell": "#89E051", "PHP": "#4F5D95"
};

const sampleData = {
  sample: true, followers: 0, commits: 0, pullRequests: 0, issues: 0, stars: 0,
  repositories: 0, contributions: 0, currentStreak: 0, longestStreak: 0,
  currentStreakStart: "", longestStreakStart: "", longestStreakEnd: "", contributionDays: [], languageSizes: {}
};
let data = sampleData;
try {
  data = JSON.parse(await readFile(dataPath, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const escapeXml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
})[char]);
const text = (value, x, y, size, fill, weight = 400, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${escapeXml(value)}</text>`;
const rect = (x, y, width, height, fill, radius = 0, extra = "") =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" ${extra}/>`;
const hash = (value) => {
  let result = 2166136261;
  for (const char of value) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return result >>> 0;
};
const dateLabel = (value) => value ? new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—";
const xmlStart = (width, height) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`;

async function fontCss(strings) {
  const characters = Array.from(new Set(Array.isArray(strings) ? strings.join("") : strings));
  const subset = await subsetFont(fontBuffer, characters.join(""), { targetFormat: "woff2" });
  return `@font-face{font-family:JetBrainsMono;src:url(data:font/woff2;base64,${subset.toString("base64")}) format('woff2');font-weight:400;font-style:normal}`;
}

function frame(theme, width, height, title, contents, css = "") {
  const { bg, border, text: ink } = themes[theme];
  return `${xmlStart(width, height)}
<title>${escapeXml(title)}</title>
<style>${css}</style>
${rect(1, 1, width - 2, height - 2, bg, 20, `stroke="${border}" stroke-width="2"`)}
<g font-family="JetBrainsMono,monospace" fill="${ink}">${contents}</g>
</svg>`;
}

function cardCss(theme, extra = "") {
  const { accent, secondary, faint, text: ink } = themes[theme];
  return `${extra}
.eyebrow{font-size:12px;letter-spacing:2px;fill:${secondary}}
.muted{fill:${secondary}}
.small{font-size:12px}
.label{font-size:14px;fill:${secondary}}
.icon{fill:${accent}}
.cell{transform-box:fill-box;transform-origin:center;animation:cycle 13s infinite}
@keyframes cycle{0%,2%{opacity:1;transform:scale(1)}9%,17%{opacity:0;transform:scale(.3)}39%{opacity:1;transform:scale(1)}76%{opacity:1;transform:scale(1)}87%{opacity:0;transform:scale(.3)}100%{opacity:1;transform:scale(1)}}
.block{transform-box:fill-box;transform-origin:center;animation:drop 13s infinite}
@keyframes drop{0%,18%{transform:translateY(-28px);opacity:0}34%,78%{transform:translateY(0);opacity:1}90%{transform:translateY(-28px);opacity:0}100%{transform:translateY(0);opacity:1}}
.tile{transform-box:fill-box;transform-origin:center;animation:flip 13s infinite}
@keyframes flip{0%,12%{transform:rotateX(0deg)}20%,37%{transform:rotateX(180deg)}45%,100%{transform:rotateX(0deg)}}
.spark{animation:glow 13s infinite}
@keyframes glow{0%,37%{opacity:0}42%,68%{opacity:.52}76%,100%{opacity:0}}
.branch{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 13s infinite}
@keyframes draw{0%,5%{stroke-dashoffset:1}32%,76%{stroke-dashoffset:0}90%,100%{stroke-dashoffset:1}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
}

function addSampleLabel(theme, x = 28, y = 282) {
  return data.sample ? text("Sample data", x, y, 11, themes[theme].secondary, 400, `class="small"`) : "";
}

const pixelGlyphs = {
  A: ["01110","10001","10001","11111","10001","10001","10001"], B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01111","10000","10000","10000","10000","10000","01111"], D: ["11110","10001","10001","10001","10001","10001","11110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"], F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01111","10000","10000","10111","10001","10001","01111"], H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["11111","00100","00100","00100","00100","00100","11111"], J: ["00111","00010","00010","00010","10010","10010","01100"],
  K: ["10001","10010","10100","11000","10100","10010","10001"], L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"], N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"], P: ["11110","10001","10001","11110","10000","10000","10000"],
  Q: ["01110","10001","10001","10001","10101","10010","01101"], R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"], T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"], V: ["10001","10001","10001","10001","10001","01010","00100"],
  W: ["10001","10001","10001","10101","10101","10101","01010"], X: ["10001","10001","01010","00100","01010","10001","10001"],
  Y: ["10001","10001","01010","00100","00100","00100","00100"], Z: ["11111","00001","00010","00100","01000","10000","11111"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"]
};

async function portraitPixels(theme) {
  const response = await fetch(config.photo);
  if (!response.ok) throw new Error(`Could not load portrait (${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const { data: pixels } = await sharp(bytes).resize(40, 40, { fit: "cover", position: sharp.strategy.attention }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const colors = themes[theme].face;
  const cells = [];
  for (let row = 0; row < 40; row++) {
    for (let col = 0; col < 40; col++) {
      const offset = (row * 40 + col) * 3;
      const r = pixels[offset], g = pixels[offset + 1], b = pixels[offset + 2];
      const luminance = (r * .2126 + g * .7152 + b * .0722) / 255;
      const saturation = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      const isBackground = luminance > .91 && saturation < .18 && (row < 9 || col < 3 || col > 36);
      if (isBackground) continue;
      const shade = Math.min(colors.length - 1, Math.max(0, Math.floor(luminance * colors.length)));
      const x = 38 + col * 9.8, y = 12 + row * 9.8;
      cells.push(rect(x, y, 8, 8, colors[shade], 2, `class="cell" style="animation-delay:${(row * 40 + col) * .001}s"`));
    }
  }
  return cells.join("");
}

async function renderHeader(theme) {
  const t = themes[theme];
  const name = config.name.toUpperCase();
  const cell = 18, startX = 570, startY = 142, columnCount = Math.min(42, name.length * 6 - 1);
  const grid = [];
  for (let col = 0; col < columnCount; col++) {
    for (let row = 0; row < 7; row++) {
      const charIndex = Math.floor(col / 6), localCol = col % 6;
      const glyph = pixelGlyphs[name[charIndex]] ?? pixelGlyphs[" "];
      const lit = localCol < 5 && glyph[row]?.[localCol] === "1";
      const isSeed = hash(`${name}:${row}:${col}`) % 4 === 0;
      const fill = lit ? t.accent : isSeed ? t.levels[1] : t.empty;
      const delay = lit ? (charIndex * 1.15 + localCol * .07 + row * .008) : 0;
      grid.push(rect(startX + col * cell, startY + row * cell, 13, 13, fill, 3,
        `class="${lit ? "cell" : "cell"}" style="animation-delay:${delay}s;opacity:${lit ? 1 : (isSeed ? .64 : .34)}"`));
    }
  }
  const portrait = await portraitPixels(theme);
  const contents = `<text x="54" y="52" class="eyebrow">HELLO, WORLD // ${escapeXml(config.username)}</text>
${portrait}
${grid.join("")}
${text(config.role, 570, 314, 18, t.text)}
${text(config.location, 570, 350, 16, t.secondary)}
${text("FULL-STACK / GENAI / BUILDER", 570, 389, 11, t.secondary, 400, `class="eyebrow"`)}
${rect(572, 119, 660, 1, t.border)}
<circle cx="1210" cy="50" r="7" fill="${t.accent}"/>
${text("PROFILE / 01", 1066, 55, 11, t.secondary)}`;
  const css = cardCss(theme, `.sparkline{fill:${t.accent};filter:blur(16px);opacity:0;animation:glow 13s infinite}@keyframes sweep{0%,38%{transform:translateX(-700px);opacity:0}43%{opacity:.5}75%{transform:translateX(680px);opacity:0}100%{transform:translateX(680px);opacity:0}}.sweep{animation:sweep 13s infinite}`);
  return frame(theme, 1280, 420, `${config.fullName} — ${config.role}`, `${contents}<rect class="sparkline sweep" x="550" y="130" width="70" height="140" fill="${t.white}" opacity=".28"/>`, css);
}

async function renderAbout(theme) {
  const t = themes[theme];
  const rows = config.about.slice(0, 4);
  const lines = rows.map(({ message, date }, index) => {
    const y = 112 + index * 42;
    const commitHash = hash(`${message}:${date}`).toString(16).padStart(8, "0").slice(0, 7);
    return `<circle cx="68" cy="${y - 5}" r="5" fill="${index === 0 ? t.accent : t.levels[2]}" class="cell" style="animation-delay:${index * .12}s"/>
${text(commitHash, 92, y, 14, t.secondary)}
${text(index === 0 ? `${message} (HEAD -> main)` : message, 224, y, 16, t.text)}
${text(date, 1112, y, 13, t.secondary)}
<rect x="223" y="${y + 10}" width="2" height="24" fill="${t.border}"/>`;
  }).join("");
  const contents = `${text("$ git log --graph --oneline --decorate", 36, 52, 16, t.text)}
${text("RECENT ACTIVITY / newest first", 36, 76, 11, t.secondary, 400, `class="eyebrow"`)}
<path class="branch" pathLength="1" d="M68 100V253" fill="none" stroke="${t.accent}" stroke-width="2"/>
${lines}${addSampleLabel(theme, 36, 280)}`;
  return frame(theme, 1280, 300, "About — recent activity", contents, cardCss(theme));
}

function logoSvg(label, x, y, size, color) {
  const icon = simpleIcons[iconNames[label]];
  if (icon?.path) {
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${color}" d="${icon.path}"/></svg>`;
  }
  const glyph = label === "RAG" ? `<circle cx="12" cy="12" r="8"/><circle cx="8" cy="10" r="1"/><circle cx="15" cy="9" r="1"/><path d="M7 15c3-2 7-2 10 0"/>` : `<path d="M5 5h14v14H5zM8 9h8M8 12h8M8 15h5"/>`;
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph}</svg>`;
}

async function renderStack(theme) {
  const t = themes[theme];
  const tileWidth = 144, tileHeight = 126, gap = 13, startX = 36, startY = 85;
  const tiles = config.stack.slice(0, 16).map((label, index) => {
    const col = index % 8, row = Math.floor(index / 8), x = startX + col * (tileWidth + gap), y = startY + row * (tileHeight + gap);
    return `<g class="tile" style="animation-delay:${index * .12}s">${rect(x, y, tileWidth, tileHeight, t.faint, 14, `stroke="${t.border}" stroke-width="1"`)}
${logoSvg(label, x + 53, y + 22, 38, t.accent)}
${text(label, x + tileWidth / 2, y + 91, label.length > 12 ? 11 : 13, t.text, 400, `text-anchor="middle"`)}
</g>`;
  }).join("");
  const contents = `${text("Stack", 36, 47, 21, t.text, 700)}${text("TOOLS I REACH FOR", 123, 46, 11, t.secondary, 400, `class="eyebrow"`)}${tiles}`;
  return frame(theme, 1280, 370, "Stack — tools and technologies", contents, cardCss(theme));
}

async function renderStats(theme) {
  const t = themes[theme];
  const stats = [
    ["Commits", data.commits], ["PRs", data.pullRequests], ["Issues", data.issues],
    ["Stars", data.stars], ["Repos", data.repositories]
  ];
  const max = Math.max(...stats.map(([, value]) => value), 1);
  const towers = stats.map(([label, value], towerIndex) => {
    const x = 56 + towerIndex * 112;
    const height = 28 + Math.log1p(value) / Math.log1p(max) * 120;
    const blocks = Math.max(1, Math.round(height / 18));
    const stack = Array.from({ length: blocks }, (_, blockIndex) => {
      const y = 220 - (blockIndex + 1) * 18;
      const shade = t.levels[Math.min(t.levels.length - 1, Math.max(1, Math.floor((blockIndex / blocks) * t.levels.length)))];
      return rect(x, y, 48, 14, shade, 2, `class="block" style="animation-delay:${(towerIndex * .13 + blockIndex * .055).toFixed(2)}s"`);
    }).join("");
    return `${text(String(value), x + 24, 220 - blocks * 18 - 12, 14, t.text, 700, `text-anchor="middle"`)}
${stack}${text(label, x + 24, 245, 11, t.secondary, 400, `text-anchor="middle"`)}`;
  }).join("");
  const contents = `${text("GitHub stats", 28, 38, 17, t.text, 700)}
${text("COMMITS / PRS / ISSUES / STARS / REPOS", 28, 58, 9, t.secondary, 400, `class="eyebrow"`)}
<path d="M38 221H595" stroke="${t.border}" stroke-width="2"/>${towers}${addSampleLabel(theme, 28, 283)}`;
  return frame(theme, 630, 300, "GitHub stats — commits, pull requests, issues, stars, repositories", contents, cardCss(theme));
}

async function renderLanguages(theme) {
  const t = themes[theme];
  const pairs = Object.entries(data.languageSizes ?? {}).sort((a, b) => b[1] - a[1]);
  const total = pairs.reduce((sum, [, size]) => sum + size, 0);
  const normalized = pairs.map(([name, size]) => [name, total ? size / total * 100 : 0]);
  const colors = normalized.map(([name], index) => languageColors[name] ?? t.levels[Math.min(4, index + 1)]);
  const cellLanguages = [];
  let cursor = 0;
  for (let cell = 0; cell < 100; cell++) {
    const threshold = cell + .5;
    while (cursor < normalized.length - 1 && threshold >= normalized.slice(0, cursor + 1).reduce((sum, pair) => sum + pair[1], 0)) cursor++;
    cellLanguages.push(cursor);
  }
  const grid = cellLanguages.map((languageIndex, index) => {
    const x = 34 + (index % 10) * 18, y = 95 + Math.floor(index / 10) * 18;
    const hasData = total > 0 && normalized.length > 0;
    const color = hasData ? colors[languageIndex] : t.empty;
    return rect(x, y, 13, 13, color, 3, `class="cell" style="animation-delay:${(index * .012).toFixed(3)}s"`);
  }).join("");
  const legend = normalized.slice(0, 4).map(([name, pct], index) => {
    const x = 240 + (index % 2) * 186, y = 105 + Math.floor(index / 2) * 52;
    return `${rect(x, y - 11, 10, 10, colors[index], 3)}${text(name.length > 15 ? `${name.slice(0, 13)}…` : name, x + 18, y, 11, t.text)}${text(`${pct.toFixed(1)}%`, x + 151, y, 10, t.secondary, 400, `text-anchor="end"`)}`;
  }).join("");
  const contents = `${text("Languages", 28, 38, 17, t.text, 700)}
${text("BYTE SHARE / 100 SQUARES", 28, 58, 9, t.secondary, 400, `class="eyebrow"`)}
${grid}${legend}${addSampleLabel(theme, 28, 283)}`;
  return frame(theme, 630, 300, "Languages — repository language share", contents, cardCss(theme));
}

async function renderStreak(theme) {
  const t = themes[theme];
  const days = data.contributionDays ?? [];
  const start = days.length ? new Date(`${days[0].date}T00:00:00Z`) : new Date();
  const cells = [];
  for (let index = 0; index < days.length; index++) {
    const day = days[index];
    const date = new Date(`${day.date}T00:00:00Z`);
    const week = Math.floor((date - start) / 604800000);
    const x = 38 + week * 15, y = 110 + day.weekday * 15;
    const level = Math.min(4, day.contributionCount ? Math.ceil(Math.log2(day.contributionCount + 1)) : 0);
    const onLongest = data.longestStreak && day.date >= data.longestStreakStart && day.date <= data.longestStreakEnd && day.contributionCount > 0;
    const streakDay = onLongest ? Math.round((date - new Date(`${data.longestStreakStart}T00:00:00Z`)) / 86400000) : 0;
    const delay = onLongest ? streakDay * .16 : index * .003;
    cells.push(rect(x, y, 11, 11, t.levels[level], 2, `class="cell${onLongest ? " longest" : ""}" style="animation-delay:${delay.toFixed(3)}s${onLongest ? `;animation-duration:12.4s` : ""}"`));
  }
  const dates = days.length ? `${dateLabel(days[0].date)} — ${dateLabel(days.at(-1).date)}` : "No contribution data";
  const total = data.contributions ?? 0;
  const metric = (label, value, y, extra = "") => `${text(String(value), 952, y, 23, t.text, 700)}${text(label, 952, y + 20, 10, t.secondary, 400, `class="eyebrow"`)}${extra}`;
  const contents = `${text("Contribution streak", 34, 48, 19, t.text, 700)}
${text(dates, 34, 72, 11, t.secondary)}
${Array.from({ length: 12 }, (_, i) => text(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i], 38 + i * 65, 98, 9, t.secondary)).join("")}
${cells.join("")}
${metric("TOTAL CONTRIBUTIONS", total, 159)}${metric("CURRENT STREAK", `${data.currentStreak} days`, 218)}
${text(data.currentStreakStart ? `since ${dateLabel(data.currentStreakStart)}` : "No active streak", 952, 256, 10, t.secondary)}
${metric("LONGEST STREAK", `${data.longestStreak} days`, 285)}
${text(data.longestStreak ? `${dateLabel(data.longestStreakStart)} – ${dateLabel(data.longestStreakEnd)}` : "No streak recorded", 952, 329, 10, t.secondary)}
${addSampleLabel(theme, 34, 345)}`;
  return frame(theme, 1280, 360, "Contribution graph — total, current and longest streak", contents, cardCss(theme, `.longest{animation-name:longestPulse!important}@keyframes longestPulse{0%,48%{filter:none;opacity:1}50%,55%{filter:brightness(1.7);opacity:.5}58%,100%{filter:none;opacity:1}}`));
}

async function renderProjectsHeading(theme) {
  const t = themes[theme];
  return frame(theme, 1280, 116, "Selected projects", `${text("Selected projects", 36, 51, 22, t.text, 700)}
${text("A few things I’ve been building", 36, 78, 13, t.secondary)}
${text("04 / REPOSITORIES", 1060, 61, 11, t.secondary, 400, `class="eyebrow"`)}`, cardCss(theme));
}

async function renderProject(theme, project) {
  const t = themes[theme];
  const tags = project.tags.slice(0, 3).map((tag, index) => {
    const x = 28 + index * 130;
    const width = Math.max(58, tag.length * 8 + 22);
    return `${rect(x, 168, width, 27, t.faint, 13, `stroke="${t.border}"`)}${text(tag, x + width / 2, 186, 10, t.secondary, 400, `text-anchor="middle"`)}`;
  }).join("");
  const lang = project.language ?? "—";
  const contents = `${text(project.name, 28, 50, project.name.length > 24 ? 15 : 19, t.text, 700)}
${text(project.description, 28, 90, 12, t.secondary)}
<circle cx="34" cy="133" r="5" fill="${languageColors[lang] ?? t.accent}"/>
${text(lang, 48, 138, 11, t.text)}${tags}${text("OPEN REPOSITORY  ↗", 457, 186, 9, t.accent, 700)}`;
  return frame(theme, 630, 220, `${project.name} — ${project.description}`, contents, cardCss(theme));
}

async function renderLink(theme, link, index) {
  const t = themes[theme];
  let iconMarkup;
  if (link.icon === "email") {
    iconMarkup = `<svg x="35" y="40" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="${t.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>`;
  } else {
    const icon = simpleIcons[link.icon === "github" ? "siGithub" : "siLinkedin"];
    iconMarkup = icon?.path
      ? `<svg x="35" y="40" width="32" height="32" viewBox="0 0 24 24"><path fill="${t.accent}" d="${icon.path}"/></svg>`
      : `<svg x="35" y="40" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="${t.accent}" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M7 12h10M12 7v10"/></svg>`;
  }
  const contents = `${iconMarkup}${text(link.label, 85, 59, 15, t.text, 700)}
${text(link.url.replace(/^mailto:/, ""), 85, 82, 9, t.secondary)}
${text("↗", 580, 63, 16, t.accent, 700)}`;
  return frame(theme, 630, 110, `${link.label} link`, contents, cardCss(theme));
}

async function renderFooter(theme) {
  const t = themes[theme];
  const squares = Array.from({ length: 23 }, (_, index) =>
    rect(36 + index * 24, 99, 17, 17, t.levels[(index % 5)], 3, `class="cell" style="animation-delay:${(index * .1).toFixed(2)}s"`)).join("");
  const contents = `${text("$ git push origin main", 36, 52, 17, t.text, 700)}
${text("Everything up-to-date", 792, 52, 13, t.secondary)}
${squares}${text("READY / 100%", 36, 145, 10, t.secondary, 400, `class="eyebrow"`)}`;
  return frame(theme, 1280, 180, "git push origin main — Everything up-to-date", contents, cardCss(theme));
}

const cards = new Map();
async function addCard(name, renderer) {
  for (const theme of ["light", "dark"]) {
    const svg = await renderer(theme);
    await writeFile(resolve(cardsDir, `${name}.${theme}.svg`), svg);
    cards.set(`${name}.${theme}`, svg);
  }
}

await mkdir(cardsDir, { recursive: true });
await addCard("header", renderHeader);
await addCard("about", renderAbout);
await addCard("stack", renderStack);
await addCard("stats", renderStats);
await addCard("languages", renderLanguages);
await addCard("streak", renderStreak);
await addCard("projects-heading", renderProjectsHeading);
for (const project of config.projects.slice(0, 4)) {
  await addCard(`project-${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`, (theme) => renderProject(theme, project));
}
for (const [index, link] of config.links.entries()) {
  await addCard(`link-${link.label.toLowerCase() || index + 1}`, (theme) => renderLink(theme, link, index));
}
await addCard("footer", renderFooter);

for (const [name, svg] of cards) {
  const visibleText = [...svg.matchAll(/<(?:text|title)\b[^>]*>([\s\S]*?)<\/(?:text|title)>/g)]
    .map((match) => match[1].replace(/<[^>]*>/g, ""))
    .join("");
  const font = await fontCss(visibleText);
  const withFont = svg.replace("<style>", `<style>${font}`);
  await writeFile(resolve(cardsDir, `${name}.svg`), withFont);
}

function picture(name, alt, width = "100%") {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}.dark.svg"><img src="profile/cards/${name}.light.svg" width="${width}" alt="${escapeXml(alt)}"></picture>`;
}
function linkedPicture(name, link, alt) {
  return `<a href="${escapeXml(link)}">${picture(name, alt)}</a>`;
}
const projectKeys = config.projects.slice(0, 4).map((project) => `project-${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`);
const linkKeys = config.links.map((link) => `link-${link.label.toLowerCase()}`);
const projectRows = `<table><tbody><tr><td width="49%">${linkedPicture(projectKeys[0], config.projects[0].url, `${config.projects[0].name} project card`)}</td><td width="49%">${linkedPicture(projectKeys[1], config.projects[1].url, `${config.projects[1].name} project card`)}</td></tr>
<tr><td width="49%">${linkedPicture(projectKeys[2], config.projects[2].url, `${config.projects[2].name} project card`)}</td><td width="49%">${linkedPicture(projectKeys[3], config.projects[3].url, `${config.projects[3].name} project card`)}</td></tr></tbody></table>`;
const statsRow = `<table><tbody><tr><td width="49%">${picture("stats", "GitHub commits, pull requests, issues, stars, and repositories")}</td><td width="49%">${picture("languages", "Repository language share shown as a 10 by 10 contribution grid")}</td></tr></tbody></table>`;
const linksRow = `<table><tbody><tr>${linkKeys.map((key, index) => `<td width="23%">${linkedPicture(key, config.links[index].url, `${config.links[index].label} profile link`)}</td>`).join("")}</tr></tbody></table>`;
const readme = `# ${config.fullName}\n\n${picture("header", `${config.fullName} — ${config.role}`)}\n\n${picture("about", "Recent activity shown as a git log")}\n\n${picture("stack", "Tools and technologies")}\n\n${statsRow}\n\n${picture("streak", "Full-year contribution graph with current and longest streak")}\n\n${picture("projects-heading", "Selected projects")}\n\n${projectRows}\n\n${linksRow}\n\n${picture("footer", "git push origin main — Everything up-to-date")}\n`;
await writeFile(resolve(projectRoot, "README.md"), readme);

const preview = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeXml(config.name)} profile cards preview</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:32px;background:#eee;color:#222;font:14px system-ui,sans-serif}
h1{max-width:1280px;margin:0 auto 18px;font-size:20px}main{max-width:1280px;margin:0 auto 48px;padding:22px;border-radius:20px}
.light{background:#fff;color:#1e0b0c}.dark{background:#0d0809;color:#fbf3ec}
.card{margin:10px 0}.pair{display:grid;grid-template-columns:49% 49%;gap:2%;margin:10px 0}.projects{display:grid;grid-template-columns:49% 49%;gap:2%}.buttons{display:grid;grid-template-columns:repeat(${config.links.length},23%);gap:2%}
img{display:block;width:100%;height:auto}.project img,.pair img,.buttons img{width:100%}
@media(max-width:700px){body{padding:10px}.pair,.projects{grid-template-columns:1fr}.buttons{grid-template-columns:repeat(2,1fr)}}
</style></head><body>
<h1>Light theme — README width</h1><main class="light">
<div class="card"><img src="cards/header.light.svg" alt="Header card"></div><div class="card"><img src="cards/about.light.svg" alt="About card"></div><div class="card"><img src="cards/stack.light.svg" alt="Stack card"></div>
<div class="pair"><img src="cards/stats.light.svg" alt="Stats card"><img src="cards/languages.light.svg" alt="Languages card"></div>
<div class="card"><img src="cards/streak.light.svg" alt="Streak card"></div><div class="card"><img src="cards/projects-heading.light.svg" alt="Projects heading card"></div>
<div class="projects">${projectKeys.map((key, index) => `<div class="project"><img src="cards/${key}.light.svg" alt="${escapeXml(config.projects[index].name)}"></div>`).join("")}</div>
<div class="buttons">${linkKeys.map((key, index) => `<div><img src="cards/${key}.light.svg" alt="${escapeXml(config.links[index].label)}"></div>`).join("")}</div><div class="card"><img src="cards/footer.light.svg" alt="Footer card"></div></main>
<h1>Dark theme — README width</h1><main class="dark">
<div class="card"><img src="cards/header.dark.svg" alt="Header card"></div><div class="card"><img src="cards/about.dark.svg" alt="About card"></div><div class="card"><img src="cards/stack.dark.svg" alt="Stack card"></div>
<div class="pair"><img src="cards/stats.dark.svg" alt="Stats card"><img src="cards/languages.dark.svg" alt="Languages card"></div>
<div class="card"><img src="cards/streak.dark.svg" alt="Streak card"></div><div class="card"><img src="cards/projects-heading.dark.svg" alt="Projects heading card"></div>
<div class="projects">${projectKeys.map((key, index) => `<div class="project"><img src="cards/${key}.dark.svg" alt="${escapeXml(config.projects[index].name)}"></div>`).join("")}</div>
<div class="buttons">${linkKeys.map((key, index) => `<div><img src="cards/${key}.dark.svg" alt="${escapeXml(config.links[index].label)}"></div>`).join("")}</div><div class="card"><img src="cards/footer.dark.svg" alt="Footer card"></div></main></body></html>`;
await writeFile(resolve(root, "preview.html"), preview);
