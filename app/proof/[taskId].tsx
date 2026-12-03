import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Image, Text, View } from "react-native";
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
  failure,
  goBack,
  useTask,
  useClock,
} from "../../src/features/ui";
import { HoldCheck } from "../../src/features/HoldCheck";
import { Proof } from "../../src/domain/types";
import { complete } from "../../src/domain/rules";
import { useData, update, snapshot } from "../../src/services/store";
import { cancel } from "../../src/services/notifications";
import { syncCallSchedule } from "../../src/services/callSchedule";
import { hasPro } from "../../src/domain/entitlements";
import { characterInfo, type CharacterInfo } from "../../src/content/characters";
import { line } from "../../src/content/select";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";

function Celebration({ info, at }: { info: CharacterInfo; at: number }) {
  const jump = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(jump, { toValue: -28, duration: 180, useNativeDriver: true }),
      Animated.spring(jump, { toValue: 0, friction: 4, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [jump]);

  return (
    <View style={{ gap: 16, alignItems: "center", paddingTop: 32, paddingBottom: 12 }}>
      <Animated.View style={{ transform: [{ translateY: jump }] }}>
        <CharacterAvatar info={info} stage="calm" size={132} />
      </Animated.View>
      <Label>{info.name}</Label>
      <Text accessibilityRole="header" style={{ color: "#20312F", fontSize: 30, lineHeight: 42, fontWeight: "800", textAlign: "center" }}>
        {line(info.id, "praise", at, info.tone)}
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
    [reward, setReward] = useState<{ at: number; offer: boolean } | null>(null),
    [showOffer, setShowOffer] = useState(false);
  const lens = useRef<CameraView>(null),
    lock = useRef(false);
  useEffect(() => {
    if (!reward?.offer || !focused) return;
    const timeout = setTimeout(() => setShowOffer(true), 1300);
    return () => clearTimeout(timeout);
  }, [reward, focused]);

  if (!task) return <Missing />;
  const id = task.id;
  const session = data.sessions.find(
    (s) => s.taskId === id && s.status !== "cancelled" && s.end <= now,
  );
  async function finish(proof: Proof) {
    const at = Date.now();
    let offer = false;
    await update((d) => {
      const next = complete(d, id, proof, at);
      if (next === d) throw Error("인증 조건 미충족");
      if (d.firstRewardSeen) return next;
      offer = !d.tasks.some((item) => item.completion) && !hasPro(d.entitlements, at);
      return { ...next, firstRewardSeen: true };
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setReward({ at, offer });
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
  const openReport = () =>
    router.replace({ pathname: "/report", params: { taskId: id } });
  if (reward) {
    const info = characterInfo(data, task.character);
    const eligible = reward.offer && !hasPro(data.entitlements, now);
    return (
      <Page tone="#E1EFE1">
        <Label>{task.title} · 완료</Label>
        <Celebration info={info} at={reward.at} />
        {showOffer && eligible ? (
          <Card>
            <Label>제발좀해 Pro</Label>
            <Text style={{ fontSize: 22, lineHeight: 31, fontWeight: "800", color: "#20312F" }}>
              방금 그 목소리 내일도 듣기 · 실제 내 지인 사진/이름/말투 넣기
            </Text>
            <Button title="스토어 보기" onPress={() => router.replace("/store")} />
            <Button secondary title="나중에" onPress={openReport} />
          </Card>
        ) : !eligible && <Button title="성적표에서 보기" onPress={openReport} />}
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
      <Button secondary title="돌아가기" disabled={busy} onPress={goBack} />
    </Page>
  );
}
