import { getQuestions, SUBJECT_INFO } from "./question-bank.js";

const app = document.querySelector("#app");
const root = document.documentElement;
const state = {
  subject: null,
  level: null,
  questions: [],
  index: 0,
  answers: [],
  locked: false,
  startedAt: 0,
  view: "home"
};
const levelCopy = {
  1: ["기초 탐험", "교과서 핵심 개념과 기본 사례를 정확히 익혀요."],
  2: ["응용 도전", "비슷한 개념을 구별하고 조건과 자료를 꼼꼼히 따져요."],
  3: ["심화 정복", "여러 조건을 연결해 추론하고 복합 자료를 분석해요."]
};

let soundOn = localStorage.getItem("stage-sound") !== "off";
const savedMotion = localStorage.getItem("stage-motion");
let motionReduced = savedMotion === "reduce" || (
  savedMotion !== "full" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
);
let audioContext;
let audioResumePromise = null;

function getPreferredTheme() {
  const savedTheme = localStorage.getItem("stage-theme");
  if (savedTheme === "dark" || savedTheme === "light") return savedTheme;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  localStorage.setItem("stage-theme", theme);
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = theme === "dark" ? "#161725" : "#5b5ce2";
}

function applyMotionSetting() {
  root.dataset.motion = motionReduced ? "reduce" : "full";
}

