import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { characterInfo } from "../content/characters";
import { characterPacks } from "../content/store";
import { ownsCharacter } from "../domain/entitlements";
import type { Data, PresetCharacter } from "../domain/types";
import { CharacterAvatar } from "./CharacterAvatar";
import { colors } from "./theme";

const shortNames: Partial<Record<PresetCharacter, string>> = {
  boss: "팀장님", coach: "관장님", roommate: "룸메", ex: "전 애인",
};

export function RewardGuests({ data, now, beforeOpen }: {
  data: Data; now: number; beforeOpen?: () => Promise<boolean>;
}) {
  const guests = characterPacks.filter(p => !ownsCharacter(data.entitlements, p.character, now));
  if (!guests.length) return null;
  return <View style={{ gap: 10, marginTop: 8 }}>
    <Text style={{color: colors.text, fontWeight:"800", fontSize:17}}>누구한테 칭찬받아 볼까?</Text>
    <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
      {guests.map(({character}) => {
        const info = characterInfo(data,character);
        return <Pressable key={character} accessibilityRole="button"
          accessibilityLabel={info.name + " 칭찬 미리보기"}
          onPress={async () => {
            if (beforeOpen && !await beforeOpen()) return;
            router.push({pathname:"/characters/sample",params:{character,scene:"praise"}});
          }}
          style={({pressed})=>({alignItems:"center", justifyContent:"center",flexGrow:1,
            minWidth:64, maxWidth:108, paddingVertical:8, gap:4, borderRadius:18,
            backgroundColor:pressed ? colors.primaryTint : colors.surface})}>
          <CharacterAvatar info={info} stage="calm" size={56}/>
          <Text style={{fontSize:14,color:colors.accentInk,fontWeight:"700"}}>{shortNames[character]}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}
