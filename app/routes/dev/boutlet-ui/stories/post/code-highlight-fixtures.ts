export type CodeSample = {
  label: string;
  language?: string;
  filename: string;
  short: string;
  long: string;
};

const longDescription =
  '작은 기록을 모아 서로 다른 관점에서 살펴보면 이전에는 보이지 않던 연결을 발견할 수 있습니다. 긴 한 줄은 가로 스크롤을 사용해 끝까지 확인합니다.';

export const codeSamples = {
  typescript: {
    label: 'TypeScript',
    language: 'typescript',
    filename: 'post.ts',
    short: [
      'type Post = { title: string; published: boolean };',
      '',
      'const publish = (post: Post): Post => ({ ...post, published: true });',
      'const post = publish({ title: "작은 기록", published: false });',
    ].join('\n'),
    long: [
      'type Post = { id: number; title: string; published: boolean };',
      '',
      `const description = "${longDescription}";`,
      'const posts: Post[] = [',
      ...Array.from(
        { length: 12 },
        (_, index) =>
          `  { id: ${index + 1}, title: "기록 ${index + 1}", published: ${index % 2 === 0} },`,
      ),
      '];',
      '',
      'export function readPublishedPosts(): Post[] {',
      '  return posts',
      '    .filter((post) => post.published)',
      '    .sort((left, right) => right.id - left.id);',
      '}',
      '',
      'console.log(description, readPublishedPosts());',
    ].join('\n'),
  },
  python: {
    label: 'Python',
    language: 'python',
    filename: 'post.py',
    short: [
      'def publish(title: str) -> dict:',
      '    return {"title": title, "published": True}',
      '',
      'print(publish("작은 기록"))',
    ].join('\n'),
    long: [
      'from dataclasses import dataclass',
      '',
      `description = "${longDescription}"`,
      '',
      '@dataclass',
      'class Post:',
      '    title: str',
      '    published: bool = False',
      '',
      'posts = [',
      ...Array.from(
        { length: 10 },
        (_, index) =>
          `    Post("기록 ${index + 1}", published=${index % 2 === 0 ? 'True' : 'False'}),`,
      ),
      ']',
      '',
      'def read_published_posts() -> list[Post]:',
      '    return [post for post in posts if post.published]',
      '',
      'for post in read_published_posts():',
      '    print(f"게시됨: {post.title}")',
    ].join('\n'),
  },
  sql: {
    label: 'SQL',
    language: 'sql',
    filename: 'posts.sql',
    short: [
      'SELECT title, published_at',
      'FROM posts',
      'WHERE published = TRUE',
      'ORDER BY published_at DESC',
      'LIMIT 10;',
    ].join('\n'),
    long: [
      `-- ${longDescription}`,
      'WITH post_stats AS (',
      '  SELECT',
      '    author_id,',
      '    COUNT(*) AS published_count,',
      '    MAX(published_at) AS last_published_at',
      '  FROM posts',
      '  WHERE published = TRUE',
      '  GROUP BY author_id',
      ')',
      'SELECT',
      '  authors.handle,',
      '  post_stats.published_count,',
      '  post_stats.last_published_at',
      'FROM authors',
      'INNER JOIN post_stats',
      '  ON post_stats.author_id = authors.id',
      'WHERE post_stats.published_count > 0',
      'ORDER BY',
      '  post_stats.published_count DESC,',
      '  authors.handle ASC',
      'LIMIT 20;',
    ].join('\n'),
  },
  json: {
    label: 'JSON',
    language: 'json',
    filename: 'posts.json',
    short: JSON.stringify(
      { title: '작은 기록', published: true, tags: ['관찰', '생각'] },
      null,
      2,
    ),
    long: JSON.stringify(
      {
        description: longDescription,
        posts: Array.from({ length: 6 }, (_, index) => ({
          id: index + 1,
          title: `기록 ${index + 1}`,
          published: index % 2 === 0,
          tags: ['관찰', '생각'],
        })),
      },
      null,
      2,
    ),
  },
  markdown: {
    label: 'Markdown',
    language: 'markdown',
    filename: 'post.md',
    short: [
      '# 작은 기록',
      '',
      '**관찰한 사실**에 나의 생각을 덧붙입니다.',
      '',
      '- 출처 확인하기',
      '- 다른 관점과 비교하기',
    ].join('\n'),
    long: [
      '# 작은 기록이 만드는 변화',
      '',
      longDescription,
      '',
      ...Array.from({ length: 4 }, (_, index) =>
        [
          `## 관찰 ${index + 1}`,
          '',
          '**발견한 변화**와 그 이유를 기록합니다.',
          '',
          '- [x] 출처 확인하기',
          '- [ ] 다른 관점과 비교하기',
          '',
          '> 기록은 어제와 오늘의 생각을 연결합니다.',
          '',
        ].join('\n'),
      ),
    ].join('\n'),
  },
  unknown: {
    label: '알 수 없는 언어',
    language: 'boutlet-example-language',
    filename: 'post.example',
    short: '게시물 "작은 기록"\n상태 = 게시됨\n태그 = [관찰, 생각]',
    long: [
      longDescription,
      ...Array.from(
        { length: 24 },
        (_, index) => `기록 ${index + 1} :: 제목 = "작은 발견"; 게시됨 = 참`,
      ),
    ].join('\n'),
  },
  plain: {
    label: '일반 텍스트',
    language: undefined,
    filename: 'notes.txt',
    short: '관찰한 사실을 기록합니다.\n\n구문 강조 없이 원문을 표시합니다.',
    long: [
      longDescription,
      ...Array.from(
        { length: 24 },
        (_, index) => `${index + 1}. 관찰한 내용과 확인할 근거를 기록합니다.`,
      ),
    ].join('\n'),
  },
} as const satisfies Record<string, CodeSample>;

export type CodeSampleLanguage = keyof typeof codeSamples;
export const codeSampleLengths = ['short', 'long'] as const;
export type CodeSampleLength = (typeof codeSampleLengths)[number];
export type CodeSampleId = `${CodeSampleLanguage}-${CodeSampleLength}`;

export function getCodeSample(language: CodeSampleLanguage, length: CodeSampleLength) {
  const sample = codeSamples[language];
  return {
    id: `${language}-${length}` as CodeSampleId,
    code: sample[length],
    language: sample.language,
    filename: sample.filename,
  };
}
