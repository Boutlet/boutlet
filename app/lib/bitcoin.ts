type BtcBlock = {
  id: string;
  height: number;
  size: number; // bytes
  weight: number; // WU
};

export function calcBlockUtilization(block: BtcBlock) {
  const MAX_WEIGHT = 4_000_000;
  const vSize = Math.ceil(block.weight / 4); // in vbytes
  const utilization = Math.min(100, (block.weight / MAX_WEIGHT) * 100);
  return {
    vSize, // 가상 크기 (vbytes)
    utilization: Number(utilization.toFixed(2)), // 0~100%
  };
}
