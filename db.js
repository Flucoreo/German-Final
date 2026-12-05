(() => {
  const IDB_NAME = "german-flashcards-sqlite";
  const IDB_STORE = "databases";
  const IDB_KEY = "main";
  const SQL_JS_CDN = "https://cdn.jsdelivr.net/npm/sql.js@1.11.0/dist/";

  let db = null;

  function openIDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const idb = request.result;
        if (!idb.objectStoreNames.contains(IDB_STORE)) {
          idb.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function loadSavedBytes() {
    const idb = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function persist() {
    if (!db) return;
    const data = db.export();
    const idb = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function queryRows(sql, params = []) {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  }

  async function init() {
    const SQL = await initSqlJs({
      locateFile: (file) => `${SQL_JS_CDN}${file}`,
    });

    const saved = await loadSavedBytes();
    db = saved ? new SQL.Database(new Uint8Array(saved)) : new SQL.Database();

    db.run(`
      CREATE TABLE IF NOT EXISTS cards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        english TEXT NOT NULL,
        german TEXT NOT NULL,
        memorized INTEGER NOT NULL DEFAULT 0
      );
    `);

    const countResult = queryRows("SELECT COUNT(*) AS count FROM cards");
    if (countResult[0].count === 0 && Array.isArray(window.INITIAL_VOCAB)) {
      db.run("BEGIN TRANSACTION;");
      const insert = db.prepare(
        "INSERT INTO cards (english, german, memorized) VALUES (?, ?, 0)"
      );
      for (const item of window.INITIAL_VOCAB) {
        insert.run([item.english, item.german]);
      }
      insert.free();
      db.run("COMMIT;");
      await persist();
    }
  }

  function getActiveCards() {
    return queryRows(
      "SELECT id, english, german, memorized FROM cards WHERE memorized = 0 ORDER BY id ASC"
    );
  }

  function getAllCards() {
    return queryRows(
      "SELECT id, english, german, memorized FROM cards ORDER BY id ASC"
    );
  }

  async function setMemorized(id, memorized) {
    db.run("UPDATE cards SET memorized = ? WHERE id = ?", [
      memorized ? 1 : 0,
      id,
    ]);
    await persist();
  }

  async function resetAll() {
    db.run("UPDATE cards SET memorized = 0");
    await persist();
  }

  window.FlashcardDB = {
    init,
    getActiveCards,
    getAllCards,
    setMemorized,
    resetAll,
  };
})();
