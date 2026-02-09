import type { ObjectId } from 'mongoose';

// * Mongoose Lean 타입 변환
// 값 레벨에서 제거하고 싶은 타입들
type LeanDrop = undefined | symbol | ((...args: any[]) => any);

// 키를 string으로 강제
type KeyToString<K> = K extends string ? K : string;

// never로 변환된 키를 제거
type OmitNeverProps<T extends object> = {
  [K in keyof T as T[K] extends never ? never : K]: T[K];
};

// Mongoose 타입
type BinaryLike = Buffer | Uint8Array | ArrayBuffer | ArrayBufferView;
type Decimal128Like = { _bsontype: 'Decimal128' };
type LongLike = { _bsontype: 'Long' };

// 깊이 제한
type Prev = [never, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// 깊이 제한 도달 시 반환 타입
type LeanCutoff = unknown;

// 내부 구현
type LeanValue<T, D extends number> = D extends 0
  ? LeanCutoff
  : T extends LeanDrop
    ? never
    : T extends string | number | boolean | null | bigint
      ? T
      : T extends Date
        ? Date
        : T extends BinaryLike
          ? T
          : T extends Promise<infer U>
            ? Promise<LeanValue<U, Prev[D] & number>>
            : T extends Set<infer U>
              ? Array<LeanValue<U, Prev[D] & number>>
              : T extends Map<infer K, infer V>
                ? Record<KeyToString<K>, LeanValue<V, Prev[D] & number>>
                : T extends ReadonlyArray<infer U>
                  ? Array<LeanValue<U, Prev[D] & number>>
                  : T extends ObjectId
                    ? T
                    : T extends Decimal128Like
                      ? T
                      : T extends LongLike
                        ? T
                        : T extends object
                          ? OmitNeverProps<{
                              [K in keyof T]: LeanValue<T[K], Prev[D] & number>;
                            }>
                          : T;

// lean() 타입 추론
export type Lean<T, Depth extends number = 7> = LeanValue<T, Depth>;
