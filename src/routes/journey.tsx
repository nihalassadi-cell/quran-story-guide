import {createFileRoute,Link} from "@tanstack/react-router";
import {AppShell} from "@/components/AppShell";
const sessions=[
 {title:"Begin with intention",surah:1,verse:1},
 {title:"Make space for mercy",surah:1,verse:2},
 {title:"Find a small beginning",surah:94,verse:5},
 {title:"Remember ease",surah:94,verse:6},
 {title:"Look for guidance",surah:2,verse:2},
 {title:"Return to gratitude",surah:14,verse:7},
 {title:"Continue with hope",surah:93,verse:5},
] as const;
export const Route=createFileRoute("/journey")({component:JourneyPage});
function JourneyPage(){return <AppShell><main className="max-w-2xl mx-auto px-5 pt-6 pb-16"><Link to="/today" className="text-primary underline">← Today</Link><p className="mt-7 text-sm uppercase tracking-widest text-muted-foreground">A gentle seven-session path</p><h1 className="text-4xl font-display-serif mt-2">Begin Again</h1><p className="mt-3 text-muted-foreground">Seven moments to reconnect through reading or listening. These are navigation prompts, not scholarly explanations. Move at your own pace.</p><ol className="grid gap-3 mt-8">{sessions.map((s,i)=><li key={s.title} className="rounded-2xl p-4 border border-border bg-card flex gap-3 items-center"><span className="rounded-full w-9 h-9 flex-none grid place-items-center bg-primary/10">{i+1}</span><div className="flex-1"><h2 className="font-semibold">{s.title}</h2><p className="text-sm text-muted-foreground">Quran {s.surah}:{s.verse}</p></div><Link className="p-3 rounded-xl bg-primary text-primary-foreground" to="/surah/$number" params={{number:String(s.surah)}} search={{verse:s.verse,micro:1}}>Read</Link></li>)}</ol><p className="text-xs text-muted-foreground mt-6">Full guided explanations and journey completion tracking require editorial approval and a durable progress model.</p></main></AppShell>}
