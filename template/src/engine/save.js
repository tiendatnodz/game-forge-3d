// SAVES. Versioned, tolerant of blocked storage, and old saves are upgraded instead of thrown away.
let memory = null, store = null;
try { store = window.localStorage; store.setItem('__t', '1'); store.removeItem('__t'); } catch { store = null; }
export function saver(key, version, migrations = {}) {
  return {
    persistent: !!store,
    write(data) { const s = JSON.stringify({ v: version, data }); memory = s; try { store?.setItem(key, s); } catch { /* storage full: keep the in-memory copy */ } },
    read() {
      try {
        const raw = JSON.parse(store?.getItem(key) || memory || 'null');
        if (!raw) return null;
        let { v = 0, data } = raw;
        while (v < version) { data = migrations[v]?.(data) ?? data; v++; }
        return data;
      } catch { return null; }
    },
    clear() { memory = null; try { store?.removeItem(key); } catch { /* nothing to clear */ } },
  };
}
