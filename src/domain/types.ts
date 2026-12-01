export const categories = ["논문·공부", "회사", "운동", "집안일"] as const;
export type Category = (typeof categories)[number];
export const characterIds = [
  "mom",
  "professor",
  "boss",
  "coach",
  "roommate",
  "ex",
] as const;
export type Character = (typeof characterIds)[number];
export const stages = ["calm", "urgent", "frenzy"] as const;
export type Stage = (typeof stages)[number];
export const proofKinds = ["photo", "focus", "hold"] as const;
export type Proof =
  | { kind: "photo"; uri: string }
  | { kind: "focus"; sessionId: string }
  | { kind: "hold" };
export interface Task {
  id: string;
  title: string;
  category: Category;
  character: Character;
  createdAt: number;
  due: number;
  called?: boolean;
  notification?: string;
  completion?: { at: number; proof: Proof };
}
export const sessionMinutes = [15, 25, 50] as const;
export type SessionMinutes = (typeof sessionMinutes)[number];
export const sessionStatuses = ["running", "finished", "cancelled"] as const;
export type SessionStatus = (typeof sessionStatuses)[number];
export interface Session {
  id: string;
  taskId: string;
  minutes: SessionMinutes;
  start: number;
  end: number;
  exits: number;
  warn: boolean;
  status: SessionStatus;
  /** 타이머 종료 알림 예약 id(있으면 취소에 쓴다). */
  notification?: string;
}
export interface Data {
  version: 1;
  onboarded: boolean;
  tasks: Task[];
  sessions: Session[];
}
export const empty: Data = {
  version: 1,
  onboarded: false,
  tasks: [],
  sessions: [],
};
