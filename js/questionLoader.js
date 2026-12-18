const QuestionLoader = {
  manifest: null,
  cache: {},

  async getManifest() {
    if (this.manifest) return this.manifest;
    const res = await fetch("data/manifest.json");
    if (!res.ok) throw new Error("Failed to load data/manifest.json");
    this.manifest = await res.json();
    return this.manifest;
  },

  async loadDomainFile(path) {
    if (this.cache[path]) return this.cache[path];
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Failed to load ${path}`);
    const json = await res.json();
    this.cache[path] = json.questions || [];
    return this.cache[path];
  },

  async loadAllQuestions() {
    const manifest = await this.getManifest();
    const lists = await Promise.all(manifest.domains.map(d => this.loadDomainFile(d.file)));
    return lists.flat();
  },

  async loadFiltered({ sections = [], domains = [], difficulties = [], count = 10, missedOnly = false }) {
    const all = await this.loadAllQuestions();
    const state = Storage.load();
    let pool = all.filter(q => {
      if (sections.length && !sections.includes(q.section)) return false;
      if (domains.length && !domains.includes(q.domain)) return false;
      if (difficulties.length && !difficulties.includes(q.difficulty)) return false;
      if (missedOnly && !state.missed_question_ids.includes(q.id)) return false;
      return true;
    });
    // Shuffle
    pool = pool.sort(() => Math.random() - 0.5);
    return pool.slice(0, count);
  }
};
