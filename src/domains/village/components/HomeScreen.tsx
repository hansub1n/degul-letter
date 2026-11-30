"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { InviteLogin, isLoggedIn, LogoutConfirm } from "@/domains/auth";
import { useChristmasLabel } from "@/domains/letter";
import { PixelBadge } from "@/shared/components/PixelBadge";
import { PixelButton } from "@/shared/components/PixelButton";
import { PixelCheckbox } from "@/shared/components/PixelCheckbox";
import { PixelField } from "@/shared/components/PixelField";
import { PixelIcon } from "@/shared/components/PixelIcon";
import { PixelPanel } from "@/shared/components/PixelPanel";
import { PixelToast } from "@/shared/components/PixelToast";
import { DEMO_VILLAGE_CODE } from "@/shared/lib/site";
import { SantaSleighLoader } from "@/shared/components/SantaSleighLoader";
import { peekUserId, SessionRateLimitError } from "@/shared/lib/session";
import { createVillage, findMyVillage } from "../api";
import { nicknameProblem } from "../lib/nickname";
import { tryNativeShare } from "../share";
import { BACKDROP_CARD_TOP } from "../lib/render";
import { NICKNAME_MAX } from "../types";
import type { Village } from "../types";
import { HomeBackdrop } from "./HomeBackdrop";
import { SharePopup } from "./SharePopup";

/** 첫 화면: 내 마을이 있으면 들어가기·친구에게 보내기, 없으면 로그인 → 마을 만들기 */
type Props = {
  /**
   * 카카오·구글에서 돌아온 직후(/auth/done)에만 있다. 로그인을 마친 뒤에 내 마을을 찾는다.
   * 그동안 같은 썰매 로딩이 이어져서, 로그인 창과 마을 찾기 로딩이 따로 뜨지 않는다.
   */
  beforeLoad?: () => Promise<string>;
};

