import { useState } from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { characterInfo } from "../../src/content/characters";
import { IncomingCall } from "../../src/features/IncomingCall";
import { beginTrial, leaveTrial, trialTasks } from "../../src/domain/trial";
import { update, useData } from "../../src/services/store";
import { failure } from "../../src/features/ui";

export default function DemoCall() {
  const params = useLocalSearchParams<{ character?: string }>();
  const character = params.character === "professor" || params.character === "boss" ? params.character : "mom";
  const [due] = useState(() => Date.now() + 600000);
  const data = useData();
  if (data.onboarded) return <Redirect href="/home" />;
  if (data.trial) return <Redirect href="/trial" />;
  const start = () => void update(d => beginTrial(d, character, Date.now())).catch(failure);
  const skip = () => void update(leaveTrial).catch(failure);
  return (
    <IncomingCall
      demo
      info={characterInfo({ customCharacters: [] }, character)}
      title={trialTasks[character].title}
      due={due}
      startTitle="2분만 시작"
      onStart={start}
      onClose={skip}
      onDecline={skip}
    />
  );
}
