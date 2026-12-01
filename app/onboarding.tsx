import { router } from "expo-router";
import { Button, Card, Label, Page, Title, failure } from "../src/features/ui";
import { update } from "../src/services/store";
export default function Onboarding() {
  return (
    <Page>
      <Label>제발좀해</Label>
      <Title>누가 좀 지켜보면{"\n"}시작할 수 있을 때.</Title>
      <Card>
        <Label>
          할 일을 맡기면 마감 10분 전, 담당 캐릭터에게 전화가 와요. 집중하고
          싶은 순간에는 타이머를 켜세요.
        </Label>
        <Label>
          사진 한 장, 집중 완주, 또는 3초의 양심 체크로 오늘의 성적을 남겨요.
        </Label>
        <Label>
          거절하면 변명을 받아치고, 15분만 빌리면 이자로 돌아와요. 두 번 놓치면
          캐릭터가 짐을 싸요.
        </Label>
      </Card>
      <Button
        title="첫 할 일 등록"
        onPress={() =>
          update((d) => ({ ...d, onboarded: true }))
            .then(() => router.replace("/tasks/new"))
            .catch(failure)
        }
      />
    </Page>
  );
}
