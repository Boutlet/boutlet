import type { Avatar, User } from '@prisma/client';
import type { ObjectId } from 'mongoose';

import type { bazaarLoader } from '~/.server/controllers/store/bazaar.controller';
import type { useRootLoaderData } from '~/hooks/use-root-loader-data';
import type { useToast } from '~/hooks/use-toast';
import type { useWaitForStatus } from '~/hooks/use-wait-for-status';
import type { useWebSocket } from '~/hooks/use-websoket';

// * 서버 예외 반환 타입
export interface ServerException {
  message?: string; // 에러 메시지
  path?: string; // 에러 발생 경로
  details?: any; // 추가 세부 정보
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

// * Serialized 직렬화 타입 추론
// NOTE: React Router 프레임워크가 처리하는 Serialize 타입 추론을 단순화 시킨 버전
export type ToSerialized<T> = T extends string | number | boolean | null
  ? T // 기본 타입은 그대로 반환
  : T extends ObjectId
    ? ArrayBufferView // ObjectId는 ArrayBufferView로 반환
    : T extends undefined
      ? never // undefined는 반환하지 않음
      : T extends (...args: any[]) => any
        ? never // 함수는 반환하지 않음
        : T extends bigint
          ? bigint
          : T extends symbol
            ? never // symbol은 반환하지 않음
            : T extends Promise<infer U>
              ? Promise<ToSerialized<U>> // Promise의 반환 타입에 ToSerialized 적용
              : T extends ArrayBuffer | ArrayBufferView
                ? ArrayBufferView // ArrayBuffer로 반환
                : T extends Set<infer U>
                  ? Set<U> // Set
                  : T extends Map<infer U, infer V>
                    ? Map<U, V> // Map
                    : T extends Date
                      ? Date // Date는 그대로 반환
                      : T extends URL
                        ? URL // URL은 그대로 반환
                        : T extends RegExp
                          ? RegExp // RegExp는 그대로 반환
                          : T extends Error
                            ? Error // Error는 그대로 반환
                            : T extends Array<infer U>
                              ? Array<ToSerialized<U>> // 배열은 재귀적으로 변환
                              : { [K in keyof T]: ToSerialized<T[K]> };

// * JSON 직렬화 타입 추론
// NOTE: Serializable하지 않은 타입은 loader와 action 함수에서 반환 시 타입 유실 발생하므로,
// NOTE: 타입 유실 방지를 위해 toJson 함수로 JSON 직렬화 반환하는 경우 사용
export type ToJson<T> = T extends string | number | boolean | null
  ? T // 기본 타입은 그대로 반환
  : T extends ObjectId
    ? string // ObjectId는 문자열로 변환
    : T extends undefined
      ? never // undefined는 반환하지 않음
      : T extends (...args: any[]) => any
        ? never // 함수는 반환하지 않음
        : T extends bigint
          ? never // bigint은 반환하지 않음
          : T extends symbol
            ? never // symbol은 반환하지 않음
            : T extends Promise<infer U>
              ? Promise<ToJson<U>> // Promise의 반환 타입에 ToJson 적용
              : T extends ArrayBuffer | ArrayBufferView
                ? never // ArrayBuffer와 TypedArray는 직렬화되지 않음
                : T extends Set<any>
                  ? never // Set은 직렬화되지 않음
                  : T extends Map<any, any>
                    ? never // Map은 직렬화되지 않음
                    : T extends Date
                      ? string // Date는 ISO 문자열로 변환
                      : T extends Array<infer U>
                        ? Array<ToJson<U>> // 배열은 재귀적으로 변환
                        : { [K in keyof T]: ToJson<T[K]> };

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

// * React Router 유틸리티 타입
// NOTE: React Router 프레임워크 내부에서 사용되는 타입들로, 참고 및 필요시 외부에서 사용하기 위해 재작성
// export type Serializable =
//   | undefined
//   | null
//   | boolean
//   | string
//   | symbol
//   | number
//   | Array<Serializable>
//   | {
//       [key: PropertyKey]: Serializable;
//     }
//   | bigint
//   | Date
//   | URL
//   | RegExp
//   | Error
//   | Map<Serializable, Serializable>
//   | Set<Serializable>
//   | Promise<Serializable>;
// export type unstable_SerializesTo<T> = {
//   unstable__ReactRouter_SerializesTo: [T];
// };
// export type Equal<X, Y> =
//   (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
// export type IsAny<T> = 0 extends 1 & T ? true : false;
// export type Func = (...args: any[]) => unknown;
// export type Pretty<T> = {
//   [K in keyof T]: T[K];
// } & object;
// export type Serialize<T> =
//   T extends unstable_SerializesTo<infer To>
//     ? To
//     : T extends Serializable
//       ? T
//       : T extends (...args: any[]) => unknown
//         ? undefined
//         : T extends Promise<infer U>
//           ? Promise<Serialize<U>>
//           : T extends Map<infer K, infer V>
//             ? Map<Serialize<K>, Serialize<V>>
//             : T extends Set<infer U>
//               ? Set<Serialize<U>>
//               : T extends []
//                 ? []
//                 : T extends readonly [infer F, ...infer R]
//                   ? [Serialize<F>, ...Serialize<R>]
//                   : T extends Array<infer U>
//                     ? Array<Serialize<U>>
//                     : T extends readonly unknown[]
//                       ? readonly Serialize<T[number]>[]
//                       : T extends Record<any, any>
//                         ? {
//                             [K in keyof T]: Serialize<T[K]>;
//                           }
//                         : undefined;
// export type VoidToUndefined<T> = Equal<T, void> extends true ? undefined : T;
// export type DataFrom<T> =
//   IsAny<T> extends true
//     ? undefined
//     : T extends Func
//       ? VoidToUndefined<Awaited<ReturnType<T>>>
//       : undefined;
// export type ClientData<T> = T extends Response
//   ? never
//   : T extends DataWithResponseInit<infer U>
//     ? U
//     : T;
// export type ServerData<T> = T extends Response
//   ? never
//   : T extends DataWithResponseInit<infer U>
//     ? Serialize<U>
//     : Serialize<T>;
// export type ServerDataFrom<T> = ServerData<DataFrom<T>>;
// export type ClientDataFrom<T> = ClientData<DataFrom<T>>;
// export type SerializeFrom<T> = T extends (...args: infer Args) => unknown
//   ? Args extends [ClientLoaderFunctionArgs | ClientActionFunctionArgs]
//     ? ClientDataFrom<T>
//     : ServerDataFrom<T>
//   : T;
