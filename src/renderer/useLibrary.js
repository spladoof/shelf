import { useCallback, useEffect, useRef, useState } from 'react';

const newId = () => `c_${crypto.randomUUID().slice(0, 8)}`;

/**
 * Everything the user has arranged by hand - collections, hidden entries and
 * appearance settings - mirrored to disk on every change.
 *
 * Saves are fire-and-forget: rearranging a shelf shouldn't block on IO, and
 * the file is rewritten whole each time, so a dropped write is corrected by
 * the next one rather than leaving a gap.
 */
export function useLibrary() {
  const [collections, setCollections] = useState([]);
  const [hidden, setHidden] = useState([]);
  const [readNotices, setReadNotices] = useState([]);
  const [settings, setSettings] = useState({});
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    window.shelf.readLibrary().then((library) => {
      setCollections(library.collections ?? []);
      setHidden(library.hidden ?? []);
      setReadNotices(library.readNotices ?? []);
      setSettings(library.settings ?? {});
      loaded.current = true;
      setReady(true);
    });
  }, []);

  useEffect(() => {
    // Don't write back the empty initial state before the first read lands.
    if (!loaded.current) return;
    window.shelf.writeLibrary({ version: 1, collections, hidden, readNotices, settings });
  }, [collections, hidden, readNotices, settings]);

  const create = useCallback((name) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const collection = { id: newId(), name: trimmed, gameIds: [] };
    setCollections((prev) => [...prev, collection]);
    return collection.id;
  }, []);

  const rename = useCallback((id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCollections((prev) => prev.map((c) => (c.id === id ? { ...c, name: trimmed } : c)));
  }, []);

  const remove = useCallback((id) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const toggleGame = useCallback((collectionId, gameId) => {
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id !== collectionId) return c;
        const has = c.gameIds.includes(gameId);
        return {
          ...c,
          gameIds: has ? c.gameIds.filter((g) => g !== gameId) : [...c.gameIds, gameId],
        };
      }),
    );
  }, []);

  const addGame = useCallback((collectionId, gameId) => {
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId && !c.gameIds.includes(gameId)
          ? { ...c, gameIds: [...c.gameIds, gameId] }
          : c,
      ),
    );
  }, []);

  const hide = useCallback((id) => {
    setHidden((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const unhide = useCallback((id) => {
    setHidden((prev) => prev.filter((h) => h !== id));
  }, []);

  const unhideAll = useCallback(() => setHidden([]), []);

  const markNoticesRead = useCallback((ids) => {
    setReadNotices((prev) => [...new Set([...prev, ...ids])]);
  }, []);

  const setSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  return {
    collections,
    hidden,
    readNotices,
    settings,
    ready,
    create,
    rename,
    remove,
    toggleGame,
    addGame,
    hide,
    unhide,
    unhideAll,
    markNoticesRead,
    setSetting,
  };
}
