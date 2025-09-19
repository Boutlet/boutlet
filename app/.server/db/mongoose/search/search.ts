/* eslint-disable @typescript-eslint/ban-types */
import { Model, type PipelineStage, Types } from 'mongoose';

import type { Lean } from '~/common/types';

import { parseCursor, toCursor } from './cursor';

interface SearchResult<T> {
  cursor: string | null; // 다음 페이지가 있는 경우 커서
  items: T[]; // 검색된 아이템들
}

interface SearchOptions {
  match?: Record<string, unknown>; // $match
  project?: Record<string, unknown>; // $project
  addFields?: Record<string, unknown>; // $addFields
  sort?: Record<string, any>;
  limit?: number;
  finalProject?: Record<string, unknown>; // 마지막 필드 선택하기 위한 $project
  cursor?: string | null;
}

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

// * Mongoose 커서 기반 검색
export const searchMongoose = async <T>(
  model: Model<T, {}, {}, {}, T, any>,
  searchOptions?: SearchOptions,
): Promise<SearchResult<Lean<T>>> => {
  // 입력 검증
  const limit = Math.min(searchOptions?.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const match = searchOptions?.match ?? {};
  const sort = searchOptions?.sort ?? { _id: 1 };
  const { project, finalProject, addFields } = searchOptions;

  if (limit <= 0) {
    throw new Error('Limit must be greater than 0');
  }

  // 커서 기반 조건 생성
  const cursorMatch = await buildCursorMatch(searchOptions?.cursor, sort, model);
  const finalMatch = { ...match, ...cursorMatch };

  // 파이프라인 생성
  const pipeline: PipelineStage[] = [
    { $match: finalMatch },
    ...(project ? [{ $project: searchOptions.project }] : []),
    ...(addFields ? [{ $addFields: addFields }] : []),
    { $sort: sort },
    { $limit: limit + 1 }, // 다음 페이지 확인용 +1
    ...(finalProject ? [{ $project: finalProject }] : []),
  ];

  // match 조건이 없고 cursor도 없으면 $match 단계 제거
  if (Object.keys(finalMatch).length === 0) {
    pipeline.shift();
  }

  try {
    const items = await model.aggregate(pipeline).allowDiskUse(true);

    // 다음 페이지 존재 여부 확인
    const hasMore = items.length > limit;
    if (hasMore) {
      items.pop(); // 추가로 가져온 아이템 제거
    }

    // 다음 페이지 커서 생성
    const cursor = hasMore ? generateCursor(items, sort) : null;

    return {
      cursor,
      items,
    };
  } catch (error) {
    throw new Error(
      `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
};

// * 커서 기반 match 조건 생성
const buildCursorMatch = async (
  cursor: string | null | undefined,
  sort: Record<string, 1 | -1>,
  model: Model<any>,
): Promise<Record<string, unknown>> => {
  if (!cursor) {
    return {};
  }

  try {
    const cursorOptions = parseCursor(cursor, model.schema);

    // 정렬 필드 순서 보장을 위해 sort 키 순서 사용
    const sortKeys = Object.keys(sort);
    const cursorEntries = sortKeys
      .map((key) => [key, cursorOptions[key]])
      .filter(([, value]) => value !== undefined);

    // 단일 필드 정렬인 경우 간단한 조건 생성
    if (cursorEntries.length === 1) {
      const [key, value] = cursorEntries[0];
      const convertedValue = convertValue(value);
      const operator = sort[key] === -1 ? '$lt' : '$gt';
      return { [key]: { [operator]: convertedValue } };
    }

    // 다중 필드 정렬인 경우 올바른 복합 조건 생성
    const orConditions: Record<string, unknown>[] = [];

    for (let i = 0; i < cursorEntries.length; i++) {
      const condition: Record<string, unknown> = {};

      // 현재 인덱스까지의 이전 필드들은 동일한 값으로 설정
      for (let j = 0; j < i; j++) {
        const [prevKey, prevValue] = cursorEntries[j];
        condition[prevKey] = convertValue(prevValue);
      }

      // 현재 필드는 비교 조건 설정
      const [currentKey, currentValue] = cursorEntries[i];
      const convertedValue = convertValue(currentValue);
      const operator = sort[currentKey] === -1 ? '$lt' : '$gt';
      condition[currentKey] = { [operator]: convertedValue };

      orConditions.push(condition);
    }

    return orConditions.length > 0 ? { $or: orConditions } : {};
  } catch (error) {
    throw new Error(
      `Invalid cursor: ${error instanceof Error ? error.message : 'Parse failed'}`,
    );
  }
};

// * 다음 페이지 커서 생성
const generateCursor = (items: any[], sort: Record<string, 1 | -1>): string | null => {
  if (items.length === 0) {
    return null;
  }

  const lastItem = items[items.length - 1];
  const cursorOptions: Record<string, unknown> = {};

  // 정렬 필드들로 커서 생성
  for (const key of Object.keys(sort)) {
    if (lastItem[key] !== undefined) {
      cursorOptions[key] = lastItem[key];
    }
  }

  return Object.keys(cursorOptions).length > 0 ? toCursor(cursorOptions) : null;
};

// * 값 타입 변환 (ObjectId 등)
const convertValue = (value: unknown): unknown => {
  if (typeof value === 'string' && Types.ObjectId.isValid(value)) {
    return new Types.ObjectId(value);
  }
  return value;
};
