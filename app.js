/* ============================================================
   APP.JS — Orchestrates UI, runs analysis, renders stable
   results layout with entrance animations + star background.
   ============================================================ */

(function () {
  'use strict';

  /* ===== DOM REFS ===== */
  const inputModal     = document.getElementById('input-modal');
  const resumeInput    = document.getElementById('resumeInput');
  const jobInput       = document.getElementById('jobInput');
  const analyzeBtn     = document.getElementById('analyzeBtn');
  const loadSampleRes  = document.getElementById('loadSampleResume');
  const loadSampleJob  = document.getElementById('loadSampleJob');
  const worldEl        = document.getElementById('antigravity-world');
  const actionBar      = document.getElementById('action-bar');
  const btnNewAnalysis = document.getElementById('btnNewAnalysis');
  const cursorGlow     = document.getElementById('cursor-glow');
  const starCanvas     = document.getElementById('stars-canvas');
  const starCtx        = starCanvas.getContext('2d');

  /* ===== STATE ===== */
  let lastResult = null;

  /* ===== STAR FIELD ===== */
  let stars = [];

  function initStars() {
    starCanvas.width  = window.innerWidth;
    starCanvas.height = window.innerHeight;
    stars = [];
    const count = Math.floor((starCanvas.width * starCanvas.height) / 4500);
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * starCanvas.width,
        y: Math.random() * starCanvas.height,
        r: Math.random() * 1.3 + 0.3,
        a: Math.random(),
        da: (Math.random() - 0.5) * 0.012,
      });
    }
  }

  function drawStars() {
    starCtx.clearRect(0, 0, starCanvas.width, starCanvas.height);
    for (const s of stars) {
      s.a += s.da;
      if (s.a > 1 || s.a < 0.15) s.da *= -1;
      starCtx.beginPath();
      starCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      starCtx.fillStyle = `rgba(200,220,255,${s.a.toFixed(2)})`;
      starCtx.fill();
    }
  }

  initStars();
  window.addEventListener('resize', initStars);

  /* ===== CURSOR GLOW ===== */
  document.addEventListener('mousemove', (e) => {
    cursorGlow.style.left = e.clientX + 'px';
    cursorGlow.style.top  = e.clientY + 'px';
  });
  document.addEventListener('mouseleave', () => {
    cursorGlow.style.opacity = '0';
  });
  document.addEventListener('mouseenter', () => {
    cursorGlow.style.opacity = '1';
  });

  /* ===== STAR BACKGROUND LOOP ===== */
  function bgLoop() {
    drawStars();
    requestAnimationFrame(bgLoop);
  }
  bgLoop();

  /* ===== SAMPLE DATA LOADERS ===== */
  loadSampleRes.addEventListener('click', () => {
    resumeInput.value = ResumeAnalyzer.SAMPLE_RESUME;
  });
  loadSampleJob.addEventListener('click', () => {
    jobInput.value = ResumeAnalyzer.SAMPLE_JOB;
  });

  /* ===== ANALYZE BUTTON ===== */
  analyzeBtn.addEventListener('click', () => {
    const resume = resumeInput.value.trim();
    const job    = jobInput.value.trim();

    if (!resume) { shakeEl(resumeInput); return; }
    if (!job)    { shakeEl(jobInput);    return; }

    const result = ResumeAnalyzer.analyze(resume, job);
    lastResult = result;
    showResults(result);
  });

  function shakeEl(el) {
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 500);
  }

  /* ===== SHOW RESULTS — STABLE GRID LAYOUT ===== */
  function showResults(result) {
    inputModal.classList.remove('open');
    inputModal.classList.add('closed');
    worldEl.classList.remove('hidden');
    actionBar.classList.remove('hidden');

    worldEl.innerHTML = '';

    // Build the stable results grid
    const grid = document.createElement('div');
    grid.className = 'results-grid';

    // ---- Row 1: Score orb + Summary card + Chart ----
    const topRow = document.createElement('div');
    topRow.className = 'results-row results-top';

    topRow.appendChild(buildScoreOrb(result));
    topRow.appendChild(buildResultCard(result));
    topRow.appendChild(buildChart(result));
    grid.appendChild(topRow);

    // ---- Row 2: Matched skills + Missing skills ----
    const midRow = document.createElement('div');
    midRow.className = 'results-row results-mid';

    midRow.appendChild(buildMatchedSkills(result));
    if (result.missingSkills.length > 0) {
      midRow.appendChild(buildMissingPanel(result));
    }
    grid.appendChild(midRow);

    // ---- Row 3: Suggestions ----
    if (result.suggestions.length > 0) {
      const botRow = document.createElement('div');
      botRow.className = 'results-row results-bot';
      botRow.appendChild(buildSuggestionsPanel(result));
      grid.appendChild(botRow);
    }

    worldEl.appendChild(grid);

    // Stagger entrance animations
    requestAnimationFrame(() => {
      const cards = grid.querySelectorAll('.result-card');
      cards.forEach((card, i) => {
        setTimeout(() => card.classList.add('visible'), 80 * i);
      });
    });

    // Animate orb + bars after entrance
    setTimeout(() => {
      animateOrb(result);
      animateBars();
      animateScoreBar(result);
    }, 300);
  }

  /* ---------- SCORE ORB ---------- */
  function buildScoreOrb(result) {
    const circumference = 2 * Math.PI * 88;
    const el = createElement('div', 'result-card score-orb-wrap');
    el.innerHTML = `
      <div class="score-orb">
        <svg class="orb-ring" viewBox="0 0 200 200">
          <defs>
            <linearGradient id="orbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#00f0ff"/>
              <stop offset="100%" stop-color="#34d399"/>
            </linearGradient>
          </defs>
          <circle class="orb-track" cx="100" cy="100" r="88"/>
          <circle class="orb-progress" cx="100" cy="100" r="88" id="orbProgress"
            style="stroke-dasharray:${circumference};stroke-dashoffset:${circumference}"/>
        </svg>
        <div class="orb-content">
          <span class="orb-value" id="orbValue">0</span>
          <span class="orb-unit">%</span>
          <span class="orb-label">Overall Score</span>
        </div>
        <div class="orb-glow"></div>
        <div class="orb-pulse"></div>
      </div>
      <div class="orb-meta">
        <div class="orb-meta-item">
          <span class="orb-meta-val">${result.matchPercentage}%</span>
          <span class="orb-meta-label">Skill Match</span>
        </div>
        <div class="orb-meta-item">
          <span class="orb-meta-val">${result.totalResumeSkills}</span>
          <span class="orb-meta-label">Your Skills</span>
        </div>
        <div class="orb-meta-item">
          <span class="orb-meta-val">${result.totalJobSkills}</span>
          <span class="orb-meta-label">Required</span>
        </div>
      </div>`;
    return el;
  }

  function animateOrb(result) {
    const circumference = 2 * Math.PI * 88;
    const progEl = document.getElementById('orbProgress');
    const valEl  = document.getElementById('orbValue');
    if (!progEl || !valEl) return;
    const offset = circumference - (circumference * result.overallScore / 100);
    progEl.style.strokeDashoffset = offset;
    countUp(valEl, 0, result.overallScore, 1400);
  }

  /* ---------- RESULT SUMMARY CARD ---------- */
  function buildResultCard(result) {
    const el = createElement('div', 'result-card summary-card');
    el.innerHTML = `
      <div class="card-inner">
        <div class="card-face card-front">
          <div class="card-header">
            <div class="avatar">📋</div>
            <div>
              <h3>Analysis Summary</h3>
              <span class="role">Resume vs Job Description</span>
            </div>
          </div>
          <div class="card-stats">
            <div class="stat">
              <span class="stat-num accent-green">${result.matchedSkills.length}</span>
              <span class="stat-label">Matched</span>
            </div>
            <div class="stat">
              <span class="stat-num accent-orange">${result.missingSkills.length}</span>
              <span class="stat-label">Missing</span>
            </div>
            <div class="stat">
              <span class="stat-num">${result.extraSkills.length}</span>
              <span class="stat-label">Extra</span>
            </div>
          </div>
          <div class="card-exp">
            <div class="exp-row">
              <span class="exp-label">Your Experience</span>
              <span class="exp-val">${result.resumeExperience || '—'} yrs</span>
            </div>
            <div class="exp-row">
              <span class="exp-label">Required</span>
              <span class="exp-val">${result.jobExperience || '—'} yrs</span>
            </div>
          </div>
          <div class="card-score-bar">
            <div class="score-fill" id="mainScoreFill" style="--score:0%"></div>
            <span class="score-label">${result.matchPercentage}% Skill Match</span>
          </div>
        </div>
      </div>`;
    return el;
  }

  function animateScoreBar(result) {
    const fill = document.getElementById('mainScoreFill');
    if (fill) fill.style.setProperty('--score', result.matchPercentage + '%');
  }

  /* ---------- MATCHED SKILLS ---------- */
  function buildMatchedSkills(result) {
    const el = createElement('div', 'result-card skills-panel matched-skills-panel');
    el.innerHTML = `
      <div class="panel-glow"></div>
      <div class="panel-header">
        <span class="panel-icon">✅</span>
        <div>
          <h3>Matched Skills</h3>
          <span class="company">${result.matchedSkills.length} skills found in your resume</span>
        </div>
      </div>
      <div class="panel-tags">
        ${result.matchedSkills.map(s => `<span class="p-tag matched-tag">${capitalize(s)}</span>`).join('')}
      </div>
      ${result.extraSkills.length > 0 ? `
        <div class="extra-section">
          <span class="extra-label">Extra skills not in job listing:</span>
          <div class="panel-tags">
            ${result.extraSkills.map(s => `<span class="p-tag extra-tag">${capitalize(s)}</span>`).join('')}
          </div>
        </div>
      ` : ''}`;
    return el;
  }

  /* ---------- SKILL BREAKDOWN CHART ---------- */
  function buildChart(result) {
    const topSkills = result.skillBreakdown.slice(0, 8);
    const el = createElement('div', 'result-card chart-panel');
    el.innerHTML = `
      <div class="panel-glow"></div>
      <h3 class="chart-title">Skill Match Breakdown</h3>
      <div class="bar-chart" id="barChart">
        ${topSkills.map(s => `
          <div class="bar-row">
            <span class="bar-label">${capitalize(s.skill)}</span>
            <div class="bar-track"><div class="bar-fill ${s.matched ? '' : 'bar-missing'}" data-value="${s.score}"></div></div>
            <span class="bar-val ${s.matched ? '' : 'bar-val-missing'}">${s.score}%</span>
          </div>
        `).join('')}
      </div>`;
    return el;
  }

  function animateBars() {
    document.querySelectorAll('.bar-fill').forEach((bar, i) => {
      setTimeout(() => { bar.style.width = bar.dataset.value + '%'; }, 120 * i);
    });
  }

  /* ---------- MISSING SKILLS PANEL ---------- */
  function buildMissingPanel(result) {
    const el = createElement('div', 'result-card skills-panel missing-panel');
    el.innerHTML = `
      <div class="panel-glow"></div>
      <div class="panel-header">
        <span class="panel-icon">⚠️</span>
        <div>
          <h3>Missing Skills</h3>
          <span class="company">${result.missingSkills.length} gaps identified</span>
        </div>
      </div>
      <p class="panel-desc">These skills are required by the job but weren't found in your resume:</p>
      <div class="panel-tags">
        ${result.missingSkills.map(s => `<span class="p-tag missing-tag">${capitalize(s)}</span>`).join('')}
      </div>`;
    return el;
  }

  /* ---------- SUGGESTIONS PANEL ---------- */
  function buildSuggestionsPanel(result) {
    const el = createElement('div', 'result-card suggestions-panel');
    el.innerHTML = `
      <div class="panel-glow"></div>
      <div class="panel-header">
        <span class="panel-icon">💡</span>
        <div>
          <h3>Improvement Suggestions</h3>
          <span class="company">Actions to boost your match</span>
        </div>
      </div>
      <ul class="suggestion-list">
        ${result.suggestions.map(s => `<li>${s}</li>`).join('')}
      </ul>`;
    return el;
  }

  /* ===== NAV BUTTONS ===== */
  btnNewAnalysis.addEventListener('click', () => {
    worldEl.innerHTML = '';
    worldEl.classList.add('hidden');
    actionBar.classList.add('hidden');
    inputModal.classList.remove('closed');
    inputModal.classList.add('open');
  });

  /* ===== HELPERS ===== */
  function createElement(tag, className, attrs = {}) {
    const el = document.createElement(tag);
    el.className = className;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function capitalize(str) {
    if (str.length <= 3 && str === str.toUpperCase()) return str;
    return str.split(/[\s-]+/).map(w => {
      if (['js', 'css', 'api', 'ci/cd', 'mlops'].includes(w.toLowerCase())) return w.toUpperCase();
      if (w.includes('.')) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
  }

  function countUp(el, from, to, duration) {
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(from + (to - from) * eased);
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

})();
