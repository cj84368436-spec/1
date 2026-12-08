import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useData, update } from "../../src/services/store";
import { assignCharacter, ownsCharacter } from "../../src/domain/entitlements";
import { characterInfo } from "../../src/content/characters";
import { withJosa } from "../../src/content/josa";
import { CharacterAvatar } from "../../src/features/CharacterAvatar";
import {
  Button,
  Card,
  Label,
  Missing,
  Page,
  Title,
  failure,
  goBack,
  useClock,
  useTask,
} from "../../src/features/ui";
import { presetCharacters, type CharacterId } from "../../src/domain/types";

export default function Assign() {
  const task = useTask(),
    data = useData(),
    now = useClock(),
    { taskId } = useLocalSearchParams<{ taskId: string }>();
  if (!task) return <Missing />;
  const all: CharacterId[] = [
    ...presetCharacters,
    ...data.customCharacters.map((c) => c.id),
  ];
  const candidates = all.filter((id) =>
    ownsCharacter(data.entitlements, id, now),
  );

  return (
    <Page>
      <Label>{task.title}</Label>
      <Title>담당 변경</Title>
      <Card>
        <Label>
          지금 담당은 {withJosa(characterInfo(data, task.character).name, "이에요/예요")}. 사용할 수
          있는 캐릭터 중에서 고르세요.
        </Label>
        {candidates.map((id) => {
          const info = characterInfo(data, id);
          const current = id === task.character;
          return (
            <View
              key={id}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <CharacterAvatar info={info} stage="calm" size={44} />
              <View style={{ flex: 1 }}>
                <Label>
                  {info.name}
                  {current ? " · 지금 담당" : ""}
                </Label>
              </View>
              <Button
                secondary
                title="맡기기"
                disabled={current}
                onPress={() =>
                  void update((d) => assignCharacter(d, taskId, id, Date.now()))
                    .then(() => router.dismissTo("/home"))
                    .catch(failure)
                }
              />
            </View>
          );
        })}
      </Card>
      <Button secondary title="스토어에서 더 열기" onPress={() => router.push("/store")} />
      <Button variant="ghost" title="돌아가기" onPress={goBack} />
    </Page>
  );
}
