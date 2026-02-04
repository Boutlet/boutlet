import type { Avatar, User } from '@prisma/client';

import type { bazaarLoader } from '~/.server/controllers/store/bazaar.controller';
import type { useRootLoaderData } from '~/hooks/use-root-loader-data';
import type { useToast } from '~/hooks/use-toast';
import type { useWaitForStatus } from '~/hooks/use-wait-for-status';
import type { useWebSocket } from '~/hooks/use-websoket';

// * 서버 예외 반환 타입
export interface ServerException {
  message?: string; // 에러 메시지
  path?: string; // 에러 발생 경로
}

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

// * 타입 유틸리티
export type TickerWs = ReturnType<typeof useWebSocket>;
export type Toast = ReturnType<typeof useToast>;
export type WaitFor = ReturnType<typeof useWaitForStatus>['waitFor'];
export type Translation = ReturnType<typeof useRootLoaderData>['t'];
export type Language = ReturnType<typeof useRootLoaderData>['language'];
export type ClientAvatar = ToJson<Avatar>;
export type ClientUser = ToJson<User> & { currentAvatar: ClientAvatar | null };
export type ClientListing = Awaited<
  Awaited<ReturnType<typeof bazaarLoader>>['listings']
>['items'][number];

// * Mongoose Lean 타입
// NOTE: Mongoose에서 Lean 타입 유틸리티 지원하지 않으므로 별도 정의
export type Lean<T> = T extends string | number | boolean | null
  ? T // 기본 타입은 그대로 반환
  : T extends undefined
    ? never // undefined는 반환하지 않음
    : T extends (...args: any[]) => any
      ? never // 함수는 반환하지 않음
      : T extends bigint
        ? bigint
        : T extends symbol
          ? never // symbol은 반환하지 않음
          : T extends Promise<infer U>
            ? Promise<Lean<U>> // Promise의 반환 타입에 Lean 적용
            : T extends ArrayBuffer | ArrayBufferView
              ? never // ArrayBuffer와 TypedArray는 반환하지 않음
              : T extends Set<any>
                ? never // Set은 반환하지 않음
                : T extends Map<any, any>
                  ? never // Map은 반환하지 않음
                  : T extends Date
                    ? Date
                    : T extends Array<infer U>
                      ? Array<Lean<U>> // 배열은 재귀적으로 변환
                      : { [K in keyof T]: Lean<T[K]> };

export type CommonCandleUnit =
  | '1m'
  | '3m'
  | '5m'
  | '10m'
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | '4h'
  | '6h'
  | '8h'
  | '12h'
  | '1d'
  | '3d'
  | '1w'
  | '1M'
  | '1y';
