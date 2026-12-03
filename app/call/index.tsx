import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { characterInfo } from "../../src/content/characters";
import { IncomingCall } from "../../src/features/IncomingCall";

const samples = { mom: "방 정리하기", professor: "논문 서론 쓰기", boss: "주간 보고서 보내기" };

export default function DemoCall() {
  const params = useLocalSearchParams<{ character?: string }>();
  const character = params.character === "professor" || params.character === "boss" ? params.character : "mom";
  const [due] = useState(() => Date.now() + 600000);
  const firstTask = () => router.replace({ pathname: "/tasks/new", params: { first: "1", character } });
  return (
    <IncomingCall
      demo
      info={characterInfo({ customCharacters: [] }, character)}
      title={samples[character]}
      due={due}
      startTitle="내일 할 일 등록하기"
      onStart={firstTask}
      onClose={firstTask}
      onDecline={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/onboarding");
      }}
    />
  );
}
