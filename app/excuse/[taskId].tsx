import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useData, update } from "../../src/services/store";
import {
  classifyExcuse,
  excuseLabel,
  excusePresets,
} from "../../src/domain/excuses";
import { canBorrow, borrowRefusalText, loanForTask } from "../../src/domain/loans";
import { recordEvent } from "../../src/domain/state";
import { excuseReplies, interestLines } from "../../src/content/excuses";
import { characterInfo } from "../../src/content/characters";
import { minuteText } from "../../src/features/time";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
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
  row,
} from "../../src/features/ui";
import type { ExcuseType } from "../../src/domain/types";

export default function Excuse() {
  const data = useData(),
    { taskId, source } = useLocalSearchParams<{
      taskId: string;
      source?: string;
    }>();
  const task = data.tasks.find((t) => t.id === taskId);
  const [text, setText] = useState(""),
    [type, setType] = useState<ExcuseType | null>(null),
    [reply, setReply] = useState<{
      type: ExcuseType;
      lines: string[];
    } | null>(null);
  if (!task) return <Missing />;
  const info = characterInfo(data, task.character);
  const borrowed = loanForTask(data, task.id);
  const borrow = canBorrow(data, task, Date.now());

  function submit() {
    if (!task) return;
    const chosen = type ?? classifyExcuse(text);
    const seed = Date.now();
    const lines = excuseReplies[info.tone][chosen];
    const answer = lines[seed % lines.length];
    const extra =
      borrowed && !borrowed.closedAt ? interestLines[info.tone][0] : undefined;
    setReply({ type: chosen, lines: extra ? [answer, extra] : [answer] });
    void update((d) =>
      recordEvent(d, {
        actionId: `excuse:${task.id}:${task.due}:${chosen}`,
        kind: "excuse",
        at: seed,
        taskId: task.id,
        characterId: task.character,
        source: source ?? "home",
        // 변명 원문은 저장하지 않고 분류 결과만 남긴다.
        excuseType: chosen,
      }),
    ).catch(failure);
  }

  return (
    <Page>
      <Label>{task.title}</Label>
      <Title>변명 변기통</Title>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <CharacterAvatar info={info} stage="frenzy" size={56} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>{info.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 14 }}>{minuteText(task.due)} 마감</Text>
          </View>
        </View>
        {source === "notification" && (
          <Label>알림에서 미루기를 눌렀어요. 미룬 횟수 1회로 기록했어요.</Label>
        )}
        <Label>왜 못 하고 있어요? 프리셋을 고르거나 직접 적어 보세요.</Label>
        <View style={row}>
          {excusePresets.map((preset) => (
            <Button
              key={preset.type}
              title={preset.label}
              secondary={type !== preset.type}
              onPress={() => setType(preset.type)}
            />
          ))}
        </View>
        <TextInput
          accessibilityLabel="변명 직접 입력"
          placeholder="예: 너무 피곤해서 내일 할게"
          placeholderTextColor={colors.muted}
          maxLength={80}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setType(null);
          }}
          style={{
            color: colors.text,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
            borderRadius: 14,
            padding: 16,
            fontSize: 17,
          }}
        />
        {text.length > 0 && type === null && (
          <Label>분류: {excuseLabel(classifyExcuse(text))}</Label>
        )}
        <Button title="받아치기" onPress={submit} />
      </Card>

      {reply && (
        <Card>
          <Label>{info.name}의 반박</Label>
          {reply.lines.map((text, i) => (
            <Text key={i} style={{ color: colors.text, fontSize: 20, fontWeight: "700", lineHeight: 30 }}>
              {text}
            </Text>
          ))}
          <Label>분류: {excuseLabel(reply.type)}</Label>
          <Button
            title="지금 하기"
            onPress={() => router.replace({ pathname: "/focus/[taskId]", params: { taskId: task.id, start: "1" } })}
          />
          <Button
            secondary
            title="15분만 딴짓 빌리기"
            disabled={!borrow.ok}
            onPress={() =>
              router.replace({ pathname: "/loan/[taskId]", params: { taskId: task.id } })
            }
          />
          {!borrow.ok && <Label>{borrowRefusalText(borrow.reason)}</Label>}
        </Card>
      )}
      <Button variant="ghost" title="닫기" onPress={goBack} />
    </Page>
  );
}
