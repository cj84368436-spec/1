import { Image, Text } from "react-native";
import type { Character, Stage } from "../domain/types";
import { characters } from "../content/characters";
import { characterImage } from "../content/characterImages";

/**
 * 캐릭터 한 명을 한 단계로 그린다.
 * 이미지가 아직 없으면 이모지로, 있으면 둥근 사각 이미지로 그린다.
 * 이미지 18장을 넣는 순간 홈·전화·집중·성적표가 같이 바뀐다.
 */
export function CharacterAvatar({
  character,
  stage,
  size = 56,
  face,
}: {
  character: Character;
  stage: Stage;
  size?: number;
  /** 이모지 옆에 붙일 표정(예: "👀"). 이미지가 있으면 쓰지 않는다. */
  face?: string;
}) {
  const source = characterImage(character, stage);
  const name = characters[character].name;
  if (source)
    return (
      <Image
        source={source}
        accessibilityLabel={name}
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
        }}
        resizeMode="cover"
      />
    );
  return (
    <Text style={{ fontSize: Math.round(size * 0.82), lineHeight: size }}>
      {characters[character].icon}
      {face ? " " + face : ""}
    </Text>
  );
}
