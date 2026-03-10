// * 서버 예외 반환 타입
export interface ServerException {
  message?: string; // 에러 메시지
  path?: string; // 에러 발생 경로
}

// * handleServerError 함수에서 예외처리되는 일관된 에러 응답 타입
export type HandledError = { error: ServerException };

// * 리스트 형태 데이터
export interface ItemsData<T = any> {
  total?: number;
  next?: string | null;
  nextOffset?: number;
  nextPage?: number;
  cursor?: string | null;
  items: T[];
}

// * SSE Hub 데이터 타입
export interface SseHubData<T = any> {
  topic: string;
  data: T;
}
