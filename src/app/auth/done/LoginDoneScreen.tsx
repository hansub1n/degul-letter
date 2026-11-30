"use client";

import { LoginDone } from "@/domains/auth";
import { HomeScreen } from "@/domains/village";

/**
 * 첫 화면으로 돌아가는 로그인은 첫 화면을 그대로 그리고, 첫 화면의 썰매 로딩이 로그인 마무리까지 이어서 맡는다.
 * 서버에서 첫 화면을 미리 그려 보내서, 돌아오자마자 빈 화면 없이 썰매가 보인다.
 */
export function LoginDoneScreen() {
  return <LoginDone home={(finishLogin) => <HomeScreen beforeLoad={finishLogin} />} />;
}
