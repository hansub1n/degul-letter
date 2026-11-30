"use client";

import { PagedTileGrid } from "@/shared/components/PagedTileGrid";
import { PixelDialog } from "@/shared/components/PixelDialog";
import { PixelIcon } from "@/shared/components/PixelIcon";
import { PixelPanel } from "@/shared/components/PixelPanel";
import type { Village } from "../types";

type Props = {
  /** 내 마을에 눈사람을 세운 친구들의 마을 (최근에 다녀간 순서). 마을이 없는 방문자는 들어 있지 않다. 불러오는 중이면 null */
  friends: readonly Village[] | null;
  onVisit: (village: Village) => void;
  onClose: () => void;
};

/**
 * 다녀간 친구: 주인 수첩 메뉴에서 연다. 내 마을에 눈사람을 세운 친구 중 자기 마을이 있는 친구를
 * 우체통과 같은 칸 목록(2칸 × 2줄, 넘김)으로 보여 주고, 칸을 누르면 그 마을로 놀러 간다.
 * 눈사람 닉네임은 눈사람마다 새로 적는 이름이라 쓰지 않고, 친구가 정한 마을 이름을 쓴다.
 */
export function VisitedFriends({ friends, onVisit, onClose }: Props) {
  const list = friends ?? [];
  return (
    <PixelDialog
      title="다녀간 친구"
      align="start"
      badge={list.length > 0 ? String(list.length) : undefined}
      caption="눈사람을 세워 준 친구 마을에 놀러 가 보세요"
      onClose={onClose}
      // 우체통·숨긴 눈사람과 창 크기를 같게 하려고 아래 안내 줄을 둔다
      footer={<p className="text-caption w-full text-center">마을이 있는 친구만 보여요</p>}
    >
      <PagedTileGrid
        items={list}
        getKey={(friend) => friend.id}
        renderTile={(friend) => (
          <button
            type="button"
            aria-label={`${friend.name}의 마을에 놀러 가기`}
            onClick={() => onVisit(friend)}
            // 칸 자체가 마을 이름 표지판과 같은 나무판: 친구 집, 닉네임, 놀러 가기
            data-tone="wood"
            className="envelope-tile pixel-box flex w-full min-w-0 flex-col items-center justify-center gap-[calc(var(--p)*1)]"
            style={{ padding: "calc(var(--p) * 2)" }}
          >
            <PixelIcon name="cottage" scale={3} />
            <span className="text-label text-outline-ink block w-full truncate text-center">{friend.name}</span>
            <span className="text-caption">놀러 가기</span>
          </button>
        )}
        empty={
          <>
            <PixelPanel tone="wood" pad={0} style={{ padding: "calc(var(--p) * 2) calc(var(--p) * 3)" }}>
              <span className="text-label text-outline-ink">친구의 마을</span>
            </PixelPanel>
            <p className="text-caption break-keep">
              {friends === null ? (
                "친구들을 찾는 중…"
              ) : (
                <>
                  아직 다녀간 친구가 없어요.{" "}
                  <br />
                  친구가 눈사람을 세우면 여기에 보여요
                </>
              )}
            </p>
          </>
        }
      />
    </PixelDialog>
  );
}
