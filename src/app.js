import { createGameEngine } from './engine.ts';
import { createRenderer } from './rendering.js';
import { layoutGraph } from './layout.js';
import { clamp } from './helpers.ts';
import { neighbors } from './graph.ts';
import { createAnalyticsStore } from './analytics.js';
import { createCharts } from './charts.js';

const engine = createGameEngine();

// UI Elements
const viewLobby = document.getElementById('viewLobby');
const viewGame = document.getElementById('viewGame');
const viewGameOver = document.getElementById('viewGameOver');
const elLog = document.getElementById('log');
const elChoices = document.getElementById('choices');
const elStats = document.getElementById('statsBar');
const elNotice = document.getElementById('notice');
const elVizStatus = document.getElementById('vizStatus');
const elProgressContainer = document.getElementById('progressContainer');
const elProgressText = document.getElementById('progressText');
const elProgressBar = document.getElementById('progressBar');

const canvas = document.getElementById('networkCanvas');
const elCensusBody = document.getElementById('censusBody');
const elNodeTooltip = document.getElementById('nodeTooltip');

// Game Over UI
const elGameOverTitle = document.getElementById('gameOverTitle');
const elGameOverBody = document.getElementById('gameOverBody');
const elGameOverStats = document.getElementById('gameOverStats');
const btnRestart = document.getElementById('btnRestart');

const form = document.getElementById('configForm');
const btnStart = document.getElementById('btnStart');
const btnTheme = document.getElementById('btnTheme');
const btnLobbyTheme = document.getElementById('btnLobbyTheme');
const btnHowToPlay = document.getElementById('btnHowToPlay');

// Tutorial
const tutorialOverlay = document.getElementById('tutorialOverlay');
const tutPrev = document.getElementById('tutPrev');
const tutNext = document.getElementById('tutNext');
const tutDots = document.querySelectorAll('.tut-dot');
const tutSlides = document.querySelectorAll('.tutorial-slide');
let tutSlideIndex = 0;

function tutGoto(idx) {
  tutSlides[tutSlideIndex].classList.add('hidden');
  tutDots[tutSlideIndex].classList.remove('active');
  tutSlideIndex = idx;
  tutSlides[tutSlideIndex].classList.remove('hidden');
  tutDots[tutSlideIndex].classList.add('active');
  tutPrev.disabled = tutSlideIndex === 0;
  tutNext.textContent = tutSlideIndex === tutSlides.length - 1 ? 'Got it!' : 'Next →';
}

function openTutorial() {
  tutGoto(0);
  tutorialOverlay.classList.remove('hidden');
}

function closeTutorial() {
  tutorialOverlay.classList.add('hidden');
}

tutPrev.addEventListener('click', () => { if (tutSlideIndex > 0) tutGoto(tutSlideIndex - 1); });
tutNext.addEventListener('click', () => {
  if (tutSlideIndex < tutSlides.length - 1) tutGoto(tutSlideIndex + 1);
  else closeTutorial();
});
tutorialOverlay.addEventListener('click', (e) => { if (e.target === tutorialOverlay) closeTutorial(); });
if (btnHowToPlay) btnHowToPlay.addEventListener('click', openTutorial);

// Visualization State
let renderer = null;
let animFrameId = null;
let isGameRunning = false;
let pendingPickOptions = null; // Store current options to map clicks to actions

// Analytics State
let analyticsStore = null;
let charts = null;

// Theme State
function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');

  const icon = isDark ? '☾' : '☀';
  btnTheme.textContent = icon;
  if (btnLobbyTheme) btnLobbyTheme.textContent = icon;
}

// Set initial icon (Default is Light, so next toggle is Dark -> Moon)
btnTheme.textContent = '☾';
if (btnLobbyTheme) btnLobbyTheme.textContent = '☾';

btnTheme.addEventListener('click', toggleTheme);
if (btnLobbyTheme) btnLobbyTheme.addEventListener('click', toggleTheme);

