type EthBlock = {
  number: number;
  gasLimit: number;
  gasUsed: number;
};

export function calcEvmBlockUtilization(block: EthBlock) {
  if (!block.gasLimit) return 0;
  const ratio = ((block?.gasUsed ?? 0) / (block?.gasLimit ?? 1)) * 100;
  return Number(ratio.toFixed(2)); // 소수점 2자리까지
}
