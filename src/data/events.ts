export type Category = 'Conflict'|'Energy'|'Sanctions'|'Maritime';
export type Incident = {id:number,title:string,country:string,category:Category,lat:number,lng:number,date:string,severity:'High'|'Medium'|'Low',summary:string,source:string};
// Synthetic illustrative records. Do not present as verified reporting.
export const events:Incident[]=[
{id:1,title:'Illustrative port disruption scenario',country:'Yemen',category:'Maritime',lat:14.8,lng:42.9,date:'Demo',severity:'High',summary:'Synthetic scenario showing how a shipping disruption could appear in the intelligence feed.',source:'Demonstration data'},
{id:2,title:'Illustrative pipeline maintenance scenario',country:'Algeria',category:'Energy',lat:28.1,lng:3.1,date:'Demo',severity:'Medium',summary:'Synthetic example of an energy infrastructure monitoring event.',source:'Demonstration data'},
{id:3,title:'Illustrative sanctions designation',country:'Russia',category:'Sanctions',lat:55.7,lng:37.6,date:'Demo',severity:'Medium',summary:'Synthetic example of a sanctions-list change. Not an actual designation.',source:'Demonstration data'},
{id:4,title:'Illustrative border incident',country:'Ukraine',category:'Conflict',lat:49.0,lng:32.0,date:'Demo',severity:'High',summary:'Synthetic conflict-monitoring example, not a verified incident.',source:'Demonstration data'},
{id:5,title:'Illustrative LNG terminal advisory',country:'Qatar',category:'Energy',lat:25.9,lng:51.5,date:'Demo',severity:'Low',summary:'Synthetic operational advisory used to demonstrate filtering.',source:'Demonstration data'},
{id:6,title:'Illustrative vessel routing alert',country:'Egypt',category:'Maritime',lat:30.5,lng:32.3,date:'Demo',severity:'Medium',summary:'Synthetic maritime-routing scenario near the Suez Canal.',source:'Demonstration data'}];
