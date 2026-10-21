(function(){
 'use strict';const $=id=>document.getElementById(id);
 $('deskBrazil').onclick=()=>$('tab-tracker').click();
 const brazilFrame=$('deskBrazilFrame');
 let brazilObserver;
 function sizeBrazilTracker(){
  if(brazilObserver)brazilObserver.disconnect();
  const body=brazilFrame.contentDocument&&brazilFrame.contentDocument.body;
  if(!body)return;
  const resize=()=>{const height=body.getBoundingClientRect().height;if(height>0)brazilFrame.style.height=Math.ceil(height+2)+'px'};
  resize();brazilObserver=new ResizeObserver(resize);brazilObserver.observe(body);
 }
 brazilFrame.addEventListener('load',sizeBrazilTracker);
 if(brazilFrame.contentDocument&&brazilFrame.contentDocument.readyState==='complete')sizeBrazilTracker();
 window.addEventListener('pagehide',()=>{if(brazilObserver)brazilObserver.disconnect()});
 $('deskImportButton').onclick=()=>$('deskImport').click();
 $('deskExport').onclick=async()=>{try{if(window.AtlasDesk.beforeExport)await window.AtlasDesk.beforeExport();const data=window.AtlasDesk.exportData(),blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='atlas-event-desk-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('deskStatus').textContent='Backup downloaded. It contains your local desk records.'}catch(err){$('deskStatus').textContent='Export failed: '+err.message}};
 $('deskImport').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5000000)throw Error('Use a JSON file smaller than 5 MB.');const data=JSON.parse(await file.text());window.AtlasDesk.importData(data);$('deskStatus').textContent='Imported. Existing records with matching IDs were updated. Reloading the desk…';location.reload()}catch(err){$('deskStatus').textContent='Import failed: '+err.message}e.target.value=''};
 if(!window.AtlasDesk.writable())$('deskStatus').textContent='Browser storage is unavailable. Editing is disabled; enable site storage before using the desk.';
})();
