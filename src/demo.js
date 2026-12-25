import {today, STATUS} from './model.js';
const example = [
["Northstar Payments","Java Backend Engineer","Interview completed","Recruiter","Wait for the interview outcome.","High"],
["Atlas Systems","Spring Boot Developer","Action requested","Careers","Check whether your profile needs further details.","High"],
["Maple Labs","Software Engineer – Java","Screening completed","TopGeek","Await screening result.","Normal"],
["Cobalt Technologies","Backend Developer","Awaiting decision","Recruiter","Check candidate portal before following up.","Review"],
["Orion Software","Senior Java Developer","Awaiting response","LinkedIn","Wait for recruiter response.","Normal"],
["Summit Digital","Java Full Stack Developer","Awaiting response","Hirist","Review job description and prepare.","Normal"],
["Juniper Tech","Junior Developer","Not selected","Careers","No follow-up required.","Normal"],
["Pioneer Systems","Microservices Engineer","Follow-up needed","Recruiter","Review recruiter contact details.","High"]
];
export const DEMO={format:"job-hunt-hq-data-v1",snapshotAt:today(),demo:true,coverage:"Fictional example data for preview. Import your own private JSON to start tracking real applications.",digests:[],rows:example.map(([company,role,status,channel,next,priority],i)=>({id:"demo-"+i,company,role,status,stage:STATUS[status],channel,summary:"Fictional example only; not a real application.",next,priority,date:today(),applied:today(),deadline:"",deadlineLabel:"",evidence:"Demo",source:"",archived:false}))};
