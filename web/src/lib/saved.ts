import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

const SAVED_KEY = "saved-ebooks";

async function readList(): Promise<string[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(SAVED_KEY)) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** "Salvar e-book" (no site era localStorage; aqui, AsyncStorage). toggle() devolve o novo estado. */
export function useSaved(slug: string) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    readList().then((list) => alive && setSaved(list.includes(slug)));
    return () => {
      alive = false;
    };
  }, [slug]);

  const toggle = useCallback(async () => {
    const list = await readList();
    const next = list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug];
    await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next));
    const isSaved = next.includes(slug);
    setSaved(isSaved);
    return isSaved;
  }, [slug]);

  return { saved, toggle };
}