export function HomeScreen({ beforeLoad }: Props = {}) {
  const router = useRouter();
  const [mine, setMine] = useState<Village | null | undefined>(undefined);
  const [name, setName] = useState("");
  /** 만 14세 이상이며 이용 약관에 동의하는지. 체크해야 마을을 만들 수 있다 */
  const [agreed, setAgreed] = useState(false);
  /** 데스크톱 공유하기 팝업 (주소 + 복사 버튼) */
  const [shareOpen, setShareOpen] = useState(false);
  const nameProblem = nicknameProblem(name);
  const [busy, setBusy] = useState(false);
  /** 마을로 들어가는 중: 카드가 한 칸 내려가며 사라진다 */
  const [leaving, setLeaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** 카카오 로그인으로 계정을 지키고 있는지. 마을은 로그인해야 만들 수 있다 */
  const [loggedIn, setLoggedIn] = useState<boolean | undefined>(undefined);
  const [logoutOpen, setLogoutOpen] = useState(false);
  /** 썰매가 빠져나간 뒤(또는 로딩이 300ms 안에 끝나 안 보인 뒤)에만 폼·버튼을 보여 준다 */
  const [loaderDone, setLoaderDone] = useState(false);
  const onLoaderFinished = useCallback(() => setLoaderDone(true), []);
  const dday = useChristmasLabel();

  useEffect(() => {
    let alive = true;
    // 처음 온 사람은 세션이 없다: 익명 계정을 새로 만들고 마을을 찾으면(서버 왕복 4번) 로딩이 오래 걸려서,
    // 세션이 있는지만 먼저 보고 없으면 바로 "마을도 로그인도 없음"으로 로그인 카드를 띄운다.
    // 세션이 있는 사람(로그인했거나 예전에 익명으로 마을을 만든 사람)만 내 마을을 찾는다.
    // 방금 카카오·구글로 로그인했으면 계정 ID와 로그인 여부를 이미 안다: 세션을 다시 묻지 않고 마을만 찾는다.
    // 로그인을 마치지 못했으면 알림만 띄우고, 세션이 없는 상태로 로그인 카드를 보여 준다
    const justLoggedIn: Promise<string | null> = beforeLoad
      ? beforeLoad().catch((e: unknown) => {
          if (alive) setMessage(e instanceof Error ? e.message : "로그인하지 못했어요. 다시 시도해 주세요");
          return null;
        })
      : Promise.resolve(null);
    justLoggedIn
      .then(async (loggedInId): Promise<[Village | null, boolean]> => {
        if (loggedInId) return [await findMyVillage(loggedInId), true];
        const userId = await peekUserId();
        return userId === null ? [null, false] : Promise.all([findMyVillage(), isLoggedIn()]);
      })
      .then(([v, login]) => {
        if (!alive) return;
        setLoggedIn(login);
        setMine(v);
      })
      .catch((e) => {
        console.error(e);
        if (alive) {
          setLoggedIn(false);
          setMine(null);
          setMessage(
            e instanceof SessionRateLimitError ? e.message : "서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
          );
        }
      });
    return () => {
      alive = false;
    };
    // 처음 그릴 때 한 번만 찾는다 (beforeLoad는 같은 로그인 약속을 돌려준다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed || nicknameProblem(trimmed) || !agreed || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const village = await createVillage(trimmed);
      setLeaving(true);
      router.push(`/v/${village.code}`);
    } catch (e) {
      console.error(e);
      setMessage(
        e instanceof SessionRateLimitError ? e.message : "마을을 만들지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
      setBusy(false);
    }
  };


  const form = (
    <>
      {!loaderDone && (
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          <SantaSleighLoader loading={mine === undefined} onFinished={onLoaderFinished} />
        </div>
      )}

      {loaderDone && mine && (
        // 마을 만들기 판과 마지막 버튼이 같은 높이에서 끝나도록 판 아래쪽에 붙인다.
        // 마을 이름은 판자를 파낸 홈 안에 크림색으로 새긴다
        <div className="flex w-full flex-1 flex-col justify-end gap-[calc(var(--p)*4)]">
          <p
            // 닉네임 최대 8자("○○○○○○○○의 마을")도 한 줄에 들어가는 크기로 고정한다
            className="home-carved flex h-[calc(var(--p)*16)] items-center justify-center gap-[calc(var(--p)*3)] whitespace-nowrap text-[18px] leading-[1.3] font-bold"
          >
            <PixelIcon name="cottage" scale={2} />
            {mine.name}의 마을
          </p>
          <PixelButton
            variant="primary"
            className="w-full"
            onClick={() => {
              setLeaving(true);
              router.push(`/v/${mine.code}`);
            }}
          >
            내 마을 가기
          </PixelButton>
          {/* 휴대폰은 공유 창, 데스크톱은 공유하기 팝업 (share.ts) */}
          <PixelButton
            icon="share"
            className="w-full"
            onClick={() =>
              void tryNativeShare(mine.code).then((shared) => {
                if (!shared) setShareOpen(true);
              })
            }
          >
            친구에게 보내기
          </PixelButton>
        </div>
      )}

      {loaderDone && mine === null && loggedIn && (
        <form
          className="flex w-full flex-1 flex-col justify-end gap-[calc(var(--p)*4)]"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <PixelField
            id="home-nickname"
            label="내 닉네임"
            // 규칙에 어긋나면 글자 수 자리에 이유를 보여 준다 (판 높이가 바뀌지 않게). 나무 판 위라 빨강 대신 금색으로 읽히게
            hint={nameProblem ? <span className="text-gold">{nameProblem}</span> : `${name.length}/${NICKNAME_MAX}`}
            placeholder="마을 이름이 돼요"
            value={name}
            maxLength={NICKNAME_MAX}
            // 한글은 조합 중에 maxLength를 한 글자 넘길 수 있어서 직접 자른다
            onChange={(e) => setName(e.target.value.slice(0, NICKNAME_MAX))}
          />
          <PixelCheckbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)}>
            만 14세 이상이며,{" "}
            <Link href="/terms" className="underline decoration-1 underline-offset-[calc(var(--p)*1)]">
              이용 약관
            </Link>
            에 동의해요
          </PixelCheckbox>
          <PixelButton variant="primary" type="submit" className="w-full" disabled={!name.trim() || Boolean(nameProblem) || !agreed || busy}>
            {busy ? "만드는 중…" : "마을 만들기"}
          </PixelButton>
        </form>
      )}
    </>
  );

  /** 처음 온 사람(마을도 로그인도 없음): 표지판 대신 초대장 카드에서 카카오로 로그인한다 */
  const inviting = loaderDone && mine === null && loggedIn === false;

  const dDayTag = dday && (
    <PixelBadge icon="holly" data-twinkle className="relative z-10">
      크리스마스 {dday}
    </PixelBadge>
  );

  return (
    <main
      className="fixed inset-0 flex flex-col items-center overflow-y-auto bg-ground px-[calc(var(--p)*6)] pb-[calc(var(--p)*6)]"
      style={{ paddingTop: `calc(var(--p) * ${BACKDROP_CARD_TOP - 3})` }}
    >
      <HomeBackdrop />

      {/* 눈에 박힌 나무 표지판: 위 판자에 이름과 D-day 꼬리표, 아래도 같은 나무 판(결·옹이)에 크림 입력칸, 다리 두 개가 눈 둔덕에 꽂힌다 */}
      <section
        aria-labelledby="home-title"
        hidden={inviting}
        className={`relative flex w-full max-w-[360px] shrink-0 flex-col items-center ${leaving ? "pixel-leave" : ""}`}
      >
        <PixelPanel tone="wood" pad={0} className="relative z-10" style={{ padding: "calc(var(--p) * 2) calc(var(--p) * 8)" }}>
          <h1 id="home-title" className="text-display text-outline-ink">
            데굴레터
          </h1>
        </PixelPanel>
        {dDayTag && <div className="relative z-20 -mt-[var(--p)]">{dDayTag}</div>}
        <PixelPanel
          tone="wood"
          pad={6}
          className="home-board relative -mt-[calc(var(--p)*4)] flex w-full flex-col items-center gap-[calc(var(--p)*4)]"
          style={{ paddingTop: "calc(var(--p) * 8)" }}
        >
          <span aria-hidden className="home-snowcap" />
          <p className="shrink-0 text-caption text-center leading-[1.6]">
            친구들이 내 마을에 눈사람을 세우고{" "}
            <br />
            크리스마스에 열어 볼 편지를 남겨요
          </p>
          <div className="home-board-body">{form}</div>
        </PixelPanel>
        <div aria-hidden className="relative flex w-full justify-between px-[calc(var(--p)*15)]">
          <span className="home-post" />
          <span className="home-post" />
        </div>
        <span aria-hidden className="home-mound" />
      </section>

      {/* 표지판 밖 아래 눈밭: 공용 컴퓨터(PC방 등)에서 다음 사람이 내 마을에 들어오지 못하게 */}
      {loaderDone && mine && loggedIn && (
        <button
          type="button"
          className="home-logout text-label relative z-10 mt-[calc(var(--p)*5)] shrink-0"
          onClick={() => setLogoutOpen(true)}
        >
          <PixelIcon name="houseDoor" scale={2} />
          로그아웃
        </button>
      )}

      {inviting && (
        <InviteLogin
          variant="page"
          intro
          onTry={() => {
            setLeaving(true);
            router.push(`/v/${DEMO_VILLAGE_CODE}`);
          }}
        />
      )}
      <nav style={{ bottom: "calc(var(--p) * 3 + env(safe-area-inset-bottom, 0px))" }} className="text-caption fixed left-1/2 z-30 flex w-max -translate-x-1/2 whitespace-nowrap gap-[calc(var(--p)*2)] bg-paper px-[calc(var(--p)*3)] py-[var(--p)] text-ink">
        <Link href="/privacy">개인정보 처리방침</Link>
        <span aria-hidden>·</span>
        <Link href="/terms">이용 약관</Link>
      </nav>
      {/* 아래 개인정보·약관 링크와 겹치지 않게 그 위로 올린다 */}
      {message && <PixelToast lift={24}>{message}</PixelToast>}
      {logoutOpen && <LogoutConfirm onClose={() => setLogoutOpen(false)} />}
      {shareOpen && mine && <SharePopup code={mine.code} onClose={() => setShareOpen(false)} />}
    </main>
  );
}
