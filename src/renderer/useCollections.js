import { useCallback, useEffect, useRef, useState } from 'react';

const newId = () => `c_${crypto.randomUUID().slice(0, 8)}`;

/**
 * Collection state, mirrored to disk on every change.
 *
 * Saves are fire-and-forget: reordering a shelf shouldn't block on IO, and
 * the file is rewritten whole each time, so a dropped write is corrected by
 * the next one rather than leaving a gap.
 */
export function useCollections() {
  const [collections, setCollections] = useState([]);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    window.shelf.readLibrary().then((library) => {
      setCollections(library.collections);
      loaded.current = true;
      setReady(true);
    });
  }, []);

  useEffect(() => {
    // Don't write back the empty initial state before the first read lands.
    if (!loaded.current) return;
    window.shelf.writeLibrary({ version: 1, collections });
  }, [collections]);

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

  return { collections, ready, create, rename, remove, toggleGame, addGame };
}
