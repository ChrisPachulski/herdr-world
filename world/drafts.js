// A draft belongs to a pane, including while its upload or reply is on the wire.
// Only unsent text survives a reload of this tab. Blob URLs and focus confirmations
// never go into storage. A browser with storage disabled keeps the in-memory book.
const STORE = 'herdr-world-drafts';

export function createDrafts(storage, release = (url) => URL.revokeObjectURL(url)) {
  const panes = new Map();
  const save = () => {
    try {
      const text = [...panes].filter(([, d]) => d.text).map(([key, d]) => [key, d.text]);
      if (text.length) storage?.setItem(STORE, JSON.stringify(text));
      else storage?.removeItem(STORE);
    } catch {
      // Storage can be full or disabled.
    }
  };
  function forPane(key) {
    if (panes.has(key)) return panes.get(key);
    let version = 0;
    let confirmed = null;
    let pending = null;
    const draft = {
      text: '',
      shots: [],
      edit(text) {
        if (text === draft.text) return;
        version++;
        confirmed = null;
        draft.text = text;
        save();
      },
      remove(shot) {
        const at = draft.shots.indexOf(shot);
        if (at < 0) return;
        draft.shots.splice(at, 1);
        release(shot.url);
        confirmed = null;
      },
      begin() {
        if (pending || draft.shots.some((shot) => !shot.path)) return null;
        const text = [draft.text.trimEnd(), ...draft.shots.map((shot) => shot.path)].filter(Boolean).join('\n');
        if (!text) return null;
        pending = { text, version, shots: draft.shots.slice(), confirmFocused: confirmed === text };
        confirmed = null;
        return pending;
      },
      finish(sent, result) {
        if (!pending || pending !== sent) return;
        pending = null;
        if (result.ok) {
          for (const shot of sent.shots) draft.remove(shot);
          if (version === sent.version) draft.edit('');
        } else if (result.code === 'pane_focused' && version === sent.version) {
          confirmed = sent.text;
        }
      },
      unconfirm() { confirmed = null; },
    };
    panes.set(key, draft);
    return draft;
  }
  try {
    storage ??= globalThis.sessionStorage;
    const saved = JSON.parse(storage?.getItem(STORE) ?? '[]');
    for (const [key, text] of saved) {
      if (typeof key === 'string' && typeof text === 'string') forPane(key).text = text;
    }
  } catch {
    // A malformed entry or unavailable storage leaves the page usable.
  }
  return {
    forPane,
    has(key) {
      const d = panes.get(key);
      return !!(d?.text || d?.shots.length);
    },
    hasDrafts: () => [...panes.values()].some((d) => d.text || d.shots.length),
    forget(key) {
      const draft = panes.get(key);
      if (!draft) return;
      for (const shot of [...draft.shots]) draft.remove(shot);
      panes.delete(key);
      save();
    },
  };
}
