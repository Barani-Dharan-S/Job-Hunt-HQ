export const STORAGE_KEY = "job-hunt-hq.react.v1";
export const STATUS = Object.freeze({"Awaiting response":"Applied","Action requested":"Applied","Follow-up needed":"Interview","Check status":"Screening","Screening scheduled":"Screening","Screening completed":"Screening","Interview scheduled":"Interview","Interview completed":"Interview","Awaiting decision":"Decision","Offer received":"Decision","Not selected":"Closed","Withdrawn":"Closed","Offer accepted":"Closed"});
export const STAGES = ["Applied","Screening","Interview","Decision","Closed"];
export const CHANNELS = ["Careers","Hirist","LinkedIn","Naukri","Recruiter","TopGeek","Instahyre","Other / manual"];
export const PRIORITIES = ["Normal","Review","High"];
export const today = () => new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"});
export const dateText = d => {const value=new Date(String(d)+"T12:00:00");return d&&!Number.isNaN(value.getTime())?value.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"—"};
export const needs = r => ["Action requested","Follow-up needed","Check status"].includes(r.status);
export const advanced = r => ["Screening","Interview","Decision"].includes(r.stage);
export const waiting = r => ["Awaiting response","Awaiting decision","Screening completed","Interview completed"].includes(r.status);
export const priorityRank = r => r.priority==="High"?0:r.priority==="Review"?1:2;
export const statusClass = r => ["Not selected","Withdrawn"].includes(r.status)?"closed":needs(r)?"attn":["Screening completed","Interview completed","Awaiting decision","Offer received","Offer accepted"].includes(r.status)?"good":"";
export function safeSource(value){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="mail.google.com"?u.href:""}catch{return ""}}
const str=(v,n=4000)=>typeof v==="string"?v.slice(0,n):"";
const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||"")?v:"";
export function normalizeRow(r){
 if(!r||typeof r!=="object"||!str(r.id,240)||!str(r.company,120).trim()||!str(r.role,240).trim()||!Object.hasOwn(STATUS,r.status))throw new Error("Invalid application");
 return {id:str(r.id,240),company:str(r.company,120),role:str(r.role,240),status:r.status,stage:STAGES.includes(r.stage)?r.stage:STATUS[r.status],channel:CHANNELS.includes(r.channel)?r.channel:"Other / manual",
  summary:str(r.summary),next:str(r.next,500),notes:str(r.notes),date:date(r.date)||today(),applied:date(r.applied),deadline:date(r.deadline),deadlineLabel:str(r.deadlineLabel,200),priority:PRIORITIES.includes(r.priority)?r.priority:"Normal",source:safeSource(r.source),source2:safeSource(r.source2),sourceTitle:str(r.sourceTitle,350),evidence:str(r.evidence,140)||"Manual",archived:r.archived===true,gmailThreadId:str(r.gmailThreadId,150),gmailMessageIds:Array.isArray(r.gmailMessageIds)?r.gmailMessageIds.filter(v=>typeof v==="string").map(v=>v.slice(0,150)).slice(-1000):[]};
}
export function parseDataset(raw){
 if(!raw||typeof raw!=="object"||!Array.isArray(raw.rows)||raw.rows.length>20000)throw new Error("Invalid Job Hunt HQ data");
 const seen=new Set();const rows=raw.rows.map(normalizeRow);
 for(const r of rows){if(seen.has(r.id))throw new Error("Duplicate application ID");seen.add(r.id)}
 return {format:"job-hunt-hq-data-v1",snapshotAt:date(raw.snapshotAt)||today(),coverage:str(raw.coverage,1500)||"Manually maintained tracker.",demo:raw.demo===true,rows,digests:Array.isArray(raw.digests)?raw.digests.slice(0,1000).filter(d=>d&&date(d.date)&&Number.isInteger(d.total)&&d.total>=0).map(d=>({date:d.date,total:d.total,company:str(d.company,120),source:safeSource(d.source)})):[]};
}
export function getStats(rows){const active=rows.filter(r=>!r.archived);return {all:active.length,advanced:active.filter(advanced).length,needs:active.filter(needs).length,waiting:active.filter(waiting).length,closed:active.filter(r=>r.stage==="Closed").length}}
export function filterRows(rows,{query="",status="",channel="",sort="latest",quick=""}={}){
 const q=query.trim().toLowerCase();
 return rows.filter(r=>quick==="archived"?r.archived:!r.archived)
 .filter(r=>quick==="needs"?needs(r):quick==="advanced"?advanced(r):quick==="waiting"?waiting(r):quick==="closed"?r.stage==="Closed":true)
 .filter(r=>(!status||r.status===status)&&(!channel||r.channel===channel)&&(!q||[r.company,r.role,r.summary,r.next,r.notes,r.status,r.channel].some(v=>String(v||"").toLowerCase().includes(q))))
 .sort((a,b)=>sort==="company"?a.company.localeCompare(b.company):sort==="priority"?priorityRank(a)-priorityRank(b)||b.date.localeCompare(a.date):sort==="deadline"?(a.deadline||"9999").localeCompare(b.deadline||"9999"):b.date.localeCompare(a.date)||a.company.localeCompare(b.company));
}
export function csvText(rows){const fields=["company","role","status","stage","channel","applied","date","deadline","priority","summary","next","notes","source","evidence"];const quote=v=>{let s=String(v??"");if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};return "\ufeff"+[fields.join(","),...rows.map(r=>fields.map(k=>quote(r[k])).join(","))].join("\r\n")}
export function download(name,type,body){const a=document.createElement("a");const url=URL.createObjectURL(new Blob([body],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
