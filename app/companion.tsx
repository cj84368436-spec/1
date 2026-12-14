import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Card, colors, Label, Page, Title, goBack, useClock } from "../src/features/ui";
import { CharacterAvatar } from "../src/features/CharacterAvatar";
import { characterInfo } from "../src/content/characters";
import { companionPlan, levels, reminders } from "../src/domain/companion";
import { paidCharacters, ownsCharacter } from "../src/domain/entitlements";
import { quietAt } from "../src/domain/callPolicy";
import { stage } from "../src/domain/rules";
import { currentLevel, floatingId, startFloat, stopFloat } from "../src/services/companion";
import { useData } from "../src/services/store";

export default function Companion() {
  const data = useData();
  const now = useClock();
  const {taskId} = useLocalSearchParams<{taskId?: string}>();
  const active = floatingId();
  const [level, setLevel] = useState(currentLevel);
  const [message, setMessage] = useState("");
  const task = data.tasks.find(t => t.id === (taskId || active));
  const plan = task && companionPlan(data, task.id, now, level);
  const locked = paidCharacters.filter(c=>!ownsCharacter(data.entitlements,c,now));
  const [sample,setSample] = useState(0);
  const guest = locked[sample % locked.length];
  const web = Platform.OS === "web";
  return <Page>
    <View style={{flexDirection:"row", alignItems:"center", justifyContent:"space-between"}}>
      <Title>화면 위 잔소리</Title><Button variant="ghost" title="닫기" onPress={goBack} />
    </View>
    {task && plan ? <>
      <Card tone={colors.primaryTint}>
        <Text style={{fontSize:18, fontWeight:"800",color:colors.text}}>{task.title}</Text>
        <View style={{flexDirection:"row",alignItems:"center"}}>
          <CharacterAvatar info={characterInfo(data,task.character)} stage={stage(task.due,now)} size={96}/>
          <Text style={{flex:1,backgroundColor:colors.surface,color:colors.text,padding:16,borderRadius:20,fontSize:16,lineHeight:23}}>
            {plan[task.due <= now ? "late" : task.due-now <= 600000 ? "last" : stage(task.due,now)][0]}
          </Text>
        </View>
      </Card>
      <View style={{flexDirection:"row",gap:8}}>
        {levels.map(l => <Pressable key={l} accessibilityRole="radio" accessibilityState={{checked:level===l}}
          onPress={()=>setLevel(l)} style={{flex:1,minHeight:48,borderRadius:16,alignItems:"center",justifyContent:"center",
            backgroundColor:level===l ? colors.primary : colors.surface}}>
          <Text style={{fontWeight:"700",color:level===l ? colors.onPrimary : colors.text}}>{l}</Text>
        </Pressable>)}
      </View>
      <Label>{web ? "웹에서는 이 앱 안에서만 미리 볼 수 있어요." : "다른 앱 위에 표시를 허용하면 이 일을 끝낼 때까지 캐릭터가 따라다녀요. 배터리 사용량이 늘 수 있어요."}</Label>
      <Label>끌어서 옮기고, 누르면 앱으로 돌아와요. ×로 언제든 끌 수 있어요. 집중·방해 금지 시간에는 쉬어요.</Label>
      {active && active!==task.id && <Label>시작하면 지금 떠 있는 캐릭터를 교체해요.</Label>}
      {(quietAt(data.settings,now) || plan.pause>now) && <Label>지금은 쉬는 시간이에요. 쉬는 시간이 끝나면 나타나요.</Label>}
      <Button title={web ? "앱 안에서 미리보기" : "이 일에 잔소리 켜기"} onPress={()=>{
        try {
          const reason = startFloat(data,task.id,level);
          if (reason) setMessage(reason); else router.replace("/home");
        } catch { setMessage("설정에서 제발좀해의 다른 앱 위에 표시 권한을 확인해 주세요."); }
      }}/>
    </> : <Label>홈에서 할 일을 등록한 뒤 담당 캐릭터의 잔소리를 켜 주세요. 완료하거나 음소거한 일에는 켤 수 없어요.</Label>}
    {!!message && <Label>{message}</Label>}
    {active && <Button secondary title="화면 위 잔소리 종료" onPress={()=>{stopFloat();goBack();}}/>}
    {guest && <View style={{gap:8,marginTop:16}}>
      <Label>캐릭터 팩 미리보기 · {characterInfo(data, guest).name}</Label>
      <Pressable accessibilityRole="button" accessibilityLabel="다음 캐릭터 미리보기" onPress={()=>setSample(i=>i+1)}
        style={{flexDirection:"row",alignItems:"center",gap:12,minHeight:80}}>
        <CharacterAvatar info={characterInfo(data,guest)} stage="urgent" size={72}/>
        <Text style={{flex:1,color:colors.text,fontWeight:"700",lineHeight:22}}>{reminders[guest]}</Text>
        <Text style={{color:colors.primary,fontSize:24}}>›</Text>
      </Pressable>
    </View>}
    <Button variant="ghost" title="캐릭터와 팩 둘러보기" onPress={()=>router.push("/store")}/>
  </Page>;
}
