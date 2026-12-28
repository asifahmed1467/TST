import { Capacitor, registerPlugin } from '@capacitor/core';

interface SecureStorePlugin {
  set(o: { key: string; value: string }): Promise<void>;
  get(o: { key: string }): Promise<{ value: string | null }>;
  remove(o: { key: string }): Promise<void>;
}

const native = Capacitor.isNativePlatform();
const plugin = native ? registerPlugin<SecureStorePlugin>('SecureStore') : null;

/** Session storage for Supabase: Android Keystore (AES-GCM) in the app, localStorage in a browser. */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (plugin) return (await plugin.get({ key })).value;
    try { return localStorage.getItem(key); } catch { return null; }
  },
  async setItem(key: string, value: string): Promise<void> {
    if (plugin) { await plugin.set({ key, value }); return; }
    try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  },
  async removeItem(key: string): Promise<void> {
    if (plugin) { await plugin.remove({ key }); return; }
    try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
  },
};
