import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getProgress } from "@/lib/reading-progress";
import { getDailyGoal, setDailyGoal, todayPractice, weeklyPracticeDays } from "@/lib/noor-v2-practice";
export function NoorV2Today(){
 const [goal,setGoal]=useState(6),[count,setCount]=useState(0),[days,setDays]=useState(0),[surah,setSurah]=useState(1),[verse,setVerse]=useState(1);
 useEffect(()=>{let active=true;const refresh=()=>{if(!active)return;setGoal(getDailyGoal());setCount(todayPractice().verseKeys.length);setDays(weeklyPracticeDays());}; refresh();getProgress().then(p=>{if(active){setSurah(p.current_surah);setVerse(p.current_verse);}}).catch(()=>{});window.addEventListener("noor:practice-changed",refresh);window.addEventListener("focus",refresh);return()=>{active=false;window.removeEventListener("noor:practice-changed",refresh);window.removeEventListener("focus",refresh);};},[]);
 return <section aria-label="Your daily Quran practice" className="rounded-3xl border border-emerald-700/25 bg-gradient-to-br from-emerald-950 to-[#111d19] text-white p-6 mb-6 shadow-xl">
 <p className="text-sm text-emerald-200">Your quiet moment with the Quran</p>
 <h2 className="text-2xl font-semibold mt-2">Continue where you left off</h2>
 <p className="text-emerald-100/80 mt-2">{count} of {goal} verses visited today · {days} practice days in the last 7</p>
 <div className="w-full h-2 rounded-full bg-white/15 mt-4 overflow-hidden" role="progressbar" aria-valuenow={Math.min(count,goal)} aria-valuemax={goal}><div className="h-full bg-emerald-300" style={{width:`${Math.min(100,count/goal*100)}%`}} /></div>
 <Link className="mt-5 block text-center rounded-xl bg-emerald-200 text-emerald-950 font-semibold px-4 py-3" to="/surah/$number" params={{number:String(surah)}} search={{verse,micro:1}}>{count>=goal ? "Read a little more" : "Read or listen now"}</Link>
 <div className="mt-4 flex flex-wrap gap-2 items-center"><label htmlFor="noor-goal" className="text-sm text-white/80">Daily goal</label><select id="noor-goal" value={goal} onChange={e=>{const next=Number(e.target.value);setDailyGoal(next);setGoal(next);}} className="rounded-md bg-emerald-900 text-white border border-emerald-400/40 p-2">{[3,6,9,12].map(n=><option value={n} key={n}>{n} verses</option>)}</select><Link className="text-sm underline underline-offset-4 ml-auto" to="/journey">Begin Again journey</Link></div>
 <p className="text-xs text-white/60 mt-3">Counts distinct verses in this browser. Your previous reading history is preserved separately.</p>
 </section>;
}
