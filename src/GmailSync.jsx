import React,{useEffect,useRef,useState} from "react";
import {GMAIL_SCOPE,readGmail,suggestTarget,mergeGmailRows} from "./gmail.js";
import {STATUS,dateText,safeSource,today} from "./model.js";
const CLIENT_KEY="job-hunt-hq.gmail.client-id";
let loadingScript;
function loadGIS(){
 if(window.google?.accounts?.oauth2)return Promise.resolve();
 if(!loadingScript)loadingScript=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=()=>window.google?.accounts?.oauth2?resolve():reject(Error("Google OAuth library not available"));s.onerror=()=>reject(Error("Could not load Google OAuth library"));document.head.appendChild(s)}).catch(e=>{loadingScript=null;throw e});return loadingScript;
}
const getClient=()=>{try{return localStorage.getItem(CLIENT_KEY)||""}catch{return ""}};
function cleanId(v){return v.trim().replace(/\s+/g,"")}
export default function GmailSync({open,onClose,data,onApply,notify}){
 const dialog=useRef(null),token=useRef(null),run=useRef(0),controller=useRef(null),seen=useRef(new Set());
 const [clientId,setClientId]=useState(getClient),[scriptReady,setScriptReady]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[error,setError]=useState(""),[result,setResult]=useState(null),[items,setItems]=useState([]);
 useEffect(()=>{if(!open){if(dialog.current?.open)dialog.current.close();return}if(!dialog.current.open)dialog.current.showModal();setError("");loadGIS().then(()=>setScriptReady(true)).catch(e=>setError(e.message));},[open]);
 const rows=data.rows.filter(r=>r.evidence!=="Demo");
 function close(){run.current++;controller.current?.abort();setBusy(false);setProgress("");onClose()}
 function changeClient(e){const v=e.target.value;setClientId(v);controller.current?.abort();token.current=null;seen.current=new Set();setResult(null);setItems([]);try{localStorage.setItem(CLIENT_KEY,cleanId(v))}catch{}}
 async function scan(accessToken,seq,pageToken="",append=false){
  controller.current?.abort();const control=new AbortController();controller.current=control;
  setBusy(true);setError("");setProgress("Finding recruitment emails…");
  const prev=append?items:[],previous=append?result:null;
  if(!append){seen.current=new Set();setItems([]);setResult(null)}
  try{
   const known=[...new Set(rows.flatMap(r=>[r.id,...(r.gmailMessageIds||[])]))];
   const response=await readGmail(accessToken,(n,total)=>{if(seq===run.current)setProgress("Reading "+n+" of "+total+" emails in this batch…")},fetch,{pageToken,expectedAccount:previous?.account||"",knownIds:known,seenIds:[...seen.current],signal:control.signal,onWait:s=>{if(seq===run.current)setProgress(s)}});
   if(seq!==run.current)return;
   for(const id of response.readIds)seen.current.add(id);
   const present=new Set([...known,...prev.map(x=>x.candidate.id)]);
   const proposed=response.candidates.filter(c=>!present.has(c.id)).map(c=>({candidate:c,target:suggestTarget(c,rows),selected:c.confidence==="High"}));
   setResult({...response,candidates:undefined,readIds:undefined,scanned:(previous?.scanned||0)+response.scanned,known:(previous?.known||0)+response.known,unmatched:(previous?.unmatched||0)+response.unmatched,failures:(previous?.failures||0)+response.failures});
   setItems([...prev,...proposed]);setProgress(response.retryPage?"Partial batch retained. Retry when ready.":response.nextPageToken?"Batch complete. Review these candidates or scan the next 50.":"All matching pages scanned.");
   if(response.issue)setError(response.issue);if(response.issueStatus===401)token.current=null;
  }catch(e){if(seq===run.current){setError(e.message);setProgress("");if(e.status===401)token.current=null}}
  finally{if(seq===run.current)setBusy(false)}
 }
 function more(){
  if(!result||busy)return;
  const next=result.retryPage?result.retryPageToken:result.nextPageToken;if(!next&&!result.retryPage)return;
  if(!token.current||Date.now()>=token.current.expires){connectAndRefresh(next,true);return}
  const seq=++run.current;scan(token.current.value,seq,next,true);
 }
 function connectAndRefresh(pageToken="",append=false){
 const id=cleanId(clientId);if(!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id)){setError("Enter the Web application OAuth client ID from Google Cloud. Do not enter a client secret.");return}
 if(!scriptReady){setError("Google OAuth is not ready. Reopen the dialog or check your network.");return}
 const seq=++run.current;setError("");if(token.current?.id===id&&Date.now()<token.current.expires)return scan(token.current.value,seq,pageToken,append);
 setBusy(true);setProgress("Waiting for Google account consent…");try{
 const client=window.google.accounts.oauth2.initTokenClient({client_id:id,scope:GMAIL_SCOPE,include_granted_scopes:false,prompt:"select_account",callback:resp=>{if(seq!==run.current)return;if(resp.error||!resp.access_token){setBusy(false);setProgress("");setError("Gmail access was not granted. Check account, consent and OAuth settings.");return}if(!String(resp.scope||"").split(" ").includes(GMAIL_SCOPE)){setBusy(false);setProgress("");setError("Read-only Gmail consent is required.");return}token.current={id,value:resp.access_token,expires:Date.now()+(Math.max(0,Number(resp.expires_in||3600)-60)*1000)};scan(resp.access_token,seq,pageToken,append)},error_callback:err=>{if(seq!==run.current)return;setBusy(false);setProgress("");setError("Google sign-in did not complete ("+(err.type||"popup issue")+"). Try again.")}});
 client.requestAccessToken();
 }catch(e){setBusy(false);setProgress("");setError(e.message)}
 }
 function edit(i,patch){setItems(old=>old.map((item,j)=>i===j?{...item,...patch}:item))}
 function editCandidate(i,patch){setItems(old=>old.map((item,j)=>i===j?{...item,candidate:{...item.candidate,...patch}}:item))}
 function apply(){
 const selected=items.filter(x=>x.selected&&x.candidate.company.trim()&&x.candidate.role.trim());if(!selected.length){setError("Select at least one reviewed candidate.");return}
 const merged=mergeGmailRows(rows,selected);onApply({...data,rows:merged.rows,snapshotAt:today(),demo:false,coverage:"Manual Gmail refresh: only recruiting messages matched by the bounded search and approved in review. Unrecognized emails and portal-only activity may be missing."});notify(merged.added+" added · "+merged.updated+" updated · "+merged.skipped+" duplicates skipped");setItems(old=>old.filter(x=>!selected.includes(x)));setProgress("Selected records saved locally. Review other candidates or scan older emails; close this dialog to let cloud sync save.");
 }
 return <dialog className="gmail-dialog" ref={dialog} onCancel={e=>{e.preventDefault();close()}}><div className="dialog-head"><div><span className="eyebrow">READ-ONLY SYNC</span><h2>Refresh from Gmail</h2></div><button type="button" className="iconbtn" aria-label="Close Gmail sync" onClick={close}>×</button></div>
 <div className="evidence-box"><strong>Connect your own Google OAuth client</strong><p>Uses the Gmail API directly in your browser. Gmail read-only access is broad; the app searches recruitment-related subjects from the last 30 days, reads up to 50 message IDs per batch, skips previously imported IDs, and stores only reviewed tracker records. The dashboard pauses automatically for Gmail quota limits. It never sends mail. Access tokens stay in memory, not localStorage.</p><p><a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noopener noreferrer">Enable Gmail API in Google Cloud</a> · <a href="https://developers.google.com/identity/oauth2/web/guides/use-token-model" target="_blank" rel="noopener noreferrer">Google OAuth setup</a></p></div>
 <label className="gmail-label">OAuth Web Client ID (not a secret)<input type="text" placeholder="123456789-…apps.googleusercontent.com" value={clientId} onChange={changeClient} autoComplete="off" disabled={busy}/></label>
 <p className="muted gmail-hint">Add this site’s exact JavaScript origin in the Google Cloud OAuth client: <code>{typeof location!=="undefined"?location.origin:""}</code>. For localhost add the development origin too. Add your own test user if OAuth is in Testing.</p>
 <div className="gmail-controls"><button className="btn primary" onClick={()=>connectAndRefresh("",!!result)} disabled={busy||!scriptReady}>{busy?"Scanning…":"Connect / Refresh Gmail"}</button><button className="btn" disabled={busy} onClick={()=>{controller.current?.abort();token.current=null;seen.current=new Set();setResult(null);setItems([]);setProgress("Disconnected locally. You can revoke access in Google Account settings.")}}>Disconnect locally</button></div>
 {progress&&<p role="status" className="gmail-hint">{progress}</p>}{error&&<p role="alert" className="gmail-error">{error}</p>}
 {result&&<section className="gmail-results"><div className="section-head"><div><h3>Review before importing</h3><p className="muted">{result.scanned} messages read · {result.known} already tracked · {items.length} proposed · {result.failures} unreadable{result.unmatched?" · "+result.unmatched+" unmatched":""}{result.nextPageToken?" · more pages available":""}</p></div><span className="status good">{items.filter(x=>x.selected).length} selected</span></div><p className="gmail-hint">Check employer, role and proposed status against the email. Match updates to existing applications or add new records. Low-confidence matches are unchecked by default; a receipt never overwrites an advanced stage automatically. No deadlines are guessed.</p>
 <div className="gmail-controls"><button className="textbtn" disabled={busy} onClick={()=>setItems(old=>old.map(x=>({...x,selected:x.candidate.confidence==="High"})))}>Select high confidence</button><button className="textbtn" disabled={busy} onClick={()=>setItems(old=>old.map(x=>({...x,selected:true})))}>Select all</button><button className="textbtn" disabled={busy} onClick={()=>setItems(old=>old.map(x=>({...x,selected:false})))}>Deselect all</button>{(result.retryPage||result.nextPageToken)&&<button className="btn primary" disabled={busy} onClick={more}>{result.retryPage?"Retry this batch":"Scan next 50 older emails"}</button>}</div>
 {items.length===0?<div className="empty">No new matching messages. Existing records were preserved.</div>:items.map((item,i)=><div className="gmail-candidate" key={item.candidate.id}><div className="gmail-cand-head"><label><input type="checkbox" disabled={busy} checked={item.selected} onChange={e=>edit(i,{selected:e.target.checked})}/> Include</label><span className={"status "+(item.candidate.confidence==="High"?"good":"attn")}>{item.candidate.confidence==="High"?"Recognized receipt":"Review needed"}</span><span className="muted">{dateText(item.candidate.date)}</span>{safeSource(item.candidate.source)&&<a href={safeSource(item.candidate.source)} target="_blank" rel="noopener noreferrer">Open email</a>}</div><p className="gmail-subject">{item.candidate.sourceTitle}</p><div className="form-grid"><label>Company<input disabled={busy} value={item.candidate.company} onChange={e=>editCandidate(i,{company:e.target.value})} maxLength={120}/></label><label>Role<input disabled={busy} value={item.candidate.role} onChange={e=>editCandidate(i,{role:e.target.value})} maxLength={240}/></label><label>Proposed status<select disabled={busy} value={item.candidate.status} onChange={e=>editCandidate(i,{status:e.target.value,stage:STATUS[e.target.value]})}>{Object.keys(STATUS).map(s=><option key={s}>{s}</option>)}</select></label><label>Apply as<select disabled={busy} value={item.target} onChange={e=>edit(i,{target:e.target.value})}><option value="">New application</option>{rows.map(r=><option key={r.id} value={r.id}>{r.company} · {r.role}</option>)}</select></label></div></div>)}
 <div className="dialog-actions sync-bottom"><span className="spacer"/><button className="btn" onClick={close}>Done</button><button className="btn primary" disabled={busy||!items.some(x=>x.selected)} onClick={apply}>Apply selected locally</button></div>
 </section>}</dialog>;
}
