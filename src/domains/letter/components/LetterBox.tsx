"use client";

import { useState, type CSSProperties } from "react";
import { PagedTileGrid } from "@/shared/components/PagedTileGrid";
import { PixelDialog } from "@/shared/components/PixelDialog";
import { PixelIcon } from "@/shared/components/PixelIcon";
import { christmasLabel, isLetterOpen } from "../lib/dday";
import { LetterCard } from "./LetterCard";

export type LetterSummary = { letterId: string; authorName: string };

const READ_KEY = "degul:read-letters";
/** 이 브라우저에서 읽은 편지 ID (읽은 편지는 이름이 흐려지고 "다시 읽기"가 된다) */
function loadRead(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function saveRead(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
  } catch {
    // 저장이 막힌 브라우저면 이번에만 기억한다
  }
}

type Props = {
  /** 받는 사람 (마을 주인 닉네임) */
  recipientName: string;
  letters: readonly LetterSummary[];
  /** 편지 하나의 내용을 서버에서 꺼낸다 (12/25 이후, 마을 주인만 성공한다) */
  openLetter: (letterId: string) => Promise<{ content: string }>;
  onClose: () => void;
};

/**
 * 집 옆 우체통: 마을에 온 편지를 봉투 타일로 3열 격자에 늘어놓는다. 한 면에 6통을 넘으면 ◀ 1 / 3 ▶ 로 넘긴다.
 * 12/25 전에는 격자와 넘김 단추 전체에 반투명 잠금 덮개를 씌워 잠긴 느낌이 나게 하고, 12/25부터는 봉인된 봉투를 눌러 연다.
 * 읽은 편지는 봉투가 열린 모습이 되고 이름이 흐려진다.
 */
export function LetterBox({ recipientName, letters, openLetter, onClose }: Props) {
  const openable = isLetterOpen();
  const [reading, setReading] = useState<LetterSummary | null>(null);
  const [read, setRead] = useState<Set<string>>(loadRead);
  if (reading) {
    return (
      <LetterCard
        letterId={reading.letterId}
        authorName={reading.authorName}
        recipientName={recipientName}
        autoOpen
        onOpen={async () => {
          const letter = await openLetter(reading.letterId);
          const next = new Set(read).add(reading.letterId);
          setRead(next);
          saveRead(next);
          return letter;
        }}
        onClose={() => setReading(null)}
      />
    );
  }

  return (
    <PixelDialog
      title="우체통"
      icon="mailbox"
      align="start"
      badge={String(letters.length)}
      caption={openable ? "메리 크리스마스! 편지를 열어 보세요" : `12월 25일에 열 수 있어요 · ${christmasLabel()}`}
      onClose={onClose}
      // 우체통은 마을 주인만 연다. 크리스마스 전에 편지가 있으면 링크를 더 보내 보라고만 하고, 당일부터는 위 안내로 충분하다
      // 아래 안내 줄 자리는 늘 남겨 둔다 (안내가 없을 때도 보이지만 않게). 그래야 창 크기가 상태마다 같다
      footer={
        <p className={`text-caption w-full text-center ${!openable && letters.length > 0 ? "" : "invisible"}`}>
          링크를 보내면 편지가 더 모여요
        </p>
      }
    >
      {/* 창 크기 고정: 편지가 없어도, 한 면뿐이어도 페이지 넘김이 있을 때와 같은 높이 (PagedTileGrid) */}
      <PagedTileGrid
        items={letters}
        getKey={(letter) => letter.letterId}
        renderTile={(letter, i) => (
          <EnvelopeTile
            letter={letter}
            index={i}
            openable={openable}
            opened={read.has(letter.letterId)}
            onOpen={() => setReading(letter)}
          />
        )}
        empty={
          <>
            <PixelIcon name="envelope" scale={3} />
            <p className="text-caption">
              아직 편지가 없어요.{" "}
              <br />
              친구에게 링크를 보내 보세요!
            </p>
          </>
        }
        cover={
          !openable && (
            <div className="mailbox-lock pixel-box absolute inset-0 flex flex-col items-center justify-center gap-[calc(var(--p)*4)]">
              <PixelIcon name="lock" scale={6} />
              <p className="text-label">12월 25일에 열려요</p>
            </div>
          )
        }
      />
    </PixelDialog>
  );
}

/** 봉투 타일 하나. 위에 큰 봉투, 아래에 보낸 사람 이름(한 줄). 12/25 전에는 잠금 덮개 아래에서 가만히 있다 */
function EnvelopeTile({
  letter,
  index,
  openable,
  opened,
  onOpen,
}: {
  letter: LetterSummary;
  index: number;
  openable: boolean;
  opened: boolean;
  onOpen: () => void;
}) {
  const bob = openable && !opened;
  return (
    <button
      type="button"
      aria-label={`${letter.authorName}의 편지 ${opened ? "다시 읽기" : "열기"}`}
      disabled={!openable}
      onClick={onOpen}
      data-tone="paper"
      className="envelope-tile pixel-box flex w-full flex-col items-center justify-center gap-[calc(var(--p)*2)]"
      style={{ padding: "calc(var(--p) * 3) calc(var(--p) * 2)" }}
    >
      <span
        className={`flex ${bob ? "envelope-bob" : ""}`}
        style={bob ? ({ "--bob-delay": `${-((index * 2) % 3) * 0.4}s` } as CSSProperties) : undefined}
      >
        <PixelIcon name={opened ? "envOpened" : "envSealed"} scale={3} />
      </span>
      <span className={`text-label w-full truncate text-center ${opened ? "text-muted" : ""}`}>
        {letter.authorName}
      </span>
    </button>
  );
}
