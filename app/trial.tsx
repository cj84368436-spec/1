import { RewardGuests } from "../src/features/RewardGuests";
import { useEffect } from "react";
import { Redirect, router } from "expo-router";
import { Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { characterInfo } from "../src/content/characters";
import { withJosa } from "../src/content/josa";
import { line } from "../src/content/select";
import { leaveTrial, stampTrial, trialTasks } from "../src/domain/trial";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { Button, Card, Label, Page, Title, colors, failure, useClock } from "../src/features/ui";
import { numericFont } from "../src/features/theme";
import { useScreenAwake } from "../src/services/awake";
import { useData, update } from "../src/services/store";

export default function Trial() {
  const data = useData();
  const { trial } = data;
  const now = useClock();
  useScreenAwake("jebal-trial");
  useEffect(() => {
    if (!trial || trial.completedAt !== undefined || now < trial.end) return;
    let stamped = false;
    void update(d => {
      const next = stampTrial(d, now);
      stamped = next !== d;
      return next;
    }).then(() => {
      if (stamped) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }).catch(failure);
  }, [now, trial]);

  if (!trial) return <Redirect href={data.onboarded ? "/home" : "/onboarding"} />;
  const info = characterInfo(data, trial.character);
  const seconds = Math.max(0, Math.ceil((trial.end - now) / 1000));
  const done = trial.completedAt !== undefined;
  return (
    <Page>
      <Label>{withJosa(info.name, "와/과")} 함께한 첫 체험</Label>
      <Title>{done ? "첫 완료 도장" : "딱 2분만 해봐요"}</Title>
      <Card tone={done ? colors.successTint : colors.primaryTint}>
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 120, now: Math.max(0, 120 - seconds) }}
          style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface }}>
          <View style={{ height: 8, borderRadius: 4, width: (Math.max(0,120-seconds)/1.2 + "%") as `${number}%`, backgroundColor: done ? colors.success : colors.primary }} />
        </View>
        <View style={{ alignItems: "center" }}><CharacterAvatar info={info} stage={done ? "calm" : "urgent"} size={132} /></View>
        {done ? <>
          <View style={{ alignSelf: "center", alignItems: "center", borderWidth: 3, borderRadius: 12,
            borderColor: colors.success, paddingVertical: 6, paddingHorizontal: 18, transform: [{ rotate: "-5deg" }] }}>
            <Text style={{ color: colors.success, fontWeight: "900", fontSize: 24 }}>2분 완주</Text>
            <Text style={{ color: colors.success }}>{new Date(trial.end).toLocaleDateString("ko-KR")}</Text>
          </View>
          <Title>{line(info.tone, "praise", trial.end)}</Title>
        </> : <>
          <Text style={{ ...numericFont, color: colors.text, fontSize: 52, fontWeight: "800", textAlign: "center", fontVariant: ["tabular-nums"] }}>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </Text>
          <Label>{trialTasks[trial.character].step}</Label>
        </>}
      </Card>
      {done
        ? <Button title="오늘 해낸 일 보기" onPress={() => void update(leaveTrial)
            .then(() => router.replace("/today")).catch(failure)} />
        : <Button variant="ghost" title="체험 건너뛰기" onPress={() => void update(leaveTrial).catch(failure)} />}
      {done && <RewardGuests data={data} now={now} beforeOpen={async () => {
        try { await update(leaveTrial); return true; }
        catch { failure(); return false; }
      }}/>}
    </Page>
  );
}
