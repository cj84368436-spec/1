import { Text, View } from "react-native";
import { router } from "expo-router";
import { useData } from "../src/services/store";
import { dayLabel, stage } from "../src/domain/rules";
import { characters } from "../src/content/characters";
import { line } from "../src/content/select";
import {
  Button,
  Card,
  Label,
  Page,
  Title,
  row,
  useClock,
} from "../src/features/ui";
const moods = {
  calm: ["평온", "☺️", "#DEEEE2"],
  urgent: ["조급", "😬", "#FFEBBD"],
  frenzy: ["광기", "😤", "#FFD8CC"],
};
export default function Home() {
  const data = useData(),
    now = useClock();
  const tasks = data.tasks
    .filter((t) => !t.completion)
    .sort((a, b) => a.due - b.due);
  const first = tasks[0];
  return (
    <Page tone={first ? moods[stage(first.due, now)][2] : undefined}>
      <Label>마감지도</Label>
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
            <Label>
              {c.icon} {c.name} {face}
            </Label>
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
          </Card>
        );
      })}
    </Page>
  );
}
