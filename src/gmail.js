import {STATUS,STAGES,normalizeRow,today} from "./model.js";
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const GMAIL_QUERY = 'newer_than:30d -in:spam -in:trash -subject:"verification code" -subject:"confirm your identity" -subject:"security alert" {subject:application subject:applied subject:interview subject:screening subject:assessment subject:shortlisted subject:questionnaire}';
const API="https://gmail.googleapis.com/gmail/v1/users/me";
const clean=s=>String(s??"").replace(/[\u200b\u034f\u2060]/g,"").replace(/\s+/g," ").trim();
const header=(m,name)=>m.payload?.headers?.find(h=>h.name.toLowerCase()===name.toLowerCase())?.value||"";
const getDate=m=>{const d=new Date(Number(m.internalDate));return Number.isNaN(d.getTime())?today():d.toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"})};
function decode64(s){try{const normalized=s.replace(/-/g,"+").replace(/_/g,"/");return new TextDecoder().decode(Uint8Array.from(atob(normalized),c=>c.charCodeAt(0)))}catch{return ""}}
function bodyText(m){let plain=[],html=[];function walk(p){if(p?.filename)return;if(p?.mimeType==="text/plain"&&p.body?.data)plain.push(decode64(p.body.data));else if(p?.mimeType==="text/html"&&p.body?.data)html.push(decode64(p.body.data));(p?.parts||[]).forEach(walk)}walk(m.payload);const h=html.join("\n").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,"").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<br\s*\/?>|<\/(?:div|p|li|td|tr|h[1-6])>/gi,"\n").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'");return (plain.join("\n")||h||m.snippet||"").split(/\n\s*(?:On .+ wrote:|-----Original Message-----)/i)[0].slice(0,18000)}
function fromCompany(from){const display=clean(from.replace(/<[^>]+>/g,"").replace(/"/g,""));const domain=from.match(/@([\w.-]+)\b/)?.[1]||"";const known=[[/cognite/i,"Cognite"],[/zensar/i,"Zensar"],[/geekyants|topgeek/i,"GeekyAnts"],[/indiasatcom|addaptech/i,"India Satcom"],[/accenture/i,"Accenture"],[/deloitte/i,"Deloitte"],[/wissen/i,"Wissen Technology"],[/cognizant/i,"Cognizant"],[/breadfinancial/i,"Bread Financial"],[/planview/i,"Planview"],[/standardchartered|@sc\.com/i,"Standard Chartered"],[/jpmorgan|chase/i,"JPMorgan Chase"],[/lowes/i,"Lowe’s India"],[/soprasteria/i,"Sopra Steria"],[/guidewire/i,"Guidewire"],[/synechron/i,"Synechron"],[/capgemini/i,"Capgemini"]];
 const found=known.find(([re])=>re.test(from));if(found)return found[1];if(display&&!/^(?:no.?reply|talent acquisition|careers|recruitment|recruiter|linkedin|hirist\.com|naukri\.com)$/i.test(display)&&/(careers|recruit|talent|hiring|hr team|recruitment)/i.test(display))return clean(display.replace(/(?:talent acquisition|recruitment|careers|hiring team)/ig,""))||"Employer unspecified";return "Employer unspecified"}
const roleUnknown="Role not identified — review";
function makeSource(id,account){return "https://mail.google.com/mail/u/?authuser="+encodeURIComponent(account)+"#all/"+encodeURIComponent(id)}
export function parseRecruitingMessage(m,account=""){
 const raw=header(m,"Subject");const subject=clean(raw),from=header(m,"From");if(!subject||!m.id||/confirm your identity|verification code|security alert|sign.?in|password reset|job recommendations|check out jobs applied by other|jobs for you|similar jobs|new jobs for you|job alert/i.test(subject))return null;
 const body=bodyText(m);const text=clean(body).slice(0,5000);let company=fromCompany(from),role=roleUnknown,status="Check status",channel="Recruiter",confidence="Review",stage="Screening",summary="Recruitment-related email. Review before adding or changing an application.";
 const hirist=subject.match(/^Application Successful:\s*(.+)$/i);
 const li=subject.match(/your application was sent to\s+(.+)$/i);
 const digest=/^You applied for \d+ jobs? on/i.test(subject);
 if(hirist){const parts=hirist[1].split(/\s+-\s+/);if(parts.length>1&&!/developer|engineer|architect|consultant|analyst/i.test(parts[0])){company=parts.shift();role=parts.join(" - ")}else role=hirist[1];status="Awaiting response";stage="Applied";channel="Hirist";confidence="High";summary="Application confirmation; no hiring outcome stated."}
 else if(li){company=li[1].trim();const lines=body.split(/\r?\n/).map(clean).filter(Boolean);const i=lines.findIndex(l=>/your application was sent to/i.test(l));if(i>=0&&lines[i+1]&&!/view job|applied on|https?:/i.test(lines[i+1]))role=lines[i+1];status="Awaiting response";stage="Applied";channel="LinkedIn";confidence=role===roleUnknown?"Review":"High";summary="LinkedIn application receipt; no hiring outcome stated."}
 else if(digest){const lines=body.split(/\r?\n/).map(clean).filter(Boolean);const i=lines.findIndex(l=>/^Applied on /i.test(l));if(i>=0&&lines[i+1]&&lines[i+2]&&!/similar jobs|track applications/i.test(lines[i+2])){role=lines[i+1];company=lines[i+2]}else{company="Naukri digest";role=subject}status="Awaiting response";stage="Applied";channel="Naukri";confidence="Review";summary="Digest may cover multiple submissions. Review the named role; suggested jobs are not applications."}
 else {
   let match=subject.match(/Thank you for applying to\s+(.+)$/i);if(match)company=match[1];
   match=subject.match(/application (?:for the position of|for the role of|for)\s+(.+?)(?:\s+at\s+(.+))?$/i);if(match&&match[1].length<230){role=match[1];if(match[2])company=match[2]}
   match=subject.match(/(?:Interview Invitation for|Interview for|Application status for)\s+(.+?)\s+at\s+(.+)$/i);if(match){role=match[1];company=match[2]}
   const roleMatch=text.match(/(?:application for|applied for|your application for)\s+(?:the\s+)?(.+?)(?:\s+(?:role|position)\b|\s+at\s+|[.!?])/i);if(role===roleUnknown&&roleMatch&&roleMatch[1].length<180)role=roleMatch[1].replace(/^position of\s+/i,"");
   if(/(?:move(?:d)? forward with other candidates|decided not to take your application further|not an exact match with your skill set|regret to inform you that.{0,100}(?:not selected|not be proceeding)|have not been selected)/i.test(text)){status="Not selected";stage="Closed";summary="Possible explicit non-selection decision. Verify against the original email."}
   else if(/application.{0,180}(?:has been withdrawn|was withdrawn)/i.test(text)){status="Withdrawn";stage="Closed";summary="Possible withdrawal confirmation; verify before updating."}
   else if(/action required|questionnaire|complete your application/.test(subject.toLowerCase())){status="Action requested";stage="Applied";summary="The email may request application/profile details or a questionnaire; confirm whether still pending."}
   else if(/shortlisted/i.test(subject)){status="Check status";stage="Screening";summary="Possible shortlist or next step. Verify the message and current status."}
   else if(/interview|screening|assessment/i.test(subject)){status="Check status";stage=/screening|assessment/i.test(subject)?"Screening":"Interview";summary="Interview or assessment-related message; verify schedule and completion. No deadline inferred."}
   else if(/application received|application submitted|thank you for (?:applying|your application)|application is under review|received your (?:job )?application|application for .+ received|application .+ successfully/i.test(subject+" "+text.slice(0,450))){status="Awaiting response";stage="Applied";channel="Careers";summary="Possible application receipt; verify employer and role."}
   else return null;
 }
 // Avoid importing generic invitations or identity-verification mail as a confirmed application.
 const evidence=subject.slice(0,350);if(company==="Employer unspecified"||role===roleUnknown)confidence="Review";
 return {id:m.id,gmailThreadId:m.threadId||"",company:company.slice(0,120),role:role.slice(0,240),status,stage,channel,summary,next:"Review source email and confirm latest stage.",source:makeSource(m.id,account),sourceTitle:evidence,evidence:"Gmail — reviewed",date:getDate(m),applied:stage==="Applied"&&status==="Awaiting response"?getDate(m):"",priority:["Action requested","Check status","Follow-up needed"].includes(status)?"Review":"Normal",deadline:"",deadlineLabel:"",notes:"",archived:false,confidence};
}
export const GMAIL_PAGE_SIZE=50;
const QUOTA_BUDGET=4200;
const QUOTA_WINDOW_MS=61000;
const limiters=new Map();
const abortError=()=>new DOMException("Scan cancelled","AbortError");
export function waitFor(ms,signal){return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(abortError());const done=()=>{signal?.removeEventListener("abort",abort);resolve()};const timer=setTimeout(done,ms);const abort=()=>{clearTimeout(timer);reject(abortError())};signal?.addEventListener("abort",abort,{once:true})})}
// Google charges 60 units per full message, 5 for list, 1 for profile.
// Use a sliding local budget below the documented 6,000 units/min/user.
export function createQuotaLimiter({now=Date.now,wait=waitFor,budget=QUOTA_BUDGET,windowMs=QUOTA_WINDOW_MS}={}){
 let entries=[];
 return async function reserve(cost,signal,onWait=()=>{}){
 for(;;){if(signal?.aborted)throw abortError();const t=now();entries=entries.filter(e=>t-e.t<windowMs);const used=entries.reduce((n,e)=>n+e.cost,0);if(used+cost<=budget){entries.push({t,cost});return}const delay=Math.max(100,entries[0].t+windowMs-t+100);onWait("Pausing "+Math.ceil(delay/1000)+"s to stay within the Gmail quota…");await wait(delay,signal)}
 };
}
function retryAfterMs(res,now){let val;try{val=res.headers?.get("Retry-After")}catch{}if(!val)return 0;const n=Number(val);return Number.isFinite(n)?Math.max(0,n*1000):Math.max(0,Date.parse(val)-now())||0}
export function gmailErrorInfo(status,payload){const e=payload?.error||{};const reasons=[...(e.errors||[]).map(x=>x.reason),...(e.details||[]).map(x=>x.reason)].filter(Boolean);const joined=reasons.join(" ");const detail=(e.details||[]).find(x=>x.metadata?.window_start_time);const message=String(e.message||"Gmail request failed").slice(0,300);return {status,reasons,message,rate:status===429||status===403&&/rate.?limit.?exceeded/i.test(joined),daily:/daily.?limit/i.test(joined),windowStart:Number(detail?.metadata?.window_start_time)||0}}
export async function readGmail(token,onProgress=()=>{},fetcher=fetch,options={}){
 const {pageToken="",expectedAccount="",knownIds=[],seenIds=[],signal,onWait=()=>{},now=Date.now,wait=waitFor,useLimiter=true}=options;
 let reserve=async()=>{};
 async function get(path,params={},cost=1){
  const u=new URL(API+path);for(const [k,v]of Object.entries(params))if(v)u.searchParams.set(k,v);
  for(let attempt=0;;attempt++){
   if(signal?.aborted)throw abortError();await reserve(cost,signal,onWait);
   const res=await fetcher(u.toString(),{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"omit",signal});
   if(res.ok)return res.json();
   let payload=null;try{payload=await res.json()}catch{}const error=gmailErrorInfo(res.status,payload);const reason=error.reasons[0]||"unknown";
   if(res.status===401)throw Object.assign(Error("Gmail authorization expired. Connect again."),{reason,status:401});
   if(error.rate&&!error.daily&&attempt<2){
    const windowDelay=error.windowStart?Math.max(0,error.windowStart*1000+61000-now()):0;
    const backoff=error.windowStart?Math.max(1000*2**attempt,windowDelay):Math.max(65000,1000*2**attempt);
    const delay=Math.max(retryAfterMs(res,now),backoff)+Math.round(Math.random()*500);
    onWait("Google rate limit reached. Retrying safely in "+Math.ceil(delay/1000)+"s…");await wait(delay,signal);continue;
   }
   const prefix=error.rate?"Gmail quota reached":res.status===403?"Gmail denied this request":"Gmail HTTP "+res.status;
   throw Object.assign(Error(prefix+" ("+reason+"): "+error.message),{reason,status:res.status,quota:error.rate||error.daily})
  }
 }
 const profile=await get("/profile");
 if(expectedAccount&&expectedAccount!==profile.emailAddress)throw Error("The mailbox changed. Disconnect and start a new refresh rather than mixing mailboxes.");
 if(useLimiter){const key=profile.emailAddress||"current-mailbox";if(!limiters.has(key))limiters.set(key,createQuotaLimiter());reserve=limiters.get(key)}
 const page=await get("/messages",{q:GMAIL_QUERY,maxResults:GMAIL_PAGE_SIZE,pageToken},5);
 const ids=[...new Set((page.messages||[]).map(x=>x.id).filter(Boolean))].slice(0,GMAIL_PAGE_SIZE),known=new Set(knownIds),seen=new Set(seenIds);
 const pending=ids.filter(id=>!known.has(id)&&!seen.has(id));
 const candidates=[],readIds=[];let failures=0,unmatched=0,issue="",issueStatus=0;
 for(let i=0;i<pending.length;i+=4){
  if(signal?.aborted)throw abortError();
  const batch=await Promise.allSettled(pending.slice(i,i+4).map(id=>get("/messages/"+encodeURIComponent(id),{format:"full"},60)));
  for(const [j,r] of batch.entries()){
   if(r.status==="fulfilled"){
    readIds.push(pending[i+j]);const candidate=parseRecruitingMessage(r.value,profile.emailAddress);if(candidate)candidates.push(candidate);else unmatched++;
   }else{
    if(signal?.aborted)throw abortError();
    if(r.reason?.status===401||r.reason?.quota||r.reason?.status===403){issue=r.reason.message;issueStatus=r.reason.status}
    else failures++;
   }
  }
  onProgress(readIds.length+failures,pending.length);
  if(issue)break;
 }
 return {account:profile.emailAddress,candidates:candidates.sort((a,b)=>b.date.localeCompare(a.date)),scanned:readIds.length,readIds,listed:ids.length,known:ids.filter(id=>known.has(id)).length,previouslyRead:ids.filter(id=>!known.has(id)&&seen.has(id)).length,unmatched,failures,nextPageToken:issue?"":(page.nextPageToken||""),retryPage:!!issue,retryPageToken:pageToken,issue,issueStatus};
}
const norm=s=>clean(s).toLowerCase().replace(/[^a-z0-9]+/g,"");
export function suggestTarget(c,rows){const matches=rows.filter(r=>norm(r.company)===norm(c.company)&&norm(r.role)===norm(c.role)&&!/unspecified|not identified|digest|role not identified/i.test(c.company+" "+c.role));return matches.length===1?matches[0].id:""}
export function mergeGmailRows(rows,items){let next=rows.slice();let added=0,updated=0,skipped=0;
 for(const item of items){const c=item.candidate;if(next.some(r=>r.id===c.id||(r.gmailMessageIds||[]).includes(c.id))){skipped++;continue}const index=next.findIndex(r=>r.id===item.target);if(index>=0){const old=next[index];const canUpdate=c.date>=old.date&&!(c.status==="Awaiting response"&&old.status!=="Awaiting response");next[index]=normalizeRow({...old,...(canUpdate?{status:c.status,stage:c.stage,date:c.date,summary:c.summary,source:c.source,sourceTitle:c.sourceTitle,evidence:"Gmail — reviewed",next:old.next||c.next}:{}),gmailMessageIds:[...(old.gmailMessageIds||[]),c.id],gmailThreadId:c.gmailThreadId||old.gmailThreadId});updated++}else{next.push(normalizeRow({...c,gmailMessageIds:[c.id]}));added++}}
 return {rows:next,added,updated,skipped}
}
