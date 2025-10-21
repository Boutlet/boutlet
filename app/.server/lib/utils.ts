import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import type { ExtendedJSONSchema } from 'json-schema-to-ts';
import type { ActionFunctionArgs, LoaderFunctionArgs, Params } from 'react-router';

import type { ServerException, ToJson, ToSerialized } from '~/common/types';
import ajv from '~/lib/ajv';

import { DeferredData } from './defer';
import { AjvInvalidException, HttpException } from './exceptions';

dayjs.extend(utc);
dayjs.extend(timezone);

// * 환경변수 가져오기
export const env = (name: string, defaultValue?: string) => {
  const env = process.env[name];
  if (!env && !defaultValue) {
    throw new Error(`Please define the ${name} environment variable.`);
  }
  return env ? env : defaultValue;
};

// * FormData 객체 추출
export const parseFormData = async <T = any>(request: Request) => {
  const formData = await request.formData();
  return Object.fromEntries(formData) as T;
};

// * JSON 객체 추출
export const parseJsonData = async <T = any>(request: Request) => {
  const jsonData = await request.json();
  return jsonData as ToJson<T>;
};

// * URL에서 searchParams(쿼리스트링)를 Object 형태로 파싱
export const parseSearchParams = <T = any>(url: string) => {
  const params = new URL(url).searchParams;
  const result: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key).map((v) => decodeURIComponent(v));
    result[key] = all.length > 1 ? all : all[0];
    if (result[key] === 'null') result[key] = null;
    else if (result[key] === 'undefined') result[key] = undefined;
  }
  return result as T;
};

// * Ajv 유효성 검사
export const validate = (schema: ExtendedJSONSchema, data: any) => {
  const validate = ajv.compile(schema);
  const valid = validate(data);
  if (!valid) {
    throw new AjvInvalidException(validate.errors!);
  }
  return valid;
};

// * FormData 객체 추출 및 Ajv 유효성 검사
export const validateFormData = async <T>(
  request: Request,
  schema: ExtendedJSONSchema,
) => {
  const payload = await parseFormData<T>(request);
  validate(schema, payload);
  return payload;
};

// * JSON 객체 추출 및 Ajv 유효성 검사
export const validateJsonData = async <T>(
  request: Request,
  schema: ExtendedJSONSchema,
) => {
  const payload = await parseJsonData<T>(request);
  validate(schema, payload);
  return payload;
};

// * SearchParams(쿼리스트링) 파싱 및 Ajv 유효성 검사
export const validateSearchParams = <T>(request: Request, schema: ExtendedJSONSchema) => {
  const payload = parseSearchParams<T>(request.url);
  validate(schema, payload);
  return payload;
};

// * Params Ajv 유효성 검사
export const validateParams = (params: Params<string>, schema: ExtendedJSONSchema) => {
  validate(schema, params);
  return params;
};

// * JSON 타입 추론 응답 생성
// NOTE: Remix에서 json 함수가 deprecated됨에 따라 기존 함수 대채 및 JSON 직렬화 타입 추론
export const toJson = <T = any>(data: T, options?: ResponseInit) => {
  return new Response(JSON.stringify(data), {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  }) as unknown as ToJson<T>;
};

// * JSON 직렬화 유틸리티
export const jsonify = <T = any>(data: T) => {
  return JSON.parse(JSON.stringify(data)) as ToJson<T>;
};

// * JSON 타입 추론 지연 스트림 응답 생성
// NOTE: Remix에서 defer 함수가 deprecated됨에 따라 기존 함수 대채 및 JSON 직렬화 타입 추론
export const typedDefer = <T = any>(data: T, options?: ResponseInit) => {
  return new DeferredData(data as any, options) as unknown as ToJson<T>;
};

// * 컨트롤러 호출 및 에러 예외 처리
export const control = async <T>(
  controller: (args?: LoaderFunctionArgs | ActionFunctionArgs) => Promise<T>,
  args?: LoaderFunctionArgs | ActionFunctionArgs,
): Promise<Response | (ToSerialized<T> & ToJson<ServerException>)> => {
  return controller(args).catch((error) => {
    if (error instanceof HttpException) {
      return toJson(
        {
          message: error.message,
          ...(error.path && { path: error.path }),
        },
        { status: error.status },
      );
    } else if (error instanceof Error) {
      console.error(error);
      return toJson({ message: error.message }, { status: 500 });
    } else {
      console.error(error);
      return toJson({ message: 'Unknown Error' }, { status: 500 });
    }
  }) as Promise<Response | (ToSerialized<T> & ToJson<ServerException>)>;
};

// * UTC 현재 시간
export const getNowUtc = () => {
  return dayjs().utc();
};

// * 타임존 현재 시간
export const getNowTz = (tz: string) => {
  return dayjs().tz(tz);
};

// * UTC 시간
export const toUtc = (date: Date | string | number | dayjs.Dayjs) => {
  return dayjs(date).utc();
};

// * 타임존 시간
export const toTz = (date: Date | string | number | dayjs.Dayjs, tz: string) => {
  return dayjs(date).tz(tz);
};