function readParams() {
  const formData = new FormData(form);
  const toInt = (name, lo, hi, fallback) => {
    const raw = formData.get(name);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return fallback;
    return clamp(parsed, lo, hi);
  };
  const params = {
    zMax: toInt('zMax', 0, 10, 5),
    edgesPerNode: toInt('edgesPerNode', 0, 5, 2),
    pickPeriod: toInt('pickPeriod', 1, 20, 7),
    shockPeriod: toInt('shockPeriod', 2, 30, 3),
    purgePeriod: toInt('purgePeriod', 2, 30, 10),
    budgetMax: toInt('budgetMax', 0, 50, 10),
  };
  // Blank means "pick a fresh seed" — the engine reports whichever it used.
  const seed = String(formData.get('seed') ?? '').trim();
  if (seed) params.seed = seed;
  return params;
}

// --- DATA TABLE LOGIC ---
function renderCensus(state) {
  elCensusBody.innerHTML = '';

  const nodes = [...state.graph.nodes.values()].sort((a, b) => a.id - b.id);

  for (const node of nodes) {
    const tr = document.createElement('tr');
    tr.id = `row-node-${node.id}`;
    if (node.id === state.youId) tr.classList.add('row-you');

    // Interaction Sync (Table -> Graph)
    tr.onmouseenter = () => renderer.setHovered(node.id);
    tr.onmouseleave = () => renderer.setHovered(null);

    const friendCount = neighbors(state.graph, node.id).length;
    const icon = node.category === 'The Privileged' ? '⬢' : (node.category === 'The Stable' ? '■' : '●');

    tr.innerHTML = `
      <td class="col-id">#${node.id}</td>
      <td class="col-caste" title="${node.category}">${icon} ${node.category.replace('The ', '')}</td>
      <td class="col-job">${node.job || 'Unknown'}</td>
      <td class="col-score">${node.score.toFixed(1)}</td>
      <td class="col-friends">${friendCount}</td>
    `;
    elCensusBody.appendChild(tr);
  }
}

