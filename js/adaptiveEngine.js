const AdaptiveEngine = {
  difficultyWeight(diff) {
    if (diff === "hard") return 3;
    if (diff === "medium") return 2;
    return 1;
  },

  checkAnswer(question, userInput) {
    if (userInput === null || userInput === undefined || String(userInput).trim() === "") {
      return false;
    }
    const clean = String(userInput).trim().toLowerCase();
    if (question.question_type === "mcq") {
      return clean === String(question.correct_answer).trim().toLowerCase();
    }
    // SPR numeric/fraction check
    const accepted = (question.accepted_answers || [question.correct_answer]).map(a =>
      String(a).trim().toLowerCase()
    );
    if (accepted.includes(clean)) return true;
    // Try numeric equivalence for fractions/decimals
    const evalFrac = val => {
      if (val.includes("/")) {
        const parts = val.split("/");
        if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && Number(parts[1]) !== 0) {
          return Number(parts[0]) / Number(parts[1]);
        }
      }
      return isNaN(val) ? NaN : Number(val);
    };
    const uNum = evalFrac(clean);
    const cNum = evalFrac(String(question.correct_answer).trim());
    return !isNaN(uNum) && !isNaN(cNum) && Math.abs(uNum - cNum) < 0.0001;
  },

  routeModule2Track(module1Questions, answers) {
    let earned = 0, possible = 0;
    module1Questions.forEach(q => {
      const w = this.difficultyWeight(q.difficulty);
      possible += w;
      if (this.checkAnswer(q, answers[q.id]?.user_input)) earned += w;
    });
    const ratio = possible ? earned / possible : 0;
    return ratio >= 0.6 ? "hard" : "easy";
  },

  scaleSectionScore(questions, answers, track = "hard") {
    if (!questions.length) return 160;
    let earned = 0, possible = 0;
    questions.forEach(q => {
      const w = this.difficultyWeight(q.difficulty);
      possible += w;
      if (this.checkAnswer(q, answers[q.id]?.user_input)) earned += w;
    });
    const rawPct = possible ? earned / possible : 0;
    // Simulated IRT scaling (160 to 760)
    const ceiling = track === "hard" ? 760 : 610;
    const score = Math.round((160 + rawPct * (ceiling - 160)) / 10) * 10;
    return Math.min(760, Math.max(160, score));
  },

  selectionIndex(rwScore, mathScore) {
    return Math.round((2 * rwScore + mathScore) / 10);
  }
};
