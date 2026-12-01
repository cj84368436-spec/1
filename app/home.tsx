import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { File } from "expo-file-system";
import { useData, update } from "../src/services/store";
import { dayLabel, remove, stage, uncomplete } from "../src/domain/rules";
import { characters } from "../src/content/characters";
import { line } from "../src/content/select";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { cancel } from "../src/services/notifications";
import { Task } from "../src/domain/types";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  failure,
  row,
  useClock,
} from "../src/features/ui";
const moods = {
  calm: ["평온", "☺️", "#DEEEE2"],
  urgent: ["조급", "😬", "#FFEBBD"],
  frenzy: ["광기", "😤", "#FFD8CC"],
};
/** 지운 할 일의 인증 사진 파일도 같이 치운다(참조가 사라지므로). */
function dropPhoto(task: Task) {
  if (task.completion?.proof.kind !== "photo") return;
  try {
    const file = new File(task.completion.proof.uri);
    if (file.exists) file.delete();
  } catch {
    // 파일이 이미 없거나 지울 수 없어도 할 일 삭제는 그대로 진행한다.
  }
}
export default function Home() {
  const data = useData(),
    now = useClock(),
    [showDone, setShowDone] = useState(false);
  const tasks = data.tasks
    .filter((t) => !t.completion)
    .sort((a, b) => a.due - b.due);
  const done = data.tasks
    .filter((t) => t.completion)
    .sort((a, b) => b.completion!.at - a.completion!.at);
  const first = tasks[0];
  const drop = (t: Task) =>
    Alert.alert(
      "할 일을 지울까요?",
      `"${t.title}" 을(를) 지우면 그 집중·완료 기록도 함께 사라져요.`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "지우기",
          style: "destructive",
          onPress: () => {
            const pending = data.sessions.filter(
              (s) => s.taskId === t.id && s.notification,
            );
            void update((d) => remove(d, t.id))
              .then(() => {
                dropPhoto(t);
                void cancel(t.notification).catch(() => {});
                pending.forEach((s) => void cancel(s.notification).catch(() => {}));
              })
              .catch(failure);
          },
        },
      ],
    );
  const undo = (t: Task) =>
    Alert.alert(
      "완료를 취소할까요?",
      `"${t.title}" 을(를) 다시 할 일로 되돌려요. 이미 남긴 인증은 지워져요.`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "되돌리기",
          style: "destructive",
          onPress: () => {
            void update((d) => uncomplete(d, t.id)).catch(failure);
          },
        },
      ],
    );
  return (
    <Page tone={first ? moods[stage(first.due, now)][2] : undefined}>
      <Label>제발좀해</Label>
      <Title>내 할 일</Title>
      <View style={row}>
        <Button
          title="＋ 할 일 등록"
          onPress={() => router.push("/tasks/new")}
        />
        <Button
          secondary
          title="주간 성적표"
          onPress={() => router.push("/report")}
        />
      </View>
      {!first && (
        <Card>
          <Label>남은 할 일이 없어요. 새 할 일을 등록해 보세요.</Label>
        </Card>
      )}
      {tasks.map((t) => {
        const s = stage(t.due, now),
          [name, face] = moods[s],
          c = characters[t.character],
          mins = Math.ceil(Math.abs(t.due - now) / 60000);
        return (
          <Card key={t.id}>
            <Label>
              {dayLabel(t.due, now)}　·　{mins}분{" "}
              {t.due >= now ? "남음" : "초과"}　·　{name}
            </Label>
            <Text style={{ fontSize: 24, fontWeight: "800" }}>{t.title}</Text>
            <Label>
              {t.category}　·　{new Date(t.due).toLocaleString("ko-KR")}
            </Label>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <CharacterAvatar character={t.character} stage={s} size={44} />
              <Label>
                {c.name} {face}
              </Label>
            </View>
            <Label>{line(t.character, s, t.createdAt)}</Label>
            <Button
              title="지금 채찍질 받기"
              onPress={() => router.push("/call/" + t.id)}
            />
            <View style={row}>
              <Button
                secondary
                title="집중 타이머"
                onPress={() => router.push("/focus/" + t.id)}
              />
              <Button
                secondary
                title="완료 인증"
                onPress={() => router.push("/proof/" + t.id)}
              />
            </View>
            <Button secondary title="이 할 일 지우기" onPress={() => drop(t)} />
          </Card>
        );
      })}
      <Card>
        <Button
          secondary
          title={
            showDone ? "완료한 일 접기" : "완료한 일 " + done.length + "건 보기"
          }
          onPress={() => setShowDone((v) => !v)}
        />
        {showDone && done.length === 0 && (
          <Label>아직 완료한 일이 없어요.</Label>
        )}
        {showDone &&
          done.map((t) => (
            <View key={t.id} style={{ gap: 6, paddingTop: 4 }}>
              <Label>
                {t.completion!.at > t.due ? "지각 완료" : "완료"}　·　
                {new Date(t.completion!.at).toLocaleString("ko-KR")}
              </Label>
              <Text style={{ fontSize: 18, fontWeight: "700" }}>{t.title}</Text>
              <View style={row}>
                <Button
                  secondary
                  title="내 인증 보기"
                  onPress={() =>
                    router.push({
                      pathname: "/report",
                      params: { taskId: t.id },
                    })
                  }
                />
                <Button
                  secondary
                  title="완료 취소"
                  onPress={() => undo(t)}
                />
              </View>
            </View>
          ))}
      </Card>
    </Page>
  );
}
