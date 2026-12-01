import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { SessionStorage } from "./session";

const KEY = "nutri-session";

/** Keychain (iOS) / Keystore (Android). No navegador não há cofre, então usa o armazenamento local. */
export const sessionStorage: SessionStorage =
  Platform.OS === "web"
    ? {
        get: () => AsyncStorage.getItem(KEY),
        set: (value) => AsyncStorage.setItem(KEY, value),
        remove: () => AsyncStorage.removeItem(KEY),
      }
    : {
        get: () => SecureStore.getItemAsync(KEY),
        set: (value) => SecureStore.setItemAsync(KEY, value),
        remove: () => SecureStore.deleteItemAsync(KEY),
      };
