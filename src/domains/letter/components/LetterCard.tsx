"use client";

import { useEffect, useRef, useState } from "react";
import { PixelBadge } from "@/shared/components/PixelBadge";
import { PixelButton } from "@/shared/components/PixelButton";
import { PixelDialog } from "@/shared/components/PixelDialog";
import { LetterStamp } from "./LetterStamp";
import { PixelIcon } from "@/shared/components/PixelIcon";
import { PixelPanel } from "@/shared/components/PixelPanel";
import { AirmailFrame } from "./AirmailFrame";
import { christmasLabel, isLetterOpen } from "../lib/dday";

type Props = {
  /** 우표를 고르는 데 쓴다. 같은 id면 항상 같은 우표 */
  letterId?: string;
  /** 편지를 쓴 사람 (닉네임) */
  authorName: string;
  /** 편지를 받는 사람 (마을 주인 닉네임) */
  recipientName: string;
  /** 편지 내용을 서버에서 꺼낸다 (12/25 이후, 마을 주인만 성공한다) */
  onOpen: () => Promise<{ content: string }>;
  onClose: () => void;
  /** 우체통 목록에서 "열기"를 눌러 들어온 경우: 중간 단계 없이 바로 편지를 연다 */
  autoOpen?: boolean;
};

type State = { kind: "sealed" } | { kind: "opening" } | { kind: "opened"; content: string } | { kind: "error"; message: string };

/**
 * 마을 주인이 편지 든 눈사람에서 여는 편지 카드.
 * 12/25 전: 봉인된 봉투 + D-day. 12/25부터: "편지 열기"를 누르면 편지지가 펼쳐진다.
 */
export function LetterCard({ letterId, authorName, recipientName, onOpen, onClose, autoOpen = false }: Props) {
  const openable = isLetterOpen();
  const [state, setState] = useState<State>(autoOpen && openable ? { kind: "opening" } : { kind: "sealed" });

  // 바로 열기: 카드가 뜨자마자 한 번만 서버에서 편지를 받아 온다
  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onOpenRef.current = onOpen;
  });
  useEffect(() => {
    if (!autoOpen || !openable) return;
    let alive = true;
    onOpenRef
      .current()
      .then(({ content }) => alive && setState({ kind: "opened", content }))
      .catch((e: unknown) =>
        alive && setState({ kind: "error", message: e instanceof Error ? e.message : "편지를 열지 못했어요" }),
      );
    return () => {
      alive = false;
    };
  }, [autoOpen, openable]);

  const open = async () => {
    setState({ kind: "opening" });
    try {
      const { content } = await onOpen();
      setState({ kind: "opened", content });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "편지를 열지 못했어요" });
    }
  };

  return (
    <PixelDialog title={`${authorName}의 편지`} icon="envelope" align="start" wrapTitle /* 닉네임이 길어도 "의 편지"까지 보이게 */ onClose={onClose}>
      {state.kind === "opened" ? (
        <AirmailFrame>
        <PixelPanel tone="paper" pad={5} flat className="letter-paper relative">
          {/* 스크롤은 바깥에 두고, 안쪽은 일반 흐름이라 글이 우표 자리를 피해 흐른다 */}
          <div className="max-h-[45vh] overflow-y-auto">
            <div className="letter-stamp-slot">
              <LetterStamp letterId={letterId} />
            </div>
            <p className="text-label" style={{ lineHeight: "24px" }}>
              To. {recipientName}
            </p>
            {/* 줄 그은 편지지: 짧은 편지라도 6줄 높이를 유지한다. 위 두 줄은 우표 자리를 피해 짧아진다. */}
            <div className="pixel-paper-lines text-body min-h-[144px] whitespace-pre-wrap break-words">
              {state.content}
            </div>
            <p className="text-label text-right" style={{ lineHeight: "24px" }}>
              From. {authorName}
            </p>
          </div>
        </PixelPanel>
        </AirmailFrame>
      ) : (
        <AirmailFrame>
        <PixelPanel tone="paper" pad={6} flat className="flex flex-col items-center gap-[calc(var(--p)*4)] text-center">
          <PixelIcon name="envelope" scale={5} />
          {!openable ? (
            <>
              <p className="text-body">
                봉인되어 있어요.{" "}
                <br />
                12월 25일에 열 수 있어요.
              </p>
              <PixelBadge icon="holly" data-twinkle>
                크리스마스 {christmasLabel()}
              </PixelBadge>
            </>
          ) : (
            <>
              <p className="text-body">메리 크리스마스! 편지를 열어 볼까요?</p>
              {state.kind === "error" && <p className="text-body text-roof">{state.message}</p>}
              <PixelButton variant="primary" className="w-full" disabled={state.kind === "opening"} onClick={open}>
                {state.kind === "opening" ? "여는 중…" : "편지 열기"}
              </PixelButton>
            </>
          )}
        </PixelPanel>
        </AirmailFrame>
      )}
    </PixelDialog>
  );
}
