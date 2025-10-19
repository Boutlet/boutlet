type EthBlock = {
  number: number;
  gasLimit: number;
  gasUsed: number;
};

export function calcEthBlockUtilization(block: EthBlock) {
  if (!block.gasLimit) return 0;
  const ratio = (block.gasUsed / block.gasLimit) * 100;
  return Number(ratio.toFixed(2)); // 소수점 2자리까지
}
