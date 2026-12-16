import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { initialCollections } from "../data/collections.js";

const CollectionContext = createContext(null);

export function CollectionProvider({ children }) {
  const [collections, setCollections] = useState(initialCollections);
  const addCollection = useCallback((form) => {
    const now = new Date();
    const collection = {
      id: `COL-${String(2409 + collections.length - initialCollections.length).padStart(4, "0")}`,
      farmer: form.farmer.trim(),
      point: form.point.trim(),
      volume: Number(form.volume),
      quality: form.quality,
      time: new Intl.DateTimeFormat("en-KE", { hour: "2-digit", minute: "2-digit", hour12: true }).format(now),
      status: "Received"
    };
    setCollections((previous) => [collection, ...previous]);
    return collection;
  }, [collections.length]);
  const value = useMemo(() => ({ collections, addCollection }), [collections, addCollection]);

  return <CollectionContext.Provider value={value}>{children}</CollectionContext.Provider>;
}

export function useCollections() {
  const context = useContext(CollectionContext);
  if (!context) throw new Error("useCollections must be used within CollectionProvider.");
  return context;
}
