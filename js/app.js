const App = {
  state: Storage.load(),
  manifest: null,
  activeSession: null,
  timerInterval: null,

  async init() {
    this.bindGlobalEvents();
    try {
      this.manifest = await QuestionLoader.getManifest();
    } catch (e) {
      document.getElementById("main-content").innerHTML =
        `<div class="card"><h2>Could not load question bank</h2><p>Make sure you are running this via a local web server or GitHub Pages (not directly as file://).</p></div>`;
      return;
    }
    try {
      this.navigate("dashboard");
    } catch (err) {
      document.getElementById("main-content").innerHTML =
        `<div class="card"><h2>Display Error</h2><p>${err.message}</p><p style="margin-top:8px;color:var(--text-muted);">Try a hard refresh (Ctrl+Shift+R / Cmd+Shift+R).</p></div>`;
    }
  },

  bindGlobalEvents() {
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.addEventListener("click", () => this.navigate(btn.dataset.view));
    });
    document.getElementById("btn-export-progress").addEventListener("click", () => Storage.exportJSON());
    document.getElementById("input-import-progress").addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;
      Storage.importJSON(file, ok => {
        if (ok) {
          this.state = Storage.load();
          alert("Progress imported successfully!");
          this.navigate("dashboard");
        } else {
          alert("Invalid JSON backup file.");
        }
      });
    });
    document.getElementById("utility-modal-close").addEventListener("click", () => {
      document.getElementById("utility-modal").classList.add("hidden");
    });
    document.getElementById("nav-drawer-close").addEventListener("click", () => {
      document.getElementById("nav-drawer").classList.add("hidden");
    });
  },

  clearTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  },

  setRunnerMode(on) {
    document.getElementById("sidebar").classList.toggle("hidden", on);
    document.getElementById("main-content").classList.toggle("runner-mode", on);
  },

  navigate(view, params = {}) {
    this.clearTimer();
    this.state = Storage.load();
    this.setRunnerMode(false);
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === view));

    if (view === "dashboard") this.renderDashboard();
    else if (view === "full-test-intro") this.renderFullTestIntro();
    else if (view === "drill-builder") this.renderDrillBuilder(params);
    else if (view === "history") this.renderHistory();
    else if (view === "report") this.renderReport(params.session);
  },

  renderDashboard() {
    const latest = (this.state.completed_sessions || []).find(s => s.mode === "full_exam") || null;
    const totalScore = latest ? latest.total_score : "—";
    const rwScore = latest ? latest.rw_scaled_score : "—";
    const mathScore = latest ? latest.math_scaled_score : "—";
    const selIndex = latest ? latest.selection_index : "—";

    const rwDomains = this.manifest.domains.filter(d => d.section === "RW");
    const mathDomains = this.manifest.domains.filter(d => d.section === "Math");

    const domainRowHtml = d => {
      const stats = this.state.domain_accuracy[d.name] || { attempted: 0, correct: 0 };
      const pct = stats.attempted ? Math.round((stats.correct / stats.attempted) * 100) : null;
      let fillClass = "fill-gray";
      let btnLabel = "Practice";
      if (pct !== null) {
        if (pct >= 80) fillClass = "fill-green";
        else if (pct >= 60) fillClass = "fill-amber";
        else { fillClass = "fill-red"; btnLabel = "Drill Area"; }
      }
      return `
        <div class="domain-row">
          <div class="domain-name">${d.name}</div>
          <div class="progress-track"><div class="progress-fill ${fillClass}" style="width:${pct ?? 0}%"></div></div>
          <div class="domain-pct">${pct !== null ? pct + "%" : "—"}</div>
          <button class="btn ${pct !== null && pct < 60 ? "btn-danger" : "btn-outline"} btn-sm" data-quick-domain="${d.name}" data-quick-sec="${d.section}">${btnLabel}</button>
        </div>
      `;
    };

    const main = document.getElementById("main-content");
    main.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Welcome back!</h1>
          <p>Track your Digital PSAT/NMSQT progress and launch adaptive tests or targeted drills.</p>
        </div>
      </div>

      <div class="metrics-grid">
        <div class="card">
          <div class="metric-label">Total Score</div>
          <div class="metric-value">${totalScore} <span>/ 1520</span></div>
          <span class="pill">${latest ? "Latest Full Test" : "No full test yet"}</span>
        </div>
        <div class="card">
          <div class="metric-label">Reading &amp; Writing</div>
          <div class="metric-value blue">${rwScore} <span>/ 760</span></div>
          <span class="pill pill-green">54 Questions</span>
        </div>
        <div class="card">
          <div class="metric-label">Math</div>
          <div class="metric-value">${mathScore} <span>/ 760</span></div>
          <span class="pill pill-amber">44 Questions</span>
        </div>
        <div class="card">
          <div class="metric-label">Selection Index</div>
          <div class="metric-value purple">${selIndex} <span>/ 228</span></div>
          <span class="pill">National Merit Tracker</span>
        </div>
      </div>

      <div class="two-col-grid">
        <div class="card">
          <div class="card-title-row">
            <h2>Full Adaptive Practice Test</h2>
            <button id="btn-launch-full" class="btn btn-navy btn-sm">Start Test</button>
          </div>
          <p style="color:var(--text-muted);font-size:0.9rem;margin-bottom:12px;">
            Simulates the official Digital PSAT/NMSQT format: Reading &amp; Writing Modules 1 &amp; 2, a 10-minute intermission, and Math Modules 1 &amp; 2 with adaptive routing.
          </p>
          <p style="font-size:0.82rem;color:var(--text-muted);">
            Completed sessions: <strong>${(this.state.completed_sessions || []).length}</strong> &bull;
            Seen questions: <strong>${(this.state.seen_question_ids || []).length}</strong> &bull;
            Missed queued: <strong>${(this.state.missed_question_ids || []).length}</strong>
          </p>
        </div>

        <div class="card">
          <h2>Custom Practice Area Selector</h2>
          <p style="color:var(--text-muted);font-size:0.84rem;margin-top:2px;">Choose any section, domain, difficulty, and length.</p>
          <div class="checkbox-row">
            <label class="check-label"><input type="checkbox" id="dash-sec-rw" checked /> Reading &amp; Writing</label>
            <label class="check-label"><input type="checkbox" id="dash-sec-math" checked /> Math</label>
          </div>
          <div class="selector-row">
            <select id="dash-domain-select" class="form-select" style="flex:1;">
              <option value="ALL">All Domains</option>
              ${this.manifest.domains.map(d => `<option value="${d.name}">${d.name} (${d.section})</option>`).join("")}
            </select>
            <select id="dash-mode-select" class="form-select">
              <option value="tutor">Tutor Mode (Instant Explanations)</option>
              <option value="timed">Quiz Mode (End Review)</option>
            </select>
          </div>
          <div class="diff-pills" style="margin-bottom:14px;">
            <button class="diff-btn active" data-diff="easy">Easy</button>
            <button class="diff-btn active" data-diff="medium">Medium</button>
            <button class="diff-btn active" data-diff="hard">Hard</button>
            <div class="slider-wrap">
              <input type="range" id="dash-q-count" min="3" max="15" value="6" />
              <span id="dash-q-count-label">6 Questions</span>
            </div>
          </div>
          <button id="btn-launch-custom" class="btn btn-primary btn-block">Launch Custom Drill</button>
        </div>
      </div>

      <div class="card">
        <h2>Content Domain Breakdown &amp; Accuracy</h2>
        <div class="domains-grid">
          <div class="domain-group">
            <h3>Reading &amp; Writing</h3>
            ${rwDomains.map(domainRowHtml).join("")}
          </div>
          <div class="domain-group">
            <h3>Math</h3>
            ${mathDomains.map(domainRowHtml).join("")}
          </div>
        </div>
      </div>
    `;

    const slider = document.getElementById("dash-q-count");
    slider.addEventListener("input", () => {
      document.getElementById("dash-q-count-label").textContent = `${slider.value} Questions`;
    });

    main.querySelectorAll(".diff-btn").forEach(btn => {
      btn.addEventListener("click", () => btn.classList.toggle("active"));
    });

    document.getElementById("btn-launch-full").addEventListener("click", () => this.navigate("full-test-intro"));

    document.getElementById("btn-launch-custom").addEventListener("click", async () => {
      const sections = [];
      if (document.getElementById("dash-sec-rw").checked) sections.push("RW");
      if (document.getElementById("dash-sec-math").checked) sections.push("Math");
      const domVal = document.getElementById("dash-domain-select").value;
      const domains = domVal === "ALL" ? [] : [domVal];
      const difficulties = [...main.querySelectorAll(".diff-btn.active")].map(b => b.dataset.diff);
      const count = Number(slider.value);
      const mode = document.getElementById("dash-mode-select").value;
      const qs = await QuestionLoader.loadFiltered({ sections, domains, difficulties, count });
      if (!qs.length) return alert("No questions matched those filters. Try selecting more options.");
      this.startDrillSession(qs, mode, domVal === "ALL" ? "Custom Practice Drill" : domVal);
    });

    main.querySelectorAll("[data-quick-domain]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const domain = btn.dataset.quickDomain;
        const qs = await QuestionLoader.loadFiltered({ domains: [domain], count: 10 });
        if (!qs.length) return alert("No questions in this domain yet.");
        this.startDrillSession(qs, "tutor", domain);
      });
    });
  },

  renderFullTestIntro() {
    document.getElementById("main-content").innerHTML = `
      <div class="page-header"><h1>Full Adaptive Practice Test</h1></div>
      <div class="card" style="max-width:720px;">
        <h2 style="margin-bottom:10px;">Test Format Overview</h2>
        <p style="color:var(--text-muted);font-size:0.92rem;margin-bottom:16px;">
          This simulation mirrors the Digital PSAT/NMSQT workflow using the questions currently in your repository bank:
        </p>
        <ul style="margin-left:20px;margin-bottom:18px;font-size:0.92rem;line-height:1.8;">
          <li><strong>Reading &amp; Writing Module 1</strong> &rarr; Adaptive Routing &rarr; <strong>Module 2</strong></li>
          <li><strong>10-Minute Break</strong> (can be skipped anytime)</li>
          <li><strong>Math Module 1</strong> &rarr; Adaptive Routing &rarr; <strong>Module 2</strong> (includes built-in calculator &amp; reference sheet)</li>
        </ul>
        <button id="btn-begin-exam" class="btn btn-navy">Begin Reading &amp; Writing Module 1</button>
      </div>
    `;
    document.getElementById("btn-begin-exam").addEventListener("click", () => this.startFullExam());
  },

  renderDrillBuilder(params = {}) {
    const main = document.getElementById("main-content");
    main.innerHTML = `
      <div class="page-header"><h1>Practice Drill Builder</h1><p>Filter by section, domain, difficulty, or previously missed items.</p></div>
      <div class="card" style="max-width:780px;">
        <div class="checkbox-row">
          <label class="check-label"><input type="checkbox" id="db-rw" checked /> Reading &amp; Writing</label>
          <label class="check-label"><input type="checkbox" id="db-math" checked /> Math</label>
          <label class="check-label"><input type="checkbox" id="db-missed" /> Missed Only (${(this.state.missed_question_ids || []).length})</label>
          <label class="check-label"><input type="checkbox" id="db-repeats" /> Allow Previously Seen Questions</label>
        </div>
        <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">
          Seen so far: <strong>${(this.state.seen_question_ids || []).length}</strong> questions. Unseen questions are automatically prioritized unless repeats are allowed.
          <button type="button" id="db-reset-seen" class="btn btn-outline btn-sm" style="margin-left:8px;">Reset Seen History</button>
        </p>
        <div style="margin:12px 0;">
          <label style="font-size:0.84rem;font-weight:600;display:block;margin-bottom:6px;">Select Specific Domains (leave unchecked for all):</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            ${this.manifest.domains.map(d => `
              <label class="check-label"><input type="checkbox" class="db-domain-chk" value="${d.name}" /> ${d.name} (${d.section})</label>
            `).join("")}
          </div>
        </div>
        <div class="selector-row" style="margin-top:16px;">
          <select id="db-mode" class="form-select">
            <option value="tutor">Tutor Mode (Instant Feedback)</option>
            <option value="timed">Timed Quiz Mode (End Review)</option>
          </select>
          <select id="db-count" class="form-select">
            <option value="5">5 Questions</option>
            <option value="10" selected>10 Questions</option>
            <option value="15">15 Questions</option>
            <option value="25">25 Questions</option>
          </select>
          <button id="db-start" class="btn btn-primary">Start Drill</button>
        </div>
      </div>
    `;
    document.getElementById("db-start").addEventListener("click", async () => {
      const sections = [];
      if (document.getElementById("db-rw").checked) sections.push("RW");
      if (document.getElementById("db-math").checked) sections.push("Math");
      const domains = [...main.querySelectorAll(".db-domain-chk:checked")].map(c => c.value);
      const missedOnly = document.getElementById("db-missed").checked;
      const allowRepeats = document.getElementById("db-repeats").checked;
      const count = Number(document.getElementById("db-count").value);
      const mode = document.getElementById("db-mode").value;
      const qs = await QuestionLoader.loadFiltered({ sections, domains, count, missedOnly, allowRepeats });
      if (!qs.length) return alert("No questions found for that filter.");
      this.startDrillSession(qs, mode, domains.length === 1 ? domains[0] : "Custom Drill");
    });
    document.getElementById("db-reset-seen").addEventListener("click", () => {
      if (confirm("Reset your seen-question history so all questions are treated as new again?")) {
        Storage.resetSeenQuestions();
        this.navigate("drill-builder");
      }
    });
  },

  async startFullExam() {
    const all = await QuestionLoader.loadAllQuestions();
    const seenIds = Storage.load().seen_question_ids || [];
    const prioritize = (pool) => typeof QuestionLoader.prioritizeUnseen === "function"
      ? QuestionLoader.prioritizeUnseen(pool, seenIds)
      : pool.sort(() => Math.random() - 0.5);
    const rwAll = prioritize(all.filter(q => q.section === "RW")).slice(0, 54);
    const mathAll = prioritize(all.filter(q => q.section === "Math")).slice(0, 44);

    const splitHalf = arr => {
      const mid = Math.ceil(arr.length / 2);
      return [arr.slice(0, mid), arr.slice(mid)];
    };
    const [rwM1, rwM2] = splitHalf(rwAll);
    const [mathM1, mathM2] = splitHalf(mathAll);

    this.activeSession = {
      type: "full_exam",
      stage: "rw_m1",
      modules: { rw_m1: rwM1, rw_m2: rwM2, math_m1: mathM1, math_m2: mathM2 },
      rwTrack: "hard",
      mathTrack: "hard",
      answers: {},
      eliminated: {},
      flagged: {},
      currentIndex: 0,
      timeLeftSec: 32 * 60,
      tutorMode: false
    };
    this.renderRunner();
    this.startTimer();
  },

  startDrillSession(questions, mode, title) {
    this.activeSession = {
      type: "drill",
      title,
      stage: "drill",
      questions,
      answers: {},
      eliminated: {},
      flagged: {},
      revealed: {},
      currentIndex: 0,
      timeLeftSec: questions.length * 90,
      tutorMode: mode === "tutor"
    };
    this.renderRunner();
    if (mode === "timed") this.startTimer();
  },

  getCurrentQuestions() {
    if (this.activeSession.type === "drill") return this.activeSession.questions;
    return this.activeSession.modules[this.activeSession.stage] || [];
  },

  startTimer() {
    this.clearTimer();
    this.timerInterval = setInterval(() => {
      if (!this.activeSession) return;
      this.activeSession.timeLeftSec -= 1;
      const el = document.getElementById("runner-timer");
      if (el) {
        const m = Math.max(0, Math.floor(this.activeSession.timeLeftSec / 60));
        const s = Math.max(0, this.activeSession.timeLeftSec % 60);
        el.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
        el.classList.toggle("warning", this.activeSession.timeLeftSec <= 300);
      }
      if (this.activeSession.timeLeftSec <= 0) {
        this.clearTimer();
        this.submitCurrentStage();
      }
    }, 1000);
  },

  renderRunner() {
    this.setRunnerMode(true);
    const sess = this.activeSession;
    const qs = this.getCurrentQuestions();
    const q = qs[sess.currentIndex];
    if (!q) return this.submitCurrentStage();

    if (!sess.answers) sess.answers = {};
    if (!sess.eliminated) sess.eliminated = {};
    if (!sess.flagged) sess.flagged = {};
    if (!sess.revealed) sess.revealed = {};

    const isMath = q.section === "Math";
    const userAns = sess.answers[q.id]?.user_input ?? "";
    const isRevealed = Boolean(sess.tutorMode && sess.revealed[q.id]);
    const isFlagged = Boolean(sess.flagged[q.id]);
    const elimSet = Array.isArray(sess.eliminated[q.id]) ? sess.eliminated[q.id] : [];

    const m = Math.max(0, Math.floor(sess.timeLeftSec / 60));
    const s = Math.max(0, sess.timeLeftSec % 60);

    const stageLabels = {
      rw_m1: "Section 1, Module 1: Reading & Writing",
      rw_m2: "Section 1, Module 2: Reading & Writing",
      math_m1: "Section 2, Module 1: Math",
      math_m2: "Section 2, Module 2: Math",
      drill: sess.title || "Practice Drill"
    };

    const hasLeftPane = Boolean(q.passage);
    const main = document.getElementById("main-content");
    main.innerHTML = `
      <div class="runner-shell">
        <header class="runner-header">
          <div class="runner-title">${stageLabels[sess.stage]}</div>
          <div id="runner-timer" class="runner-timer">${sess.tutorMode ? "Tutor Mode" : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`}</div>
          <div class="runner-tools">
            ${isMath ? `<button id="btn-calc" class="btn btn-outline btn-sm">Calculator</button><button id="btn-ref" class="btn btn-outline btn-sm">Reference</button>` : `<button id="btn-highlight" class="btn btn-outline btn-sm">Highlight</button>`}
            <button id="btn-exit-runner" class="btn btn-outline btn-sm">Exit</button>
          </div>
        </header>

        <div class="runner-body ${hasLeftPane ? "" : "single-col"}">
          ${hasLeftPane ? `<div class="pane pane-left"><div id="passage-box" class="passage-text">${q.passage}</div></div>` : ""}
          <div class="pane">
            <div class="q-meta">
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="q-badge">${sess.currentIndex + 1}</span>
                <span style="font-size:0.78rem;color:var(--text-muted);">${q.domain} &bull; ${q.difficulty.toUpperCase()}</span>
              </div>
              <button id="btn-flag" class="btn ${isFlagged ? "btn-danger" : "btn-outline"} btn-sm">${isFlagged ? "Flagged" : "Mark for Review"}</button>
            </div>
            <div class="q-prompt">${q.prompt}</div>

            ${q.question_type === "mcq" ? `
              <div class="choices-list">
                ${q.choices.map(c => {
                  const isSel = userAns === c.id;
                  const isElim = elimSet.includes(c.id);
                  let stateClass = "";
                  if (isRevealed) {
                    if (c.id === q.correct_answer) stateClass = "correct";
                    else if (isSel) stateClass = "incorrect";
                  }
                  return `
                    <div class="choice-row">
                      <button type="button" class="choice-btn ${isSel ? "selected" : ""} ${isElim ? "eliminated" : ""} ${stateClass}" data-choice="${c.id}">
                        <span class="choice-letter">${c.id}</span>
                        <span>${c.text}</span>
                      </button>
                      <button type="button" class="elim-btn ${isElim ? "active" : ""}" data-elim="${c.id}" title="Cross out choice">✕</button>
                    </div>
                  `;
                }).join("")}
              </div>
            ` : `
              <div>
                <label style="display:block;font-size:0.84rem;color:var(--text-muted);margin-bottom:6px;">Enter your answer (integer, decimal, or fraction like 3/4):</label>
                <input id="spr-field" class="spr-input" type="text" value="${userAns}" placeholder="Type answer..." />
              </div>
            `}

            ${sess.tutorMode && !isRevealed ? `<button type="button" id="btn-check-answer" class="btn btn-primary" style="margin-top:16px;">Check Answer &amp; Explanation</button>` : ""}

            ${isRevealed ? `
              <div id="explanation-box" class="explanation-box">
                <h4>${AdaptiveEngine.checkAnswer(q, userAns) ? "✅ Correct!" : `❌ Incorrect — Correct Answer: ${q.correct_answer}`}</h4>
                <p><strong>Concept:</strong> ${q.concept_title}</p>
                <p>${q.explanation}</p>
                ${q.distractor_notes ? `<ul class="distractor-list">${Object.entries(q.distractor_notes).map(([k,v]) => `<li><strong>${k}:</strong> ${v}</li>`).join("")}</ul>` : ""}
              </div>
            ` : ""}
          </div>
        </div>

        <footer class="runner-footer">
          <div style="font-size:0.85rem;color:var(--text-muted);">Question ${sess.currentIndex + 1} of ${qs.length}</div>
          <button id="btn-open-nav" class="btn btn-outline btn-sm">Question Navigator ▲</button>
          <div style="display:flex;gap:8px;">
            <button id="btn-prev" class="btn btn-outline" ${sess.currentIndex === 0 ? "disabled" : ""}>Back</button>
            ${sess.currentIndex === qs.length - 1
              ? `<button id="btn-submit-stage" class="btn btn-primary">${sess.type === "drill" ? "Finish Drill" : "Submit Module"}</button>`
              : `<button id="btn-next" class="btn btn-navy">Next</button>`}
          </div>
        </footer>
      </div>
    `;

    // Bind runner interactions (delegated on runner shell for reliability)
    const runnerShell = main.querySelector(".runner-shell");
    runnerShell.addEventListener("click", e => {
      const choiceBtn = e.target.closest("[data-choice]");
      if (choiceBtn) {
        sess.answers[q.id] = { user_input: choiceBtn.dataset.choice };
        this.renderRunner();
        return;
      }
      const elimBtn = e.target.closest("[data-elim]");
      if (elimBtn) {
        const list = Array.isArray(sess.eliminated[q.id]) ? sess.eliminated[q.id] : [];
        const id = elimBtn.dataset.elim;
        sess.eliminated[q.id] = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
        this.renderRunner();
        return;
      }
      const checkBtn = e.target.closest("#btn-check-answer");
      if (checkBtn) {
        sess.revealed[q.id] = true;
        this.renderRunner();
        document.getElementById("explanation-box")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }
    });
    const spr = document.getElementById("spr-field");
    if (spr) {
      spr.addEventListener("input", () => {
        sess.answers[q.id] = { user_input: spr.value };
      });
    }
    document.getElementById("btn-flag").addEventListener("click", () => {
      sess.flagged[q.id] = !sess.flagged[q.id];
      this.renderRunner();
    });
    document.getElementById("btn-prev")?.addEventListener("click", () => {
      if (sess.currentIndex > 0) { sess.currentIndex -= 1; this.renderRunner(); }
    });
    document.getElementById("btn-next")?.addEventListener("click", () => {
      if (sess.currentIndex < qs.length - 1) { sess.currentIndex += 1; this.renderRunner(); }
    });
    document.getElementById("btn-submit-stage")?.addEventListener("click", () => this.submitCurrentStage());
    document.getElementById("btn-exit-runner").addEventListener("click", () => {
      if (confirm("Exit this session? Unfinished progress will not be saved.")) this.navigate("dashboard");
    });
    document.getElementById("btn-highlight")?.addEventListener("click", () => {
      document.getElementById("passage-box")?.classList.toggle("highlight-mode");
    });
    document.getElementById("btn-calc")?.addEventListener("click", () => this.openCalculator());
    document.getElementById("btn-ref")?.addEventListener("click", () => this.openReferenceSheet());
    document.getElementById("btn-open-nav").addEventListener("click", () => this.openNavigator(qs));
  },

  openNavigator(qs) {
    const grid = document.getElementById("nav-grid");
    grid.innerHTML = qs.map((q, idx) => {
      const ans = Boolean(this.activeSession.answers[q.id]?.user_input);
      const flg = Boolean(this.activeSession.flagged[q.id]);
      const cur = idx === this.activeSession.currentIndex;
      return `<button class="nav-cell ${ans ? "answered" : ""} ${flg ? "flagged" : ""} ${cur ? "current" : ""}" data-jump="${idx}">${idx + 1}</button>`;
    }).join("");
    grid.querySelectorAll("[data-jump]").forEach(btn => {
      btn.addEventListener("click", () => {
        this.activeSession.currentIndex = Number(btn.dataset.jump);
        document.getElementById("nav-drawer").classList.add("hidden");
        this.renderRunner();
      });
    });
    document.getElementById("nav-drawer").classList.remove("hidden");
  },

  openCalculator() {
    document.getElementById("utility-modal-title").textContent = "Basic Calculator";
    document.getElementById("utility-modal-body").innerHTML = `
      <input id="calc-disp" class="calc-display" type="text" readonly value="" placeholder="0" />
      <div class="calc-grid">
        ${["7","8","9","/","4","5","6","*","1","2","3","-","0",".","=","+","C","(",")","DEL"].map(k => `<button class="calc-btn" data-k="${k}">${k}</button>`).join("")}
      </div>
    `;
    const disp = document.getElementById("calc-disp");
    document.querySelectorAll("[data-k]").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.k;
        if (k === "C") disp.value = "";
        else if (k === "DEL") disp.value = disp.value.slice(0, -1);
        else if (k === "=") {
          try { disp.value = Function('"use strict";return (' + disp.value + ')')(); }
          catch { disp.value = "Error"; }
        } else disp.value += k;
      });
    });
    document.getElementById("utility-modal").classList.remove("hidden");
  },

  openReferenceSheet() {
    document.getElementById("utility-modal-title").textContent = "Math Reference Sheet";
    document.getElementById("utility-modal-body").innerHTML = `
      <div class="ref-list">
        <p><strong>Circle:</strong> A = πr² &nbsp;|&nbsp; C = 2πr</p>
        <p><strong>Rectangle:</strong> A = lw</p>
        <p><strong>Triangle:</strong> A = ½bh &nbsp;|&nbsp; Pythagorean: a² + b² = c²</p>
        <p><strong>Special Right Triangles:</strong> 30°-60°-90° (x, x√3, 2x) &nbsp;|&nbsp; 45°-45°-90° (s, s, s√2)</p>
        <p><strong>Rectangular Prism:</strong> V = lwh &nbsp;|&nbsp; <strong>Cylinder:</strong> V = πr²h</p>
        <p><strong>Sphere:</strong> V = (4/3)πr³ &nbsp;|&nbsp; <strong>Cone:</strong> V = (1/3)πr²h</p>
      </div>
    `;
    document.getElementById("utility-modal").classList.remove("hidden");
  },

  submitCurrentStage() {
    const sess = this.activeSession;
    this.clearTimer();

    if (sess.type === "drill") {
      return this.finalizeSession(sess.questions, "drill", sess.title);
    }

    if (sess.stage === "rw_m1") {
      sess.rwTrack = AdaptiveEngine.routeModule2Track(sess.modules.rw_m1, sess.answers);
      sess.stage = "rw_m2";
      sess.currentIndex = 0;
      sess.timeLeftSec = 32 * 60;
      this.renderRunner();
      this.startTimer();
    } else if (sess.stage === "rw_m2") {
      this.renderBreakScreen();
    } else if (sess.stage === "math_m1") {
      sess.mathTrack = AdaptiveEngine.routeModule2Track(sess.modules.math_m1, sess.answers);
      sess.stage = "math_m2";
      sess.currentIndex = 0;
      sess.timeLeftSec = 35 * 60;
      this.renderRunner();
      this.startTimer();
    } else {
      const allQs = [...sess.modules.rw_m1, ...sess.modules.rw_m2, ...sess.modules.math_m1, ...sess.modules.math_m2];
      this.finalizeSession(allQs, "full_exam", "Full Adaptive PSAT");
    }
  },

  renderBreakScreen() {
    this.setRunnerMode(true);
    let secs = 10 * 60;
    const main = document.getElementById("main-content");
    main.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;background:var(--navy);color:#fff;padding:24px;">
        <div style="text-align:center;max-width:460px;">
          <h1 style="margin-bottom:10px;">10-Minute Break</h1>
          <p style="color:#cbd5e1;margin-bottom:20px;">You have finished Reading &amp; Writing. Next up: Section 2 (Math).</p>
          <div id="break-timer" style="font-size:3rem;font-weight:800;margin-bottom:24px;">10:00</div>
          <button id="btn-skip-break" class="btn btn-primary">Start Math Module 1</button>
        </div>
      </div>
    `;
    const goMath = () => {
      this.clearTimer();
      this.activeSession.stage = "math_m1";
      this.activeSession.currentIndex = 0;
      this.activeSession.timeLeftSec = 35 * 60;
      this.renderRunner();
      this.startTimer();
    };
    this.timerInterval = setInterval(() => {
      secs -= 1;
      const el = document.getElementById("break-timer");
      if (el) el.textContent = `${String(Math.floor(secs/60)).padStart(2,"0")}:${String(secs%60).padStart(2,"0")}`;
      if (secs <= 0) goMath();
    }, 1000);
    document.getElementById("btn-skip-break").addEventListener("click", goMath);
  },

  finalizeSession(questions, mode, title) {
    const sess = this.activeSession;
    const results = questions.map(q => {
      const user_input = sess.answers[q.id]?.user_input ?? "";
      return {
        id: q.id,
        section: q.section,
        domain: q.domain,
        prompt: q.prompt,
        user_input,
        correct_answer: q.correct_answer,
        is_correct: AdaptiveEngine.checkAnswer(q, user_input),
        concept_title: q.concept_title,
        explanation: q.explanation
      };
    });

    const rwQs = questions.filter(q => q.section === "RW");
    const mathQs = questions.filter(q => q.section === "Math");
    const rwScore = AdaptiveEngine.scaleSectionScore(rwQs, sess.answers, sess.rwTrack || "hard");
    const mathScore = AdaptiveEngine.scaleSectionScore(mathQs, sess.answers, sess.mathTrack || "hard");
    const correctCount = results.filter(r => r.is_correct).length;

    const record = {
      session_id: "sess-" + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      mode,
      title,
      total_questions: results.length,
      correct_count: correctCount,
      accuracy_pct: results.length ? Math.round((correctCount / results.length) * 100) : 0,
      rw_scaled_score: rwScore,
      math_scaled_score: mathScore,
      total_score: rwScore + mathScore,
      selection_index: AdaptiveEngine.selectionIndex(rwScore, mathScore),
      results
    };

    Storage.recordSession(record, results);
    this.activeSession = null;
    this.navigate("report", { session: record });
  },

  renderReport(session) {
    if (!session) return this.navigate("dashboard");
    document.getElementById("main-content").innerHTML = `
      <div class="page-header">
        <div>
          <h1>Session Score Report</h1>
          <p>${session.title} &bull; ${session.date}</p>
        </div>
        <button class="btn btn-primary" id="btn-back-dash">Back to Dashboard</button>
      </div>
      <div class="metrics-grid">
        <div class="card"><div class="metric-label">Accuracy</div><div class="metric-value">${session.accuracy_pct}%</div><span class="pill">${session.correct_count} / ${session.total_questions} Correct</span></div>
        ${session.mode === "full_exam" ? `
          <div class="card"><div class="metric-label">Composite Score</div><div class="metric-value blue">${session.total_score}</div><span class="pill">/ 1520</span></div>
          <div class="card"><div class="metric-label">R&amp;W / Math</div><div class="metric-value" style="font-size:1.45rem;">${session.rw_scaled_score} / ${session.math_scaled_score}</div></div>
          <div class="card"><div class="metric-label">Selection Index</div><div class="metric-value purple">${session.selection_index}</div><span class="pill">/ 228</span></div>
        ` : ""}
      </div>
      <h2 style="margin-bottom:12px;">Question-by-Question Review &amp; Explanations</h2>
      ${session.results.map((r, i) => `
        <div class="review-item">
          <div class="review-header">
            <strong>Q${i + 1}: ${r.domain}</strong>
            <span class="pill ${r.is_correct ? "pill-green" : "pill-red"}">${r.is_correct ? "Correct" : "Incorrect"}</span>
          </div>
          <p style="font-size:0.92rem;margin-bottom:6px;">${r.prompt}</p>
          <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:8px;">
            Your answer: <strong>${r.user_input || "(blank)"}</strong> &bull; Correct answer: <strong>${r.correct_answer}</strong>
          </p>
          <div class="explanation-box" style="margin-top:8px;">
            <h4>Concept: ${r.concept_title}</h4>
            <p>${r.explanation}</p>
          </div>
        </div>
      `).join("")}
    `;
    document.getElementById("btn-back-dash").addEventListener("click", () => this.navigate("dashboard"));
  },

  renderHistory() {
    const sessions = this.state.completed_sessions;
    document.getElementById("main-content").innerHTML = `
      <div class="page-header"><h1>Score History</h1><p>Review past practice tests and custom drills.</p></div>
      <div class="card">
        ${sessions.length === 0 ? `<p style="color:var(--text-muted);">No completed sessions yet. Launch a drill or full test from the Dashboard!</p>` : `
          <table class="data-table">
            <thead><tr><th>Date</th><th>Session</th><th>Type</th><th>Accuracy</th><th>Score</th><th></th></tr></thead>
            <tbody>
              ${sessions.map((s, idx) => `
                <tr>
                  <td>${s.date}</td>
                  <td><strong>${s.title}</strong></td>
                  <td>${s.mode === "full_exam" ? "Full Test" : "Drill"}</td>
                  <td>${s.correct_count}/${s.total_questions} (${s.accuracy_pct}%)</td>
                  <td>${s.mode === "full_exam" ? s.total_score : "—"}</td>
                  <td><button class="btn btn-outline btn-sm" data-view-sess="${idx}">Review</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `}
      </div>
    `;
    document.querySelectorAll("[data-view-sess]").forEach(btn => {
      btn.addEventListener("click", () => this.navigate("report", { session: sessions[Number(btn.dataset.viewSess)] }));
    });
  }
};

document.addEventListener("DOMContentLoaded", () => App.init());
