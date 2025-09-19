// * 클라이언트 사이드 캐시
class ClientCache {
  private cache = new Map<string, unknown>();
  private expiryTimes = new Map<string, number>();

  set<T>(key: string, data: T, ttl: number = 5 * 60 * 1000): void {
    this.cache.set(key, data);
    this.expiryTimes.set(key, Date.now() + ttl);
  }

  get<T>(key: string, defaultValue: T | null = null): T | null {
    const expiryTime = this.expiryTimes.get(key);
    if (expiryTime && Date.now() > expiryTime) {
      this.delete(key);
      return defaultValue;
    }
    return (this.cache.get(key) as T) ?? defaultValue;
  }

  has(key: string): boolean {
    const expiryTime = this.expiryTimes.get(key);
    if (expiryTime && Date.now() > expiryTime) {
      this.delete(key);
      return false;
    }
    return this.cache.has(key);
  }

  delete(key: string): void {
    this.cache.delete(key);
    this.expiryTimes.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.expiryTimes.clear();
  }

  size(): number {
    return this.cache.size;
  }

  keys(): string[] {
    return [...this.cache.keys()];
  }

  cleanUp(): void {
    const now = Date.now();
    for (const [key, expiry] of this.expiryTimes.entries()) {
      if (expiry <= now) {
        this.delete(key);
      }
    }
  }
}

const clientCache = new ClientCache();
export default clientCache;
