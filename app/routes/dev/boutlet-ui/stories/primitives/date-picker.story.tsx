import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { DatePicker, DateTimePicker } from '~/components/ui/primitives/date-picker';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

const languageOptions = [
  { label: '한국어', value: 'ko' },
  { label: 'English', value: 'en' },
  { label: '日本語', value: 'ja' },
] as const;
type PickerLanguage = (typeof languageOptions)[number]['value'];
const initialDateTime = '2026-10-10T23:45:12.345Z';

export function DatePickerStory() {
  const [language, setLanguage] = useState<PickerLanguage>('ko');
  const [date, setDate] = useState('2026-10-10');
  const [dateTime, setDateTime] = useState(initialDateTime);
  const [dialogDateTime, setDialogDateTime] = useState(initialDateTime);

  return (
    <>
      <StorySection
        title="날짜와 UTC 시각 선택"
        description="react-day-picker 달력을 BUI로 감싼 프리미티브입니다. 날짜는 YYYY-MM-DD, 날짜·시간은 UTC ISO 값으로 관리하며 기존 초와 밀리초를 유지합니다."
      >
        <StoryControls>
          <StorySelectControl<PickerLanguage>
            label="달력 언어"
            options={languageOptions}
            value={language}
            onValueChange={setLanguage}
          />
          <Button
            appearance="ghost"
            tone="neutral"
            size="sm"
            onClick={() => {
              setDate('2026-10-10');
              setDateTime(initialDateTime);
            }}
          >
            예시 값 초기화
          </Button>
        </StoryControls>
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg gap-6">
            <div className="grid min-w-0 gap-2">
              <label htmlFor="story-date" className="text-sm font-medium">
                날짜
              </label>
              <DatePicker
                id="story-date"
                name="date"
                aria-label="날짜"
                value={date}
                onValueChange={setDate}
                language={language}
              />
              <output data-testid="date-value" className="text-xs text-muted-foreground">
                {date || '선택 없음'}
              </output>
            </div>
            <div className="grid min-w-0 gap-2">
              <label htmlFor="story-date-time" className="text-sm font-medium">
                시작 일시 *
              </label>
              <DateTimePicker
                id="story-date-time"
                name="startsAt"
                aria-label="시작 일시"
                value={dateTime}
                onValueChange={setDateTime}
                language={language}
                required
              />
              <output
                data-testid="datetime-value"
                className="text-xs break-all text-muted-foreground"
              >
                {dateTime || '선택 없음'}
              </output>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="오류와 비활성 상태"
        description="날짜 버튼과 시간 입력 모두 필드 오류에 연결할 수 있습니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg gap-6">
            <div className="grid min-w-0 gap-2">
              <label htmlFor="story-date-error" className="text-sm font-medium">
                검토 마감 일시 *
              </label>
              <DateTimePicker
                id="story-date-error"
                aria-label="검토 마감 일시"
                value="2026-10-09T00:00:00.000Z"
                onValueChange={() => {}}
                language={language}
                required
                aria-invalid="true"
                aria-describedby="story-date-error-message"
              />
              <p
                id="story-date-error-message"
                role="alert"
                className="text-sm text-danger-text"
              >
                검토 마감은 제출 마감보다 뒤여야 합니다.
              </p>
            </div>
            <div className="grid min-w-0 gap-2">
              <label htmlFor="story-date-disabled" className="text-sm font-medium">
                수정 불가 일정
              </label>
              <DateTimePicker
                id="story-date-disabled"
                aria-label="수정 불가 일정"
                value={initialDateTime}
                onValueChange={() => {}}
                language={language}
                disabled
              />
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="다이얼로그 안의 날짜 필드"
        description="다이얼로그 안에서 달력을 열고 키보드로 날짜를 선택할 수 있습니다."
      >
        <PreviewCanvas>
          <Dialog>
            <DialogTrigger appearance="outline" tone="neutral">
              운영 일정 편집 예시
            </DialogTrigger>
            <DialogContent size="md" closeButtonProps={{ label: '닫기' }}>
              <DialogHeader>
                <DialogTitle>운영 일정</DialogTitle>
                <DialogDescription>
                  선택한 UTC 일시를 확인하는 예시입니다.
                </DialogDescription>
              </DialogHeader>
              <DialogBody className="grid min-w-0 gap-2">
                <label htmlFor="story-dialog-date" className="text-sm font-medium">
                  제출 마감 일시 *
                </label>
                <DateTimePicker
                  id="story-dialog-date"
                  name="submissionsEndAt"
                  aria-label="제출 마감 일시"
                  value={dialogDateTime}
                  onValueChange={setDialogDateTime}
                  language={language}
                  required
                />
                <output
                  data-testid="dialog-datetime-value"
                  className="text-xs break-all text-muted-foreground"
                >
                  {dialogDateTime || '선택 없음'}
                </output>
              </DialogBody>
              <DialogFooter>
                <DialogClose appearance="outline" tone="neutral">
                  닫기
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
