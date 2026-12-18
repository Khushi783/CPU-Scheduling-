"use strict";

/* =====================================================================
   storage.js - small IndexedDB helper (browser-only, local to this device)
   Stores:
     documents : PDF metadata, notes and extracted text
     files     : the PDF files themselves (Blobs), same id as the document
     photos    : team photographs (Blobs), key = "member1" ... "member4"
   This file has nothing to do with the scheduling code.
   ===================================================================== */
const AppDB = (() => {
  const DB_NAME = "cpuSimulatorStorage";
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB is not available in this browser."));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("documents")) db.createObjectStore("documents", { keyPath: "id" });
        if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
        if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  /* run one request inside a transaction over one or more stores */
  async function run(stores, mode, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Storage transaction aborted."));
      const req = work(tx);
      if (req) req.onsuccess = () => { result = req.result; };
    });
  }

  return {
    getAll: store => run(store, "readonly", tx => tx.objectStore(store).getAll()),
    get: (store, key) => run(store, "readonly", tx => tx.objectStore(store).get(key)),
    put: (store, value, key) => run(store, "readwrite", tx => tx.objectStore(store).put(value, key)),
    remove: (store, key) => run(store, "readwrite", tx => tx.objectStore(store).delete(key)),

    /* save a document record and its file in ONE transaction (all or nothing) */
    saveDocument: (record, blob) => run(["documents", "files"], "readwrite", tx => {
      tx.objectStore("files").put(blob, record.id);
      return tx.objectStore("documents").put(record);
    }),
    /* delete a document and its file together */
    deleteDocument: id => run(["documents", "files"], "readwrite", tx => {
      tx.objectStore("files").delete(id);
      return tx.objectStore("documents").delete(id);
    })
  };
})();
