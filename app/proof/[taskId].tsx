import { RewardGuests } from "../../src/features/RewardGuests";
import { comeback, delays } from "../../src/domain/reaction";
import { measure } from "../../src/qaMetrics";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert, Animated, Image, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File, Paths } from "expo-file-system";
import { useIsFocused } from "@react-navigation/native";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Card,
  Label,
  Missing,
  Page,
  Title,
  colors,
  failure,
  goBack,
  useTask,
  useClock,
} from "../../src/features/ui";
import { HoldCheck } from "../../src/features/HoldCheck";
import { Proof } from "../../src/domain/types";
import { complete } from "../../src/domain/rules";
import { isRunaway } from "../../src/domain/state";
import { useData, update, snapshot } from "../../src/services/store";
import { cancel } from "../../src/services/notifications";
import { syncCallSchedule } from "../../src/services/callSchedule";
import { characterInfo, type CharacterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { line } from "../../src/content/select";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";

function Celebration({ info, at, count, away = false }: {
  info: CharacterInfo; at: number; count: number; away?: boolean;
}) {
  const burst = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (away) return;
    let active = true;
    const animation = Animated.timing(burst, { toValue: 1, duration: 820, useNativeDriver: true });
    const stop = () => {
      active = false;
      animation.stop();
      burst.setValue(1);
    };
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", on => { if (on) stop(); });
    void AccessibilityInfo.isReduceMotionEnabled().then(on => {
      if (!active || on) return;
      burst.setValue(0);
      animation.start();
    }).catch(() => {});
    return () => { sub.remove(); stop(); };
  }, [burst, away]);

  const jump = burst.interpolate({ inputRange:[0,0.32,0.6,0.78,1], outputRange:[0,-22,0,-6,0] });
  return (
    <View style={{ gap: 16, alignItems: "center", paddingTop: 32, paddingBottom: 12 }}>
      {away ? (
        <View
          accessible
          accessibilityLabel={`${info.name} 자리 비움`}
          style={{
            width: 120, height: 120, borderRadius: 60, borderWidth: 2, borderStyle: "dashed",
            borderColor: colors.border, alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.muted, fontWeight: "700" }}>빈자리</Text>
        </View>
      ) : (
        <View style={{ width:196, height:196, borderRadius:98, backgroundColor:"#DAF8ED",
          alignItems:"center", justifyContent:"center" }}>
          {[-1,1].flatMap(side => [0,1,2].map(i => (
            <Animated.Text key={side + "/" + i} accessible={false} style={{
              position:"absolute", color:["#6542D8","#087F6C","#C65B00"][i], fontSize: i === 1 ? 26 : 18,
              transform:[
                {translateX:burst.interpolate({inputRange:[0,1],outputRange:[0,side * [76,102,88][i]]})},
                {translateY:burst.interpolate({inputRange:[0,1],outputRange:[0,[-76,-18,50][i]]})},
                {scale:burst},
              ],
            }}>✦</Animated.Text>
          )))}
          <Animated.View style={{ transform: [{ translateY: jump }] }}>
            <CharacterAvatar info={info} stage="calm" size={164} />
          </Animated.View>
        </View>
      )}
      <Label>{away ? info.name + " · 자리 비움" : info.name}</Label>
      <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 30, lineHeight: 42, fontWeight: "800", textAlign: "center" }}>
        {away
          ? `${withJosa(info.name, "은/는")} 아직 자리에 없어요. 그래도 하나 끝냈어요.`
          : count ? comeback[info.tone] : line(info.id, "praise", at, info.tone)}
      </Text>
    </View>
  );
}

