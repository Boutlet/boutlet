import { useState } from 'react';

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableHeader,
  TablePagination,
  type TablePaginationLabels,
  TableRow,
  TableSortButton,
  type TableSortDirection,
} from '~/components/ui/primitives/table';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

const paginationLabels: TablePaginationLabels = {
  nav: '회원 목록 페이지',
  first: '첫 페이지',
  previous: '이전 페이지',
  next: '다음 페이지',
  last: '마지막 페이지',
  pageSize: '페이지당 행',
  page: (page) => `${page}페이지`,
  summary: ({ page, totalPages, totalItems, rangeStart, rangeEnd }) =>
    `총 ${totalItems}명 중 ${rangeStart}–${rangeEnd}명 · ${page}/${totalPages}페이지`,
};

const members = Array.from({ length: 84 }, (_, index) => ({
  id: index + 1,
  name: `Boutlet Member ${String(index + 1).padStart(2, '0')}`,
  email: `member${index + 1}@example.com`,
  active: index % 4 !== 0,
  posts: (index * 7) % 45,
  joined: `2026-09-${String((index % 28) + 1).padStart(2, '0')}`,
}));

export function TableStory() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [direction, setDirection] = useState<TableSortDirection>('asc');
  const sortedMembers = direction === 'desc' ? [...members].reverse() : members;
  const pageMembers = sortedMembers.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <StorySection
        title="정렬과 페이지 이동"
        description="네이티브 표 요소를 조합하고 정렬, 현재 페이지, 페이지당 행 수를 외부 상태로 관리합니다. 좁은 화면에서는 표를 가로로 스크롤할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="flex w-full min-w-0 flex-col gap-4">
            <TableContainer>
              <Table className="min-w-160">
                <TableCaption>
                  예시 회원 목록 · 이름 열에서 정렬 방향을 바꿀 수 있습니다.
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead
                      aria-sort={
                        direction === 'asc'
                          ? 'ascending'
                          : direction === 'desc'
                            ? 'descending'
                            : 'none'
                      }
                    >
                      <TableSortButton
                        direction={direction}
                        labels={{
                          asc: '오름차순 정렬됨',
                          desc: '내림차순 정렬됨',
                          none: '정렬 안 함',
                        }}
                        onClick={() => {
                          setDirection(
                            direction === 'asc'
                              ? 'desc'
                              : direction === 'desc'
                                ? false
                                : 'asc',
                          );
                          setPage(1);
                        }}
                      >
                        이름
                      </TableSortButton>
                    </TableHead>
                    <TableHead>이메일</TableHead>
                    <TableHead>상태</TableHead>
                    <TableHead className="text-right">게시물</TableHead>
                    <TableHead>가입일</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableHead scope="row" className="font-medium text-foreground">
                        {member.name}
                      </TableHead>
                      <TableCell className="text-muted-foreground">
                        {member.email}
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            member.active
                              ? 'rounded-md bg-brand-soft px-2 py-1 text-xs font-medium text-brand-text'
                              : 'rounded-md bg-neutral-soft px-2 py-1 text-xs font-medium text-muted-foreground'
                          }
                        >
                          {member.active ? '활성' : '대기'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {member.posts}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {member.joined}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={5}>
                      전체 {members.length}명 · 현재 {pageMembers.length}명 표시
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </TableContainer>
            <TablePagination
              page={page}
              pageSize={pageSize}
              totalItems={members.length}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              pageSizeOptions={[5, 10, 25]}
              labels={paginationLabels}
            />
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="빈 표와 비활성 탐색"
        description="빈 목록에서는 0명 범위와 첫 페이지를 표시하며, 경계와 비활성 상태에서는 이동 버튼을 사용할 수 없습니다."
      >
        <div className="flex min-w-0 flex-col gap-4 rounded-[0.875rem] border border-border bg-surface p-4">
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>이름</TableHead>
                  <TableHead>상태</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell
                    colSpan={2}
                    className="py-10 text-center text-muted-foreground"
                  >
                    표시할 회원이 없습니다.
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            page={1}
            pageSize={10}
            totalItems={0}
            onPageChange={() => {}}
            labels={paginationLabels}
          />
          <TablePagination
            page={8}
            pageSize={10}
            totalItems={250}
            onPageChange={() => {}}
            disabled
            labels={paginationLabels}
          />
        </div>
      </StorySection>
    </>
  );
}
