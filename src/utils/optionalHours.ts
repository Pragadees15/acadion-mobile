import AsyncStorage from '@react-native-async-storage/async-storage';

export type MinimalTimetableClass = {
  slot?: string;
  time?: string;
  courseTitle?: string;
};

const STORAGE_KEY = 'timetable.optionalHours.v1';

function onlyDigits(v: unknown): string {
  return String(v ?? '').replace(/[^0-9]/g, '');
}

function parseTimeTokenToMinutes(token: string): number | null {
  const m = token.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm|AM|PM)?$/);
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  const mer = m[3]?.toLowerCase();
  if (mer === 'am' || mer === 'pm') {
    if (hh === 12) hh = 0;
    let minutes = hh * 60 + mm;
    if (mer === 'pm') minutes += 12 * 60;
    return minutes;
  }
  return hh * 60 + mm;
}

function parseTimeRangeToMinutes(range: string): {start: number | null; end: number | null} {
  const cleaned = String(range).replace(/[–—]/g, '-').replace(/to/gi, '-');
  const tokens = Array.from(cleaned.matchAll(/(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)/g)).map(m => m[1]);
  if (tokens.length < 2) return {start: null, end: null};
  const start = parseTimeTokenToMinutes(tokens[0]);
  const end = parseTimeTokenToMinutes(tokens[1]);
  return {start, end};
}

export function classKey(dayOrder: string | number | undefined, cls: MinimalTimetableClass): string {
  const doDigits = onlyDigits(dayOrder);
  const slotDigits = onlyDigits(cls?.slot);
  if (slotDigits) return `do:${doDigits}:slot:${slotDigits}`;
  const {start} = parseTimeRangeToMinutes(String(cls?.time ?? ''));
  if (start != null) return `do:${doDigits}:t:${start}`;
  const title = String(cls?.courseTitle ?? '').trim().toLowerCase();
  if (title) return `do:${doDigits}:title:${title}`;
  return `do:${doDigits}:misc:${String(JSON.stringify(cls)).length}`;
}

export type OptionalMap = Record<string, 1>;

export async function loadOptionalMap(): Promise<OptionalMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object') return obj as OptionalMap;
  } catch {}
  return {};
}

export async function saveOptionalMap(map: OptionalMap): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function isOptional(map: OptionalMap, dayOrder: string | number | undefined, cls: MinimalTimetableClass): boolean {
  const key = classKey(dayOrder, cls);
  return Boolean((map as any)?.[key]);
}


