import AsyncStorage from '@react-native-async-storage/async-storage';

export async function setJson<T>(key: string, value: T): Promise<void> {
  try {
    const payload = JSON.stringify({value, ts: Date.now()});
    await AsyncStorage.setItem(key, payload);
  } catch {}
}

export async function getJson<T>(key: string): Promise<{value: T; ts: number} | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'value' in parsed) {
      return parsed as {value: T; ts: number};
    }
  } catch {}
  return null;
}