export default function ProofScreen() {
  const task = useTask(),
    data = useData(),
    now = useClock(),
    focused = useIsFocused();
  const [permission, request] = useCameraPermissions(),
    [camera, setCamera] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [reward, setReward] = useState<number | null>(null);
  const firstReward = useRef(false);
  const lens = useRef<CameraView>(null),
    lock = useRef(false);

  if (!task) return <Missing />;
  const id = task.id;
  const session = data.sessions.find(
    (s) => s.taskId === id && s.status !== "cancelled" && s.end <= now,
  );
  async function finish(proof: Proof) {
    const at = Date.now();
    await update((d) => {
      const next = complete(d, id, proof, at);
      if (next === d) throw Error("인증 조건 미충족");
      firstReward.current = !d.firstRewardSeen;
      return { ...next, firstRewardSeen: true };
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    measure("success");
    setReward(at);
    void syncCallSchedule().catch(() => {});
    const saved = snapshot().tasks.find((t) => t.id === id);
    void cancel(saved?.notification).catch(() => {});
    // 사진·양심 체크로 먼저 끝냈으면 아직 안 울린 집중 종료 알림은 지운다.
    for (const s of snapshot().sessions)
      if (s.taskId === id && s.notification && s.end > Date.now())
        void cancel(s.notification).catch(() => {});
    // 도파민 사채로 빌린 일을 끝냈으면 남은 이자 재촉도 취소한다.
    for (const loan of snapshot().loans)
      if (loan.taskId === id)
        loan.ticks.forEach((tick) =>
          void cancel(tick.notification).catch(() => {}),
        );
  }
  async function submit(proof?: Proof) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    let photo: File | undefined;
    try {
      if (proof) await finish(proof);
      else {
        const picture = await lens.current?.takePictureAsync({ quality: 0.7 });
        if (!picture) throw Error("촬영 오류");
        photo = new File(Paths.document, randomUUID() + ".jpg");
        new File(picture.uri).move(photo);
        await finish({ kind: "photo", uri: photo.uri });
      }
    } catch {
      if (
        photo?.exists &&
        !snapshot().tasks.some(
          (t) =>
            t.completion?.proof.kind === "photo" &&
            t.completion.proof.uri === photo?.uri,
        )
      )
        photo.delete();
      failure();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function openCamera() {
    if (permission?.granted || (await request()).granted) {
      setReady(false);
      setCamera(true);
    } else
      Alert.alert(
        "카메라 권한이 필요해요",
        "기기 설정에서 허용하거나 다른 인증 방식을 선택해 주세요.",
      );
  }
  if (reward !== null) {
    const info = characterInfo(data, task.character);
    const { count } = delays(data, task, reward);
    return (
      <Page>
        <Text style={{ color: colors.success, fontSize: 16, fontWeight: "700" }}>{task.title} · 완료</Text>
        <Celebration info={info} at={reward} count={count} away={isRunaway(data, task.character)} />
        <Card tone={colors.primaryTint}>
          {count > 0 && <Label>{count}번 미뤘어도 결국 해냈어요.</Label>}
          <Text style={{color:colors.text,fontWeight:"800",fontSize:18}}>오늘 {data.tasks.filter(t=>t.completion && new Date(t.completion.at).toDateString()===new Date(reward).toDateString()).length}개 완료</Text>
          <Label>{reward > task.due ? "늦어도 끝까지 해냈어요. 이 일의 잔소리는 여기까지!" : "마감 전에 끝냈어요. 이 일의 잔소리는 여기까지!"}</Label>
        </Card>
        <Button title="오늘 해낸 일 보기" onPress={() => router.replace("/today")} />
        {firstReward.current && <RewardGuests data={data} now={now}/>}
      </Page>
    );
  }
  return (
    <Page>
      <Label>{task.title}</Label>
      <Title>완료 인증</Title>
      {task.completion ? (
        <Card>
          <Label>
            {task.completion.at > task.due ? "지각 완료" : "완료"}　·　
            {new Date(task.completion.at).toLocaleString("ko-KR")}
          </Label>
          {task.completion.proof.kind === "photo" && task.completion.proof.uri && (
            <Image
              source={{ uri: task.completion.proof.uri }}
              accessibilityLabel="내가 찍은 인증 사진"
              style={{ width: "100%", height: 280, borderRadius: 14 }}
              resizeMode="cover"
            />
          )}
          <Button
            title="성적표에서 보기"
            onPress={() =>
              router.replace({ pathname: "/report", params: { taskId: id } })
            }
          />
        </Card>
      ) : camera && focused ? (
        <Card>
          <CameraView
            ref={lens}
            facing="back"
            style={{ height: 340 }}
            onCameraReady={() => setReady(true)}
            onMountError={() => {
              setCamera(false);
              failure();
            }}
          />
          <Button
            title="촬영하고 인증"
            disabled={busy || !ready}
            onPress={() => submit()}
          />
          <Button
            secondary
            title="다른 방식 선택"
            disabled={busy}
            onPress={() => setCamera(false)}
          />
        </Card>
      ) : (
        <>
          <Button
            title="카메라로 즉석 촬영"
            disabled={busy}
            onPress={() => openCamera().catch(failure)}
          />
          <Button
            secondary
            title={session ? "집중 완주로 인증" : "집중 타이머로 이동"}
            disabled={busy}
            onPress={() =>
              session
                ? submit({ kind: "focus", sessionId: session.id })
                : router.push("/focus/" + id)
            }
          />
          <HoldCheck
            disabled={busy}
            onComplete={() => submit({ kind: "hold" })}
          />
        </>
      )}
      <Button variant="ghost" title="돌아가기" disabled={busy} onPress={goBack} />
    </Page>
  );
}
