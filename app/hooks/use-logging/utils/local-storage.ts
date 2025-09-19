import type { Log } from '../use-logging';

const MAX_STORAGE_LOGS = 1000;
const KEY = 'app:logs:v1';

const isBrowser = () =>
  typeof window !== 'undefined' && typeof localStorage !== 'undefined';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getClientLogs(): Log[] {
  if (!isBrowser()) return [];
  return safeParse<Log[]>(localStorage.getItem(KEY), []);
}

export function setClientLogs(logs: Log[]) {
  if (!isBrowser()) return;
  try {
    // 길이 제한 적용
    const trimmed = logs.length > MAX_STORAGE_LOGS ? logs.slice(-MAX_STORAGE_LOGS) : logs;
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch (error) {
    console.error('Failed to set logs to localStorage', error);
    // 용량 초과 등 발생 시 오래된 로그부터 줄여서 재시도
    if (logs.length > 50) {
      try {
        localStorage.setItem(
          KEY,
          JSON.stringify(logs.slice(-Math.floor(logs.length / 2))),
        );
      } catch {
        /* 마지막 실패는 무시 */
      }
    }
  }
}

export function appendClientLog(log: Log): Log {
  const logs = getClientLogs();
  logs.push(log);
  setClientLogs(logs);
  return log;
}

export function clearClientLogs() {
  if (!isBrowser()) return;
  localStorage.removeItem(KEY);
}

export function removeLog(id: string) {
  const logs = getClientLogs().filter((l) => l.id !== id);
  setClientLogs(logs);
}
