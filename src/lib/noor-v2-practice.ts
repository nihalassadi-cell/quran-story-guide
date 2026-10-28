/** Noor 2.0: locally durable, distinct-ayah practice log.
 * Does not reinterpret or overwrite legacy `reading_sessions.pages_read`.
 * Future multi-device sync needs a reviewed server event contract before release.
 */
const KEY = "noor:v2:practice:v1";
const GOAL_KEY = "noor:v2:goal";
export type PracticeDay = { verseKeys: string[]; completedAt: string | null };
export type PracticeLedger = Record<string, PracticeDay>;
export const dailyDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
export function getDailyGoal(): number {
  if (typeof window === "undefined") return 6;
  try { const n=Number(localStorage.getItem(GOAL_KEY));return [3,6,9,12].includes(n) ? n : 6; } catch {return 6;}
}
export function setDailyGoal(goal:number): void {
  if (![3,6,9,12].includes(goal)) throw new Error("Invalid verse goal");
  localStorage.setItem(GOAL_KEY,String(goal));
  window.dispatchEvent(new Event("noor:practice-changed"));
}
export function readLedger(): PracticeLedger {
  if (typeof window === "undefined") return {};
  try {
    const x:unknown=JSON.parse(localStorage.getItem(KEY)||"{}");
    if (!x || typeof x !== "object" || Array.isArray(x)) return {};
    return x as PracticeLedger;
  } catch {return {};}
}
export function todayPractice(): PracticeDay {
  const day=readLedger()[dailyDate()];
  return day && Array.isArray(day.verseKeys) ? day : {verseKeys:[],completedAt:null};
}
export function recordPracticeSegment(surah:number,verses:number[]) {
  const previous=readLedger(), day=dailyDate();
  const current=previous[day] && Array.isArray(previous[day].verseKeys) ? previous[day] : {verseKeys:[],completedAt:null};
  const distinct=new Set(current.verseKeys);
  const before=distinct.size;
  for(const verse of verses) if(Number.isInteger(surah)&&surah>=1&&surah<=114&&Number.isInteger(verse)&&verse>0) distinct.add(`${surah}:${verse}`);
  const count=distinct.size, justCompleted=!current.completedAt && count>=getDailyGoal();
  previous[day]={verseKeys:[...distinct], completedAt:current.completedAt || (justCompleted ? new Date().toISOString():null)};
  // Write first, then notify. Never report success after storage errors.
  localStorage.setItem(KEY,JSON.stringify(previous));
  window.dispatchEvent(new Event("noor:practice-changed"));
  return {todayCount:count,newVerses:count-before,justCompleted};
}
export function weeklyPracticeDays():number {
  const entries=readLedger(), now=new Date(), days=[];
  for(let i=0;i<7;i++){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);days.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`);}
  return days.filter(d=>(entries[d]?.verseKeys?.length||0)>0).length;
}
