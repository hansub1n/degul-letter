"use client";

import { useState, type ReactNode } from "react";
import { PixelButton } from "./PixelButton";

/** 한 면에 2칸 × 2줄 = 4개. 3칸으로 두면 칸 폭이 약 90px라 닉네임 8자(약 100px)가 한 줄에 안 들어간다 */
const PAGE_SIZE = 4;
/** 칸 높이와, 창 크기를 고정할 상자 높이 (3px 칸 단위). 비었을 때·한 면일 때·여러 면일 때 모두 같은 크기 */
export const TILE_H = 40;
const BOX_H = TILE_H * 2 + 3 + 20;

type Props<T> = {
  items: readonly T[];
  /** 칸 하나. 칸 안의 내용(보통 envelope-tile 단추)을 그린다. 바깥 li는 이 부품이 둔다 */
  renderTile: (item: T, indexOnPage: number) => ReactNode;
  getKey: (item: T) => string;
  /** 하나도 없을 때 상자 가운데에 보일 내용 */
  empty: ReactNode;
  /** 칸과 넘김 단추 위에 덮을 것 (예: 12/25 전 우체통 잠금 덮개). 있으면 아래 칸·단추는 누를 수 없다 */
  cover?: ReactNode;
};

/**
 * 창 안의 칸 목록: 2칸 × 2줄 칸과 아래 ◀ 1 / N ▶ 넘김.
 * 비어 있어도, 한 면뿐이어도 넘김이 있을 때와 같은 높이의 상자 안에 그려서 창 크기가 늘 같다.
 * 우체통·다녀간 친구·숨긴 눈사람이 같은 틀을 쓴다.
 */
export function PagedTileGrid<T>({ items, renderTile, getKey, empty, cover }: Props<T>) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  // 항목이 줄어 지금 면이 사라지면(다시 보이기 등) 마지막 면을 보여 준다
  const currentPage = Math.min(page, pageCount - 1);
  const pageItems = items.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);
  const paged = pageCount > 1;
  const locked = Boolean(cover);

  return (
    <div className="relative flex flex-col" style={{ height: `calc(var(--p) * ${BOX_H})` }}>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-[calc(var(--p)*3)] text-center">{empty}</div>
      ) : (
        <>
          <ul
            className="grid grid-cols-2 content-start gap-[calc(var(--p)*3)]"
            style={{ gridAutoRows: `calc(var(--p) * ${TILE_H})` }}
            aria-hidden={locked || undefined}
            inert={locked}
          >
            {pageItems.map((item, i) => (
              <li key={getKey(item)} className="flex">
                {renderTile(item, i)}
              </li>
            ))}
          </ul>
          {/* 넘김 자리는 한 면뿐이어도 남겨 둔다 (보이지만 않게) */}
          <div className={`mailbox-pager mt-auto ${paged ? "" : "invisible"}`} aria-hidden={!paged || undefined}>
            <PixelButton
              iconOnly
              size="sm"
              icon="prev"
              aria-label="이전 쪽"
              disabled={locked || !paged || currentPage <= 0}
              onClick={() => setPage(Math.max(0, currentPage - 1))}
            />
            <p className="text-label tabular-nums">
              {currentPage + 1} / {pageCount}
            </p>
            <PixelButton
              iconOnly
              size="sm"
              icon="next"
              aria-label="다음 쪽"
              disabled={locked || !paged || currentPage >= pageCount - 1}
              onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
            />
          </div>
          {cover}
        </>
      )}
    </div>
  );
}