function shell(content) {
  const isDark = root.dataset.theme === "dark";
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <button class="brand" data-home aria-label="홈으로">
          <span class="brand-mark">S</span>STAGE
        </button>
        <div class="top-actions" aria-label="화면 및 효과 설정">
          <button class="icon-button" data-sound aria-label="효과음 ${soundOn ? "끄기" : "켜기"}" title="효과음 ${soundOn ? "끄기" : "켜기"}" aria-pressed="${soundOn}">${soundOn ? "🔊" : "🔇"}</button>
          <button class="icon-button" data-motion aria-label="애니메이션 축소 ${motionReduced ? "끄기" : "켜기"}" title="애니메이션 축소 ${motionReduced ? "끄기" : "켜기"}" aria-pressed="${motionReduced}">${motionReduced ? "⏸️" : "✨"}</button>
          <button class="icon-button" data-theme aria-label="${isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}" title="${isDark ? "라이트 모드" : "다크 모드"}">${isDark ? "☀️" : "🌙"}</button>
        </div>
      </header>
      ${content}
    </div>`;

  app.querySelector("[data-theme]").onclick = () => {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
    renderCurrent();
  };
  app.querySelector("[data-sound]").onclick = () => {
    soundOn = !soundOn;
    localStorage.setItem("stage-sound", soundOn ? "on" : "off");
    renderCurrent();
  };
  app.querySelector("[data-motion]").onclick = () => {
    motionReduced = !motionReduced;
    localStorage.setItem("stage-motion", motionReduced ? "reduce" : "full");
    applyMotionSetting();
    renderCurrent();
  };
  app.querySelectorAll("[data-home]").forEach(button => button.onclick = home);
}

function renderCurrent() {
  if (state.view === "quiz") quiz();
  else if (state.view === "results") results();
  else if (state.view === "levels") levels();
  else home();
}

function home() {
  Object.assign(state, {
    subject: null,
    level: null,
    questions: [],
    index: 0,
    answers: [],
    locked: false,
    view: "home"
  });
  shell(`
    <section class="hero">
      <span class="eyebrow">중1 2학기 시험 대비</span>
      <h1>오늘의 공부를<br>스테이지로 깨자.</h1>
      <p class="sub">교과서 범위에 맞춘 20문제로 실력을 확인하고, 틀린 개념은 바로 분석해요.</p>
    </section>
    <section class="subject-grid">
      ${Object.entries(SUBJECT_INFO).map(([id, item]) => `
        <button class="subject-card" data-subject="${id}">
          <span class="subject-icon">${item.icon}</span>
          <h2>${item.label}</h2>
          <p>${item.range}</p>
          <span class="arrow">→</span>
        </button>`).join("")}
    </section>`);

  app.querySelectorAll("[data-subject]").forEach(button => {
    button.onclick = () => {
      state.subject = button.dataset.subject;
      levels();
    };
  });
}

function levels() {
  state.view = "levels";
  const info = SUBJECT_INFO[state.subject];
  shell(`
    <button class="back" data-back>← 과목 다시 고르기</button>
    <section class="hero">
      <span class="eyebrow">${info.icon} ${info.label}</span>
      <h1>어느 스테이지에서<br>시작할까요?</h1>
      <p class="sub">한 스테이지는 20문제예요. 끝나면 약점 개념과 명예의 전당을 확인할 수 있어요.</p>
    </section>
    <section class="level-grid">
      ${[1, 2, 3].map(level => `
        <button class="level-card" data-level="${level}">
          <span class="level-number">${level}</span>
          <strong>LEVEL ${level}</strong>
          <h2>${levelCopy[level][0]}</h2>
          <p>${levelCopy[level][1]}</p>
          <span class="start">20문제 시작하기</span>
        </button>`).join("")}
    </section>`);

  app.querySelector("[data-back]").onclick = home;
  app.querySelectorAll("[data-level]").forEach(button => {
    button.onclick = () => start(Number(button.dataset.level));
  });
}

function start(level) {
  state.level = level;
  state.questions = getQuestions(state.subject, level);
  state.index = 0;
  state.answers = [];
  state.locked = false;
  state.startedAt = Date.now();
  state.view = "quiz";
  quiz();
}

function quiz() {
  state.view = "quiz";
  const question = state.questions[state.index];
  const info = SUBJECT_INFO[state.subject];
  const answered = state.answers[state.index];

  shell(`
    <button class="back" data-back>← 스테이지 나가기</button>
    <div class="quiz-head">
      <span class="pill">${info.icon} ${info.label} · LEVEL ${state.level}</span>
      <strong>${state.index + 1} / ${state.questions.length}</strong>
    </div>
    <div class="progress"><span style="width:${(state.index / state.questions.length) * 100}%"></span></div>
    <article class="question-card">
      <div class="question-meta">
        <span class="question-topic">${escapeHtml(question.unitLabel || question.unit)} · ${escapeHtml(question.topic)}</span>
        <span class="question-kind">${escapeHtml(question.kind)}</span>
      </div>
      <h1 class="question">${escapeHtml(question.question)}</h1>
      <div class="choices">
        ${question.choices.map((choice, index) => {
          const selected = answered?.selected === choice;
          const className = answered
            ? (choice === question.answer ? "correct" : selected ? "wrong" : "")
            : "";
          return `<button class="choice ${className}" data-choice="${index}" ${answered ? "disabled" : ""}>${String.fromCharCode(65 + index)}. ${escapeHtml(choice)}</button>`;
        }).join("")}
      </div>
      ${answered ? `
        <div class="feedback">
          <strong>${answered.correct ? "정답이에요! 🎉" : `아쉬워요. 정답은 '${escapeHtml(question.answer)}'예요.`}</strong>
          <p>${escapeHtml(question.explanation)}</p>
        </div>
        <button class="next" data-next>${state.index === state.questions.length - 1 ? "결과 보기" : "다음 문제 →"}</button>` : ""}
    </article>`);

  app.querySelector("[data-back]").onclick = () => {
    if (confirm("진행 중인 풀이를 나갈까요?")) levels();
  };
  app.querySelectorAll("[data-choice]").forEach(button => {
    button.onclick = () => answer(Number(button.dataset.choice));
  });
  const next = app.querySelector("[data-next]");
  if (next) {
    next.onclick = () => {
      if (state.index === state.questions.length - 1) results();
      else {
        state.index += 1;
        quiz();
      }
    };
  }
}

function answer(choiceIndex) {
  if (state.locked) return;
  const question = state.questions[state.index];
  const selected = question.choices[choiceIndex];
  if (selected === undefined) return;

  state.locked = true;
  const correct = selected === question.answer;
  state.answers[state.index] = { selected, correct };

  // 오디오 재개는 클릭 이벤트 안에서 바로 요청해 모바일 브라우저의 재생 제한에 대응한다.
  if (correct) playCorrectSound();
  else playWrongSound();

  quiz();
  if (correct) launchCorrectEffect();
  state.locked = false;
}

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  try {
    if (!audioContext || audioContext.state === "closed") {
      audioContext = new AudioContextClass();
    }
    return audioContext;
  } catch {
    return null;
  }
}

function withRunningAudioContext(play) {
  if (!soundOn) return;
  const context = getAudioContext();
  if (!context) return;

  let resume;
  try {
    if (context.state === "running") {
      resume = Promise.resolve();
    } else {
      audioResumePromise ||= context.resume().finally(() => {
        audioResumePromise = null;
      });
      resume = audioResumePromise;
    }
  } catch {
    return;
  }

  resume.then(() => {
    if (soundOn && audioContext === context && context.state === "running") {
      try {
        play(context);
      } catch {
        // 오디오 노드 생성이 지원되지 않는 경우에도 퀴즈 진행은 계속된다.
      }
    }
  }).catch(() => {
    // 기기나 브라우저가 오디오를 차단한 경우에도 퀴즈 진행은 계속된다.
  });
}

function scheduleTone(context, frequency, startAt, duration, volume, type = "sine") {
  const oscillator = context.createOscillator();
  const overtone = context.createOscillator();
  const overtoneGain = context.createGain();
  const envelope = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(frequency * 2.01, startAt);
  overtoneGain.gain.setValueAtTime(0.16, startAt);

  envelope.gain.setValueAtTime(0.0001, startAt);
  envelope.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  oscillator.connect(envelope);
  overtone.connect(overtoneGain).connect(envelope);
  envelope.connect(context.destination);

  oscillator.start(startAt);
  overtone.start(startAt);
  oscillator.stop(startAt + duration + 0.025);
  overtone.stop(startAt + duration + 0.025);
}

function playCorrectSound() {
  withRunningAudioContext(context => {
    const startAt = context.currentTime + 0.025;
    // 두 음을 차례로 울려 '딩동'처럼 들리게 한다.
    scheduleTone(context, 880, startAt, 0.16, 0.052, "sine");
    scheduleTone(context, 659.25, startAt + 0.17, 0.23, 0.056, "sine");
  });
}

function playWrongSound() {
  withRunningAudioContext(context => {
    scheduleTone(context, 294, context.currentTime + 0.02, 0.105, 0.018, "triangle");
  });
}

function launchCorrectEffect() {
  if (motionReduced) return;
  const card = app.querySelector(".question-card");
  if (!card) return;

  card.classList.remove("correct-pop");
  // 재연속 정답에서도 애니메이션이 새로 시작되도록 한 프레임 뒤 클래스를 적용한다.
  requestAnimationFrame(() => card.classList.add("correct-pop"));
  const burst = document.createElement("div");
  burst.className = "effect-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.innerHTML = Array.from({ length: 32 }, (_, index) => {
    const angle = index * 11.25;
    const distance = 78 + (index % 4) * 17;
    const width = 6 + (index % 3) * 2;
    const height = 10 + (index % 4) * 2;
    const spin = 160 + (index * 29) % 300;
    const delay = (index % 5) * 9;
    const hue = (index * 47) % 360;
    return `<i class="confetti-piece confetti-${index % 3}" style="--angle:${angle}deg;--distance:${distance}px;--width:${width}px;--height:${height}px;--spin:${spin}deg;--delay:${delay}ms;--hue:${hue}"></i>`;
  }).join("");
  card.append(burst);
  window.setTimeout(() => burst.remove(), 1050);
  window.setTimeout(() => card.classList.remove("correct-pop"), 520);
}

function localRankings() {
  try {
    const value = JSON.parse(localStorage.getItem("stage-rankings") || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

async function getRankings() {
  try {
    const response = await fetch(`/api/leaderboard?subject=${encodeURIComponent(state.subject)}&level=${state.level}`);
    if (response.ok) {
      const rows = await response.json();
      if (Array.isArray(rows)) return rows;
    }
  } catch {
    // 로컬 미리보기에서는 브라우저 저장 기록을 사용한다.
  }
  return localRankings()
    .filter(row => row.subject === state.subject && row.level === state.level)
    .sort((a, b) => b.score - a.score || a.seconds - b.seconds)
    .slice(0, 10);
}

function weakTopics() {
  const stats = new Map();

  state.questions.forEach((question, index) => {
    const topic = question.topic;
    if (!stats.has(topic)) {
      stats.set(topic, { topic, missed: 0, total: 0, firstIndex: index });
    }
    const item = stats.get(topic);
    item.total += 1;
    if (state.answers[index] && !state.answers[index].correct) item.missed += 1;
  });

  return [...stats.values()].sort((a, b) => {
    const rateDifference = (b.missed / b.total) - (a.missed / a.total);
    return rateDifference || b.missed - a.missed || a.firstIndex - b.firstIndex;
  });
}

function radarChart(topics) {
  const entries = topics.slice(0, 6);
  while (entries.length < 6) {
    entries.push({ topic: "개념", missed: 0, total: 1, firstIndex: Number.MAX_SAFE_INTEGER });
  }

  const centerX = 160;
  const centerY = 150;
  const radius = 94;
  const valueOf = entry => entry.total ? entry.missed / entry.total : 0;
  const coordinates = entries.map((entry, index) => {
    const angle = -Math.PI / 2 + index * Math.PI / 3;
    const distance = radius * Math.max(0, Math.min(1, valueOf(entry)));
    return {
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
      labelX: centerX + Math.cos(angle) * 128,
      labelY: centerY + Math.sin(angle) * 128,
      angle
    };
  });
  const polygonPoints = coordinates.map(point => `${point.x},${point.y}`).join(" ");
  const gridPolygons = [1 / 3, 2 / 3, 1].map(scale => {
    const points = Array.from({ length: 6 }, (_, index) => {
      const angle = -Math.PI / 2 + index * Math.PI / 3;
      return `${centerX + Math.cos(angle) * radius * scale},${centerY + Math.sin(angle) * radius * scale}`;
    }).join(" ");
    return `<polygon points="${points}" class="radar-grid radar-grid-${Math.round(scale * 3)}" />`;
  }).join("");
  const axes = Array.from({ length: 6 }, (_, index) => {
    const angle = -Math.PI / 2 + index * Math.PI / 3;
    return `<line x1="${centerX}" y1="${centerY}" x2="${centerX + Math.cos(angle) * radius}" y2="${centerY + Math.sin(angle) * radius}" class="radar-axis" />`;
  }).join("");
  const labels = entries.map((entry, index) => {
    const point = coordinates[index];
    const anchor = Math.abs(Math.cos(point.angle)) < 0.25
      ? "middle"
      : point.labelX > centerX ? "start" : "end";
    const compactLabel = entry.topic.length > 7;
    const widthRule = compactLabel ? ' textLength="68" lengthAdjust="spacingAndGlyphs"' : "";
    return `<text x="${point.labelX}" y="${point.labelY + 3}" text-anchor="${anchor}"${widthRule}>${escapeHtml(entry.topic)}</text>`;
  }).join("");
  const points = coordinates.map(point => `<circle cx="${point.x}" cy="${point.y}" r="3.2" class="radar-point" />`).join("");
  const legend = entries.map((entry, index) => {
    const missRate = Math.round(valueOf(entry) * 100);
    return `
      <li>
        <span class="radar-legend-topic"><span class="radar-legend-number">${index + 1}</span>${escapeHtml(entry.topic)}</span>
        <strong>${missRate}%</strong>
      </li>`;
  }).join("");

  return `
    <div class="radar-wrap">
      <svg class="radar" viewBox="0 0 320 300" role="img" aria-label="6축 약점 분석 그래프. 바깥쪽일수록 해당 개념의 오답률이 높습니다.">
        ${gridPolygons}
        ${axes}
        <polygon points="${polygonPoints}" class="radar-area" />
        ${points}
        ${labels}
      </svg>
      <div class="radar-legend-wrap">
        <div class="radar-legend-heading"><span>분석 개념</span><span>오답률</span></div>
        <ol class="radar-legend">${legend}</ol>
      </div>
      <p class="radar-caption">그래프가 바깥쪽으로 뻗을수록 더 보완이 필요한 개념이에요.</p>
    </div>`;
}

async function results() {
  state.view = "results";
  const score = state.answers.filter(answer => answer.correct).length;
  const topics = weakTopics();
  const hasWeakness = topics.some(topic => topic.missed > 0);
  const info = SUBJECT_INFO[state.subject];
  const seconds = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));

  shell(`
    <section class="hero">
      <span class="eyebrow">스테이지 완료</span>
      <h1>정말 잘했어요!</h1>
      <p class="sub">${info.label} LEVEL ${state.level}의 ${state.questions.length}문제를 모두 풀었어요.</p>
    </section>
    <section class="result-grid">
      <article class="panel">
        <span class="eyebrow">나의 점수</span>
        <div class="score">${score}<small>/${state.questions.length}</small></div>
        <p class="sub">${score >= 17
          ? "시험 준비가 아주 탄탄해요. 다음 레벨도 도전해 봐요!"
          : score >= 12
            ? "좋아요. 약한 개념만 한 번 더 보면 더 좋아져요."
            : "아래 그래프의 바깥쪽 개념부터 차근차근 정리해 봐요."}</p>
        <h3>약점 분석 · 6축 육각형 그래프</h3>
        <p class="radar-intro">${hasWeakness
          ? "오답률이 높은 개념 6개를 골라 표시했어요."
          : "완벽해요! 이번 스테이지에서는 틀린 개념이 없어요."}</p>
        ${radarChart(topics)}
      </article>
      <article class="panel">
        <span class="eyebrow">명예의 전당</span>
        <h2>TOP 10</h2>
        <ol class="rank-list" id="rank-list"><li>랭킹을 불러오는 중…</li></ol>
        <form class="nick-form" id="nick-form">
          <input maxlength="15" required placeholder="닉네임 (최대 15자)" aria-label="닉네임">
          <button>기록 등록</button>
        </form>
        <p class="rank-note">점수가 높고 풀이 시간이 짧을수록 위에 표시돼요.</p>
      </article>
    </section>
    <div class="actions">
      <button class="back" data-retry>↻ 같은 레벨 다시 풀기</button>
      <button class="home-button" data-home>홈으로 돌아가기</button>
    </div>`);

  const load = async () => {
    const rows = await getRankings();
    const list = app.querySelector("#rank-list");
    if (!list || state.view !== "results") return;
    list.innerHTML = rows.length
      ? rows.map((row, index) => `
          <li>
            <span>${index + 1}. <strong>${escapeHtml(row.nickname)}</strong></span>
            <span>${Number(row.score) || 0}점</span>
          </li>`).join("")
      : `<li><span>아직 기록이 없어요.</span></li>`;
  };

  app.querySelector("[data-retry]").onclick = () => start(state.level);
  app.querySelector("#nick-form").onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const nickname = form.querySelector("input").value.trim();
    if (!nickname) return;

    const entry = { nickname, score, seconds, subject: state.subject, level: state.level };
    try {
      const response = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(entry)
      });
      if (!response.ok) throw new Error("랭킹 저장에 실패했습니다.");
    } catch {
      const rows = localRankings();
      rows.push(entry);
      localStorage.setItem("stage-rankings", JSON.stringify(rows));
    }
    form.reset();
    await load();
  };

  await load();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>\'"]/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#039;",
    '"': "&quot;"
  })[character]);
}

applyTheme(getPreferredTheme());
applyMotionSetting();
home();
