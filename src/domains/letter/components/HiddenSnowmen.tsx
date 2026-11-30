"use client";

import { useState } from "react";
import { PagedTileGrid } from "@/shared/components/PagedTileGrid";
import { PixelDialog } from "@/shared/components/PixelDialog";
import { PixelIcon } from "@/shared/components/PixelIcon";

/** 마을 주인이 숨긴 눈사람. 눈사람과 편지는 한 덩어리라, 숨긴 동안 그 편지는 우체통에서 빠진다 */
export type HiddenSnowmanSummary = { id: string; authorName: string; hasLetter: boolean };

type Props = {
  items: readonly HiddenSnowmanSummary[];
  /** 숨긴 눈사람을 다시 보이게 한다. 실패하면 예외를 던진다 */
  onUnhide: (snowmanId: string) => Promise<void>;
  onClose: () => void;
};

/**
 * 숨긴 눈사람 목록. 주인 메뉴에서 연다. 우체통과 같은 칸 목록(2칸 × 2줄, 넘김)이고, 칸을 누르면 다시 보이게 한다.
 * 다시 보이게 하면 같은 자리에 눈사람이 나타나고, 편지도 우체통에 돌아온다.
 */
export function HiddenSnowmen({ items, onUnhide, onClose }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const unhide = async (id: string) => {
    setBusyId(id);
    setFailed(false);
    try {
      await onUnhide(id);
    } catch {
      setFailed(true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PixelDialog
      title="숨긴 눈사람"
      align="start"
      badge={items.length > 0 ? String(items.length) : undefined}
      caption="누르면 같은 자리에 다시 나타나고 편지도 돌아와요"
      onClose={onClose}
      // 실패 안내 자리는 늘 남겨 둔다 (보이지만 않게). 그래야 창 크기가 상태마다 같다
      footer={
        <p role="alert" className={`text-caption w-full text-center ${failed ? "" : "invisible"}`}>
          처리하지 못했어요. 잠시 후 다시 눌러 주세요
        </p>
      }
    >
      <PagedTileGrid
        items={items}
        getKey={(item) => item.id}
        renderTile={(item) => (
          <button
            type="button"
            aria-label={`${item.authorName}의 눈사람 다시 보이기`}
            disabled={busyId !== null}
            onClick={() => void unhide(item.id)}
            className="envelope-tile snowfield-tile pixel-box flex w-full flex-col items-center justify-center gap-[calc(var(--p)*1)]"
            style={{ padding: "calc(var(--p) * 2)" }}
          >
            <PixelIcon name="snowman" scale={3} />
            <span className="text-label w-full truncate text-center">{item.authorName}</span>
            <span className="text-caption">{busyId === item.id ? "보이게 하는 중…" : "다시 보이기"}</span>
          </button>
        )}
        empty={
          <>
            <PixelIcon name="snowman" scale={3} />
            <p className="text-caption">숨긴 눈사람이 없어요</p>
          </>
        }
      />
    </PixelDialog>
  );
}
