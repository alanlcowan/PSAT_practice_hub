const STORAGE_KEY = "psat_practice_hub_v1";

const DEFAULT_DOMAINS = [
  "Craft and Structure",
  "Information and Ideas",
  "Standard English Conventions",
  "Expression of Ideas",
  "Algebra",
  "Advanced Math",
  "Problem-Solving and Data Analysis",
  "Geometry and Trigonometry"
];

function createEmptyState() {
  const domain_accuracy = {};
  DEFAULT_DOMAINS.forEach(d => {
    domain_accuracy[d] = { attempted: 0, correct: 0 };
  });
  return {
    student_name: "Student Profile",
    domain_accuracy,
    missed_question_ids: [],
    seen_question_ids: [],
    completed_sessions: []
  };
}

const Storage = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyState();
      const parsed = JSON.parse(raw);
      const base = createEmptyState();
      return {
        ...base,
        ...parsed,
        domain_accuracy: { ...base.domain_accuracy, ...(parsed.domain_accuracy || {}) },
        missed_question_ids: Array.isArray(parsed.missed_question_ids) ? parsed.missed_question_ids : [],
        seen_question_ids: Array.isArray(parsed.seen_question_ids) ? parsed.seen_question_ids : []
      };
    } catch (e) {
      return createEmptyState();
    }
  },

  save(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  },

  recordSession(sessionRecord, questionResults) {
    const state = this.load();
    state.completed_sessions.unshift(sessionRecord);

    questionResults.forEach(r => {
      if (!state.domain_accuracy[r.domain]) {
        state.domain_accuracy[r.domain] = { attempted: 0, correct: 0 };
      }
      state.domain_accuracy[r.domain].attempted += 1;

      if (!state.seen_question_ids.includes(r.id)) {
        state.seen_question_ids.push(r.id);
      }

      if (r.is_correct) {
        state.domain_accuracy[r.domain].correct += 1;
        state.missed_question_ids = state.missed_question_ids.filter(id => id !== r.id);
      } else {
        if (!state.missed_question_ids.includes(r.id)) {
          state.missed_question_ids.push(r.id);
        }
      }
    });

    this.save(state);
    return state;
  },

  resetSeenQuestions() {
    const state = this.load();
    state.seen_question_ids = [];
    this.save(state);
    return state;
  },

  exportJSON() {
    const state = this.load();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `psat-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  importJSON(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        this.save(parsed);
        callback(true);
      } catch (e) {
        callback(false);
      }
    };
    reader.readAsText(file);
  }
};