function highlightCensusRows(activeId, friendIds) {
  // Clear previous highlights
  for (const row of elCensusBody.children) {
    row.classList.remove('row-active');
    row.classList.remove('row-friend');
  }

  if (activeId === null) return;

  const activeRow = document.getElementById(`row-node-${activeId}`);
  if (activeRow) {
      activeRow.classList.add('row-active');
      activeRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  if (friendIds) {
    for (const fid of friendIds) {
      const fRow = document.getElementById(`row-node-${fid}`);
      if (fRow) fRow.classList.add('row-friend');
    }
  }
}

// --- RENDERING LOGIC ---

function renderLog(lines) {
  elLog.innerHTML = '';
  for (const line of lines) {
    const div = document.createElement('div');
    div.className = 'log-entry';

    // Style by content type
    if (line.includes('Purge') || line.includes('eliminated') || line.includes('Eliminated') || line.includes('Council took') || line.includes('Erased')) div.classList.add('danger');
    else if (line.includes('fallout') || line.includes('blast radius') || line.includes('tremor') || line.includes('wave') || line.includes('surge of influence')) div.classList.add('shock');
    else if (line.includes('alliance') || line.includes('sought') || line.includes('accepted')) div.classList.add('success');
    else if (line.includes('Day ') || line.includes('machinery')) div.classList.add('highlight');

    div.textContent = line;
    elLog.appendChild(div);
  }
  // Scroll the parent container to bottom
  requestAnimationFrame(() => {
    elLog.parentElement.scrollTop = elLog.parentElement.scrollHeight;
  });
}

function renderStats(snapshot) {
  if (!snapshot) {
    elStats.innerHTML = '';
    return;
  }

  const stats = [
    { label: 'DAY', val: snapshot.day },
    { label: 'SCORE', val: snapshot.youScore.toFixed(1) },
    { label: 'BUDGET', val: snapshot.friendBudget },
    { label: 'CASTE', val: snapshot.youCaste },
    { label: 'NEXT PURGE', val: `${snapshot.daysUntilPurge}d` },
    { label: 'SIZE', val: snapshot.totalNodes },
  ];

  elStats.innerHTML = stats.map(s => `
    <div class="hud-stat-item">
      <span>${s.label}</span>
      <strong>${s.val}</strong>
    </div>
  `).join('');

  // Update status overlay
  if (snapshot.gameOver) {
    elVizStatus.textContent = "ELIMINATED FROM THE RECORD";
    elVizStatus.style.color = "var(--danger)";
    elProgressContainer.classList.add('hidden');
  } else {
    elVizStatus.textContent = `Coalition Active · ${snapshot.friends} allies`;
    elVizStatus.style.color = "var(--success)";

    // Progress Bar Logic
    if (snapshot.maxPurges > 0) {
        elProgressContainer.classList.remove('hidden');
        const current = snapshot.purgeCount || 0;
        const max = snapshot.maxPurges;
        elProgressText.textContent = `${current}/${max}`;
        const perc = Math.min(100, (current / max) * 100);
        elProgressBar.style.width = `${perc}%`;
    }
  }
}

function clearChoices() {
  elChoices.innerHTML = '';
  if (elNotice) elNotice.textContent = '';
  pendingPickOptions = null;
}

function attachButton(label, handler, opts = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `choice-btn ${opts.variant || ''}`;
  btn.onclick = handler;
  btn.id = `btn-choice-${opts.targetId || 'generic'}`; // For programmatic clicking

  // Support for multiline labels (Name + Details)
  if (label.includes(' · ')) {
      const [main, details] = label.split(' · ', 2);
      btn.innerHTML = `<span>${main}</span><small>${details || ''}</small>`;
  } else {
      btn.innerHTML = `<span>${label}</span>`;
  }

  // Hover Sync (Text -> Graph)
  if (opts.targetId !== undefined) {
    btn.onmouseenter = () => { renderer.setHovered(opts.targetId); };
    btn.onmouseleave = () => { renderer.setHovered(null); };
  }

  elChoices.appendChild(btn);
  return btn;
}

function renderPrompt(prompt) {
  clearChoices();
  if (!prompt) return;

  switch (prompt.type) {
    case 'start':
       // handled by Lobby view usually, but if we restart:
       viewLobby.classList.remove('hidden');
       viewGame.classList.add('hidden');
       isGameRunning = false;
       break;

    case 'continue':
      attachButton('Next Day →', () => {
        const update = engine.continueGame();
        renderAll(update);
      }, { variant: 'primary' });
      break;

    case 'pick':
      if (elNotice) elNotice.textContent = prompt.message;
      pendingPickOptions = new Set();

      if (prompt.options.length === 0) {
        const warn = document.createElement('div');
        warn.className = 'log-entry shock';
        warn.textContent = 'No one within reach. Expand your network or wait for the arena to shift.';
        elChoices.appendChild(warn);
      } else {
        for (const option of prompt.options) {
          pendingPickOptions.add(option.id);
          attachButton(option.label, () => {
            const result = engine.befriend(option.id);
            renderAll(result);
          }, {
             variant: 'primary',
             targetId: option.id
          });
        }
      }

      if (prompt.canSkip) {
        attachButton('Skip Invitation', () => {
          const result = engine.skipPick();
          renderAll(result);
        });
      }
      break;

    case 'game-over':
      // Instead of buttons, we switch view
      isGameRunning = false;

      elGameOverTitle.textContent = prompt.title;
      elGameOverBody.textContent = prompt.body;
      elGameOverStats.textContent = prompt.stats;

      viewGame.classList.add('hidden');
      viewGameOver.classList.remove('hidden');
      break;
  }
}

function renderAll(update) {
  // Trigger ghost animation before updating the rest of the UI
  if (update.purgedNodes?.length && renderer) {
    renderer.addGhosts(update.purgedNodes);
  }
  renderLog(update.events || engine.getLog());
  renderStats(update.snapshot);
  renderPrompt(update.prompt);
  const state = engine.getRawState();
  renderCensus(state);

  // Analytics measurement (triggers chart redraw via onUpdate callback)
  if (analyticsStore && update.snapshot) {
    analyticsStore.measure(state.graph, update.snapshot.day);
  }
}

// --- INTERACTION HANDLERS ---

function renderTooltip(nodeId, x, y) {
  if (nodeId === null) {
    elNodeTooltip.classList.add('hidden');
    return;
  }

  const state = engine.getRawState();
  const node = state.graph.nodes.get(nodeId);
  if (!node) return;

  const friendIds = neighbors(state.graph, nodeId);

  // Sort friends by score high to low
  const friendsData = friendIds
    .map(id => state.graph.nodes.get(id))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  const icon = node.category === 'The Privileged' ? '⬢' : (node.category === 'The Stable' ? '■' : '●');

  let friendsHtml = '<div class="friends-header">Connections</div>';
  if (friendsData.length === 0) {
    friendsHtml += '<div class="friend-item"><em>No connections</em></div>';
  } else {
    // Show top 8 friends max to keep it pretty
    for (const f of friendsData.slice(0, 8)) {
      friendsHtml += `
        <div class="friend-item">
          <span>#${f.id} ${f.job || 'Unknown'}</span>
          <span class="score">${f.score.toFixed(1)}</span>
        </div>
      `;
    }
    if (friendsData.length > 8) {
       friendsHtml += `<div class="friend-item" style="justify-content:center; opacity:0.5;">+ ${friendsData.length - 8} more</div>`;
    }
  }

  elNodeTooltip.innerHTML = `
    <h4>
      ${icon} ${node.job || 'Unknown'}
      <span>#${node.id}</span>
    </h4>
    <div class="tooltip-stats">
      <div>Caste <strong>${node.category}</strong></div>
      <div>Score <strong>${node.score.toFixed(1)}</strong></div>
    </div>
    <div class="friends-list">
      ${friendsHtml}
    </div>
  `;

  // Position
  elNodeTooltip.style.left = `${x}px`;
  elNodeTooltip.style.top = `${y}px`;
  elNodeTooltip.classList.remove('hidden');
}

function handleCanvasMove(e) {
    if (!renderer) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const hitId = renderer.getHitNode(x, y);
    renderer.setHovered(hitId);

    // Tooltip
    renderTooltip(hitId, x, y);

    // Sync: canvas hover → table row highlight
    const state = engine.getRawState();
    const friendIds = hitId !== null ? neighbors(state.graph, hitId) : null;
    highlightCensusRows(hitId, friendIds);

    // Optional cursor change
    canvas.style.cursor = (hitId !== null && pendingPickOptions && pendingPickOptions.has(hitId))
        ? 'pointer'
        : 'default';
}

function handleCanvasClick(e) {
    if (!renderer || !pendingPickOptions) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const hitId = renderer.getHitNode(x, y);

    // If clicked node is a valid option, find and click its button
    if (hitId !== null && pendingPickOptions.has(hitId)) {
        const btn = document.getElementById(`btn-choice-${hitId}`);
        if (btn) btn.click();
    }
}


// GAME LOOP
function loop() {
  if (!isGameRunning) return;

  const state = engine.getRawState();

  // Run Physics
  // Use clientWidth/Height to ensure physics runs in logical pixels matching mouse coords
  layoutGraph(state.graph, state.youId, canvas.clientWidth, canvas.clientHeight);

  // Draw
  renderer.draw();

  animFrameId = requestAnimationFrame(loop);
}

function startGame() {
  const params = readParams();

  // UI Transition
  viewLobby.classList.add('hidden');
  viewGameOver.classList.add('hidden');
  viewGame.classList.remove('hidden');

  // Start Engine
  const update = engine.startGame(params);

  // Setup Rendering
  const state = engine.getRawState();
  renderer = createRenderer(canvas, state);
  renderer.resize();

  // Setup Analytics
  charts = createCharts({
    avgDeg:   document.getElementById('chartAvgDeg'),
    density:  document.getElementById('chartDensity'),
    cluster:  document.getElementById('chartCluster'),
    gini:     document.getElementById('chartGini'),
    affected: document.getElementById('chartAffected'),
    purged:   document.getElementById('chartPurged'),
  });
  analyticsStore = createAnalyticsStore(data => charts.draw(data));
  analyticsStore.reset();

  // Hook listeners
  window.onresize = () => renderer.resize();

  // Add Canvas Interactions
  canvas.onmousemove = handleCanvasMove;
  canvas.onclick = handleCanvasClick;

  isGameRunning = true;
  renderAll(update);
  loop();
}

btnStart.addEventListener('click', () => {
  startGame();
});

btnRestart.addEventListener('click', () => {
  viewGameOver.classList.add('hidden');
  viewLobby.classList.remove('hidden');
  isGameRunning = false;
});

document.getElementById('btnDownloadCSV').addEventListener('click', () => {
  if (!analyticsStore) return;
  const csv = analyticsStore.toCSV();
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'network-analytics.csv';
  a.click();
  URL.revokeObjectURL(url);
});

const btnDownloadCharts = document.getElementById('btnDownloadCharts');
if (btnDownloadCharts) {
  btnDownloadCharts.addEventListener('click', () => {
    if (!charts) return;
    charts.downloadPNG();
  });
}
