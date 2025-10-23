export interface MempoolHashrate {
  hashrates: Hashrate[];
  difficulty: any[];
  currentHashrate: number;
  currentDifficulty: number;
}

interface Hashrate {
  timestamp: number;
  avgHashrate: number;
}
