export const START_LETTER_REGEX = /^\p{L}/u;
export const ONLY_JAMO_REGEX = /^[\u1100-\u11FF\u3130-\u318F]+$/;
export const CONTAINS_HANGUL_JAMO_REGEX = /[\u1100-\u11FF\u3130-\u318F]/;
export const START_WITH_EN_LETTER = /^[a-z]/;
export const NO_CONSECUTIVE_UNDERSCORES = /__/;

// 멘션 파서
export const MENTION_MARKUP_RE = /@\{([a-zA-Z0-9_-]{1,100})\}/g;

// 유저 이름 정규식. 글자 사이의 단일 공백만 허용하고, 연속 공백과 앞뒤 공백은 허용하지 않는다.
export const USER_NAME_REGEX = /^\p{L}(?:[\p{L}\p{N}]| (?=[\p{L}\p{N}])){1,19}$/u;

// 유저 핸들 정규식
export const USER_HANDLE_REGEX = /^[a-z][a-z0-9_]{2,19}$/;

// 댓글 멘션 정규식
export const COMMENT_MENTION_REGEX = /(^|[^\w])@\{([a-zA-Z0-9_]{1,32})\}/g;

// 채널 이름 정규식
export const CHANNEL_NAME_REGEX = /^\p{L}(?:[\p{L}\p{N}]| (?=[\p{L}\p{N}])){1,19}$/u;

// 채널 슬러그 정규식
export const CHANNEL_SLUG_REGEX = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;
