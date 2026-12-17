import { useEffect, useState } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { characterInfo } from "../content/characters";
import { companionPlan, overlayFace } from "../domain/companion";
import { quietAt } from "../domain/callPolicy";
import { stage } from "../domain/rules";
import { currentLevel, floatingId, stopFloat, syncFloat } from "../services/companion";
import { useData } from "../services/store";
import { CharacterAvatar } from "./CharacterAvatar";
import { colors, useClock } from "./ui";

export function CompanionLayer() {
  const data = useData();
  useEffect(() => { syncFloat(data); }, [data]);
  return Platform.OS === "web" ? <Preview/> : null;
}

function Preview() {
  const data = useData(), now = useClock();
  const {width,height} = useWindowDimensions();
  const [position, move] = useState({x:12,y:160});
  const [drag, setDrag] = useState<{x:number;y:number}|null>(null);
  const [index, setIndex] = useState(0);
  const id = floatingId();
  const task = data.tasks.find(t => t.id === id);
  const plan = task && companionPlan(data,task.id,now,currentLevel());
  const hidden = !plan || plan.pause > now || quietAt(data.settings, now);
  const phase = task && (task.due <= now ? "late" : task.due-now <= 600000 ? "last" : stage(task.due,now));
  useEffect(() => {
    setIndex(0);
    if (hidden) return;
    const timer = setInterval(() => setIndex(i => i + 1), 12000);
    return () => clearInterval(timer);
  }, [id, phase, hidden, plan?.cue.initial, plan?.level]);
  if (!task || !plan || !phase || hidden) return null;
  const mood = overlayFace(plan, now);
  const lines = plan[phase];
  return <View pointerEvents="box-none" style={{position:"absolute",width:192,
    left:Math.max(0,Math.min(position.x,width-192)),top:Math.max(0,Math.min(position.y,height-250))}}>
    <Text style={{backgroundColor:colors.primaryTint,color:colors.text,borderRadius:16,padding:12,fontWeight:"700"}}>{lines[index % lines.length]}</Text>
    <View pointerEvents="box-none" style={{flexDirection:"row"}}>
      <View accessibilityLabel="화면 위 캐릭터" onStartShouldSetResponder={()=>true}
        onResponderGrant={e=>setDrag({x:e.nativeEvent.pageX-position.x,y:e.nativeEvent.pageY-position.y})}
        onResponderMove={e=>{if(drag) move({x:e.nativeEvent.pageX-drag.x,y:e.nativeEvent.pageY-drag.y});}}
        onResponderRelease={()=>setDrag(null)}>
        <CharacterAvatar info={characterInfo(data,task.character)} stage={mood} size={88}/>
      </View>
      <Pressable accessibilityLabel="잔소리 종료" accessibilityRole="button" onPress={()=>{stopFloat();setDrag(null);move({...position});}}
        style={{backgroundColor:colors.primary,borderRadius:22,width:44,height:44,alignItems:"center",justifyContent:"center"}}>
        <Text style={{color:"white",fontSize:22}}>×</Text>
      </Pressable>
    </View>
  </View>;
}
