"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { PixelButton } from "@/shared/components/PixelButton";
import { PixelDialog } from "@/shared/components/PixelDialog";
import { SantaSleighLoader } from "@/shared/components/SantaSleighLoader";
import { completeLogin } from "../api";

/** 주소 # 뒤에 담겨 온 일회용 열쇠와 돌아갈 곳 */
type Pending = { userId: string | null; secret: string | null; returnTo: string; error: string | null };

/** 우리 사이트 안 경로만 돌아갈 곳으로 받는다 (//로 시작하면 다른 사이트) */
function safeReturnTo(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

/**
 * 처음 읽은 값. 개발 모드(StrictMode)는 화면 준비 코드를 두 번 돌리는데, 첫 번째에 주소 #을 지우므로
 * 두 번째에 다시 읽으면 열쇠가 비어 있다. 카카오·구글에서 돌아오면 페이지가 새로 열리므로 한 번 읽은 값을 그대로 쓴다.
 */
let readOnce: Pending | null = null;

/**
 * 주소 # 을 읽는다 (화면을 그리는 도중에도 불리므로 읽기만 한다).
 * 주소창에서 지우는 일은 화면을 그린 뒤 effect가 한다: 그리는 도중 history를 바꾸면 Next 라우터 상태도 같이 바뀌어
 * React가 "다른 화면을 그리는 중에 라우터를 바꾼다"고 경고한다.
 */
function readPending(): Pending {
  if (readOnce) return readOnce;
  const params = new URLSearchParams(window.location.hash.slice(1));
  readOnce = {
    userId: params.get("userId"),
    secret: params.get("secret"),
    returnTo: safeReturnTo(params.get("returnTo")),
    error: params.get("error"),
  };
  return readOnce;
}

const noSubscribe = () => () => {};

type Props = {
  /**
   * 첫 화면(/)으로 돌아가는 로그인이면 이 화면 대신 첫 화면을 바로 그린다.
   * finishLogin을 첫 화면에 넘기면, 첫 화면의 썰매 로딩 하나가 "로그인 확인 → 내 마을 찾기"를 이어서 맡는다
   * (로그인 창 → 첫 화면 썰매가 따로 뜨지 않게).
   */
  home: (finishLogin: () => Promise<string>) => ReactNode;
};

/**
 * 카카오·구글에서 돌아온 뒤의 화면. 주소 # 뒤의 일회용 열쇠로 세션을 만든다.
 * - 첫 화면으로 돌아가면: 첫 화면을 그대로 그리고 로그인을 마친다 (주소는 /로 바꾼다)
 * - 다른 곳(친구 마을)으로 돌아가면: 썰매 로딩을 띄우고 로그인을 마친 뒤 그곳으로 간다
 * 서버는 주소 #을 모르므로 일단 첫 화면으로 그려 보내고(빈 화면 없이 썰매가 바로 보이게),
 * 브라우저에서 #을 읽은 뒤 친구 마을로 돌아가는 로그인이면 썰매 로딩 화면으로 바꾼다.
 */
export function LoginDone({ home }: Props) {
  const router = useRouter();
  /**
   * 친구 마을 등 첫 화면이 아닌 곳으로 돌아가는 로그인인지.
   * 서버는 주소 #을 모르니 false(첫 화면)로 그리고, 브라우저에서 #을 읽어 다르면 그 자리에서 다시 그린다
   */
  const away = useSyncExternalStore(
    noSubscribe,
    () => readPending().returnTo !== "/",
    () => false,
  );
  const [error, setError] = useState<string | null>(null);
  // 열쇠는 한 번만 쓸 수 있다. 개발 모드(StrictMode)가 effect를 두 번 돌려도 처음 만든 약속을 다시 돌려준다.
  // 로그인한 계정 ID를 돌려줘서, 첫 화면이 세션을 다시 묻지 않고 바로 내 마을을 찾게 한다
  const [finishLogin] = useState(() => {
    let finishing: Promise<string> | null = null;
    return () => {
      finishing ??= (async () => {
        // 첫 화면의 effect가 먼저 부를 수 있어서, 처음 부를 때 주소 #을 읽는다 (브라우저에서만 불린다)
        const pending = readPending();
        const { userId, secret } = pending;
        if (!userId || !secret) throw new Error(pending.error ?? "로그인하지 못했어요");
        try {
          await completeLogin(userId, secret);
        } catch (e) {
          console.error(e);
          throw new Error("로그인하지 못했어요. 다시 시도해 주세요");
        }
        return userId;
      })();
      return finishing;
    };
  });

  useEffect(() => {
    // 열쇠가 주소창·방문 기록에 남지 않게 지운다 (값은 readPending이 이미 읽어 두었다)
    const { returnTo } = readPending();
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    if (returnTo === "/") {
      // 첫 화면 컴포넌트를 그대로 둔 채 주소만 /로 바꾼다 (다시 그리면 썰매가 처음부터 다시 뜬다).
      // 화면을 처음 그린 직후에는 Next 라우터가 주소를 원래대로 덮어쓸 수 있어서, 로그인을 마친 뒤에 바꾼다
      void finishLogin()
        .catch(() => undefined)
        .finally(() => window.history.replaceState(null, "", "/"));
      return;
    }
    finishLogin()
      .then(() => router.replace(returnTo))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "로그인하지 못했어요"));
    // 마운트할 때 한 번만 로그인을 마친다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!away) return <>{home(finishLogin)}</>;

  return (
    <main className="fixed inset-0 flex items-center justify-center bg-ground px-4">
      {error ? (
        // 다른 확인 창과 같은 공용 창(크기·여백·베일)
        <PixelDialog title="로그인하지 못했어요" hideHeader closeOnVeil={false} onClose={() => router.replace("/")}>
          <div className="flex flex-col items-center gap-[calc(var(--p)*4)] px-[calc(var(--p)*2)] pb-[calc(var(--p)*1)] pt-[calc(var(--p)*3)] text-center break-keep">
            <p className="text-body">{error}</p>
            <PixelButton variant="primary" className="w-full" onClick={() => router.replace("/")}>
              처음으로
            </PixelButton>
          </div>
        </PixelDialog>
      ) : (
        <div className="w-full max-w-[360px]">
          {/* 끝나면 바로 다음 화면으로 넘어가므로 썰매가 빠져나가는 동작은 기다리지 않는다 */}
          <SantaSleighLoader loading label="산타가 로그인을 확인하고 있어요" />
        </div>
      )}
    </main>
  );
}
