/**
 * 받침에 맞춰 조사를 고른다. 이름·할 일 제목처럼 사용자가 넣은 말 뒤에
 * "와/과" 같은 중립 표기를 남기지 않기 위한 도우미.
 */
export type JosaPair =
  | "이/가"
  | "을/를"
  | "은/는"
  | "와/과"
  | "으로/로"
  | "이에요/예요";

/** pair 표기는 통용되는 순서를 그대로 쓰고, 실제 선택은 [받침 있음, 받침 없음]으로 둔다. */
const forms: Record<JosaPair, [string, string]> = {
  "이/가": ["이", "가"],
  "을/를": ["을", "를"],
  "은/는": ["은", "는"],
  "와/과": ["과", "와"],
  "으로/로": ["으로", "로"],
  "이에요/예요": ["이에요", "예요"],
};

const finalsWithNoBatchim = "2459"; // 이, 사, 오, 구
const latinVowels = "aeiouwy";

/** 마지막 글자에 받침이 있는지. 숫자·영문 이름도 흔한 발음대로 판단한다. */
export function hasFinalConsonant(word: string): boolean {
  const text = word
    .trim()
    .replace(/[\s)\]}"'’”»….,!?~]+$/u, "");
  const char = text.slice(-1);
  if (!char) return false;

  const code = char.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (char >= "0" && char <= "9") return !finalsWithNoBatchim.includes(char);
  if (/[a-z]/i.test(char)) return !latinVowels.includes(char.toLowerCase());
  return false;
}

/** 마지막 글자의 받침이 ㄹ인지(으로/로 판단에만 쓴다). */
function endsWithRieul(word: string): boolean {
  const text = word.trim().replace(/[\s)\]}"'’”»….,!?~]+$/u, "");
  const code = text.slice(-1).charCodeAt(0);
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8;
}

/** 조사만 돌려준다. josa("팀장님", "와/과") → "과" */
export function josa(word: string, pair: JosaPair): string {
  const [withFinal, withoutFinal] = forms[pair];
  if (pair === "으로/로") {
    return hasFinalConsonant(word) && !endsWithRieul(word) ? withFinal : withoutFinal;
  }
  return hasFinalConsonant(word) ? withFinal : withoutFinal;
}

/** 단어 뒤에 조사를 붙여 돌려준다. withJosa("엄마", "와/과") → "엄마와" */
export function withJosa(word: string, pair: JosaPair): string {
  return word + josa(word, pair);
}
