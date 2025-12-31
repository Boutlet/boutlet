export const normalizeComment = (text: string) => {
  return text
    .replace(/\r\n/g, '\n') // \r\n → \n
    .replace(/\n{3,}/g, '\n\n') // 연속 개행 정리
    .trim(); // 앞뒤 공백 제거 (앞뒤 개행 포함)
};
