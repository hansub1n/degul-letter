"use client";

import dynamic from "next/dynamic";
import { HomeScreen } from "@/domains/village";

// 주소 #(일회용 열쇠)은 서버가 모르므로 로그인 마무리 화면은 브라우저에서만 그린다
const LoginDone = dynamic(() => import("@/domains/auth").then((m) => m.LoginDone), { ssr: false });

/** 첫 화면으로 돌아가는 로그인은 첫 화면을 그대로 그리고, 첫 화면의 썰매 로딩이 로그인 마무리까지 이어서 맡는다 */
export function LoginDoneScreen() {
  return <LoginDone home={(finishLogin) => <HomeScreen beforeLoad={finishLogin} />} />;
}
