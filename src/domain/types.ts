export const categories = ["논문·공부", "회사", "운동", "집안일"] as const;
export type Category = (typeof categories)[number];
export type Character =
  | "mom"
  | "professor"
  | "boss"
  | "coach"
  | "roommate"
  | "ex";
export type Stage = "calm" | "urgent" | "frenzy";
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
export interface Session {
  id: string;
  taskId: string;
  minutes: 15 | 25 | 50;
  start: number;
  end: number;
  exits: number;
  warn: boolean;
  status: "running" | "finished" | "cancelled";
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
