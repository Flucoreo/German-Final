(() => {
  const state = {
    view: "study",
    deck: [],
    currentIndex: 0,
    isFlipped: false,
    allCards: [],
    filter: "all",
    search: "",
  };

  const els = {
    loading: document.getElementById("loading-state"),
    studyView: document.getElementById("study-view"),
    settingsView: document.getElementById("settings-view"),
    navStudy: document.getElementById("nav-study"),
    navSettings: document.getElementById("nav-settings"),
    cardStage: document.getElementById("card-stage"),
    flashcard: document.getElementById("flashcard"),
    cardEnglish: document.getElementById("card-english"),
    cardGerman: document.getElementById("card-german"),
    cardProgress: document.getElementById("card-progress"),
    memorizedCount: document.getElementById("memorized-count"),
    emptyState: document.getElementById("empty-state"),
    emptyOpenSettings: document.getElementById("empty-open-settings"),
    studyControls: document.getElementById("study-controls"),
    btnPrev: document.getElementById("btn-prev"),
    btnFlip: document.getElementById("btn-flip"),
    btnNext: document.getElementById("btn-next"),
    btnShuffle: document.getElementById("btn-shuffle"),
    btnMemorized: document.getElementById("btn-memorized"),
    btnResetAll: document.getElementById("btn-reset-all"),
    settingsSearch: document.getElementById("settings-search"),
    settingsSummary: document.getElementById("settings-summary"),
    wordList: document.getElementById("word-list"),
    filterBtns: Array.from(document.querySelectorAll(".filter-btn")),
  };

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function refreshFromDB(preserveOrder = false) {
    state.allCards = window.FlashcardDB.getAllCards();
    const active = window.FlashcardDB.getActiveCards();

    if (preserveOrder && state.deck.length > 0) {
      const activeById = new Map(active.map((c) => [c.id, c]));
      const kept = state.deck
        .filter((c) => activeById.has(c.id))
        .map((c) => activeById.get(c.id));
      const keptIds = new Set(kept.map((c) => c.id));
      const added = active.filter((c) => !keptIds.has(c.id));
      state.deck = kept.concat(added);
    } else {
      state.deck = active;
    }

    if (state.currentIndex >= state.deck.length) {
      state.currentIndex = Math.max(0, state.deck.length - 1);
    }
  }

  function renderStudy() {
    const total = state.allCards.length;
    const activeCount = state.deck.length;
    const memorizedTotal = total - activeCount;

    els.memorizedCount.textContent = `${memorizedTotal} / ${total} memorized`;

    if (activeCount === 0) {
      els.cardProgress.textContent = "0 / 0";
      els.cardStage.classList.add("hidden");
      els.studyControls.classList.add("hidden");
      els.emptyState.classList.remove("hidden");
      return;
    }

    els.cardStage.classList.remove("hidden");
    els.studyControls.classList.remove("hidden");
    els.emptyState.classList.add("hidden");

    const card = state.deck[state.currentIndex];
    els.cardProgress.textContent = `Card ${state.currentIndex + 1} of ${activeCount}`;
    els.cardEnglish.textContent = card.english;
    els.cardGerman.textContent = card.german;
    els.flashcard.classList.toggle("is-flipped", state.isFlipped);

    els.btnPrev.disabled = activeCount <= 1;
    els.btnNext.disabled = activeCount <= 1;
    els.btnShuffle.disabled = activeCount <= 1;
  }

  function renderSettings() {
    const query = state.search.trim().toLowerCase();
    const filtered = state.allCards.filter((card) => {
      if (state.filter === "memorized" && !card.memorized) return false;
      if (state.filter === "active" && card.memorized) return false;
      if (query) {
        return (
          card.english.toLowerCase().includes(query) ||
          card.german.toLowerCase().includes(query)
        );
      }
      return true;
    });

    const memorizedCount = state.allCards.filter((c) => c.memorized).length;
    els.settingsSummary.textContent = `Showing ${filtered.length} of ${state.allCards.length} words (${memorizedCount} hidden)`;
    els.btnResetAll.disabled = memorizedCount === 0;

    els.wordList.innerHTML = "";
    if (filtered.length === 0) {
      const empty = document.createElement("li");
      empty.className = "word-item";
      empty.textContent = "No matching words.";
      els.wordList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const card of filtered) {
      const li = document.createElement("li");
      li.className = `word-item${card.memorized ? " is-memorized" : ""}`;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = `word-${card.id}`;
      checkbox.checked = Boolean(card.memorized);
      checkbox.addEventListener("change", async () => {
        await window.FlashcardDB.setMemorized(card.id, checkbox.checked);
        refreshFromDB(true);
        renderSettings();
      });

      const label = document.createElement("label");
      label.className = "word-pair";
      label.htmlFor = `word-${card.id}`;

      const en = document.createElement("span");
      en.className = "word-english";
      en.textContent = card.english;

      const de = document.createElement("span");
      de.className = "word-german";
      de.textContent = card.german;

      label.appendChild(en);
      label.appendChild(de);
      li.appendChild(checkbox);
      li.appendChild(label);

      if (card.memorized) {
        const badge = document.createElement("span");
        badge.className = "word-badge";
        badge.textContent = "Hidden";
        li.appendChild(badge);
      }

      fragment.appendChild(li);
    }

    els.wordList.appendChild(fragment);
  }

  function setView(view) {
    state.view = view;
    els.navStudy.classList.toggle("active", view === "study");
    els.navSettings.classList.toggle("active", view === "settings");
    els.studyView.classList.toggle("hidden", view !== "study");
    els.settingsView.classList.toggle("hidden", view !== "settings");

    if (view === "study") {
      refreshFromDB(true);
      state.isFlipped = false;
      renderStudy();
    } else {
      refreshFromDB(true);
      renderSettings();
    }
  }

  function toggleFlip() {
    if (state.deck.length === 0) return;
    state.isFlipped = !state.isFlipped;
    els.flashcard.classList.toggle("is-flipped", state.isFlipped);
  }

  function goNext() {
    if (state.deck.length <= 1) return;
    state.currentIndex = (state.currentIndex + 1) % state.deck.length;
    state.isFlipped = false;
    renderStudy();
  }

  function goPrev() {
    if (state.deck.length <= 1) return;
    state.currentIndex =
      (state.currentIndex - 1 + state.deck.length) % state.deck.length;
    state.isFlipped = false;
    renderStudy();
  }

  function shuffleDeck() {
    if (state.deck.length <= 1) return;
    state.deck = shuffleArray(state.deck);
    state.currentIndex = 0;
    state.isFlipped = false;
    renderStudy();
  }

  async function markCurrentMemorized() {
    if (state.deck.length === 0) return;
    const card = state.deck[state.currentIndex];
    await window.FlashcardDB.setMemorized(card.id, true);
    refreshFromDB(true);
    state.isFlipped = false;
    renderStudy();
  }

  function bindEvents() {
    els.navStudy.addEventListener("click", () => setView("study"));
    els.navSettings.addEventListener("click", () => setView("settings"));
    els.emptyOpenSettings.addEventListener("click", () => setView("settings"));

    els.flashcard.addEventListener("click", toggleFlip);
    els.flashcard.addEventListener("keydown", (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        toggleFlip();
      }
    });

    els.btnFlip.addEventListener("click", toggleFlip);
    els.btnNext.addEventListener("click", goNext);
    els.btnPrev.addEventListener("click", goPrev);
    els.btnShuffle.addEventListener("click", shuffleDeck);
    els.btnMemorized.addEventListener("click", markCurrentMemorized);

    els.btnResetAll.addEventListener("click", async () => {
      await window.FlashcardDB.resetAll();
      refreshFromDB(false);
      renderSettings();
    });

    els.settingsSearch.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderSettings();
    });

    for (const btn of els.filterBtns) {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.filter;
        for (const b of els.filterBtns) {
          b.classList.toggle("active", b === btn);
        }
        renderSettings();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (state.view !== "study") return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === " " && document.activeElement !== els.flashcard) {
        e.preventDefault();
        toggleFlip();
      }
    });
  }

  async function boot() {
    try {
      await window.FlashcardDB.init();
      refreshFromDB(false);
      bindEvents();
      els.loading.classList.add("hidden");
      setView("study");
    } catch (err) {
      els.loading.innerHTML = `<h2>Failed to load database</h2><p>${err.message}</p>`;
      console.error(err);
    }
  }

  boot();
})();
