/* ===== Spells: registrazione giocatori e partita online ===== */
(()=>{
const CFG=window.SPELLS_FB;
if(!CFG||!CFG.apiKey||!window.firebase)return;
/* Spells aperto la prima volta dall'icona sulla schermata Home: l'iPhone la tratta come un'app nuova,
   quindi riprendo da lì il giocatore che aveva creato in Safari (il passaggio vale un'ora e una volta sola). */
const PK=(new URLSearchParams(location.search).get('k')||'').match(/^[A-Z0-9]{24}$/);
firebase.initializeApp(CFG);
const au=firebase.auth(),db=firebase.database();
if(CFG.emu){au.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});db.useEmulator('127.0.0.1',9000);}
const TS=firebase.database.ServerValue.TIMESTAMP,ref=p=>db.ref(p);
let R0=null,onKey=''; // stanza attiva
const N={uid:null,st:null,auto:false,me:undefined,on:false,room:null,err:''};
window.SPELLS_NET=N;
const clean=(s,d)=>String(s==null?'':s).replace(/[<>&"'`\\]/g,'').trim().slice(0,14)||d||'Giocatore';
const okAv=a=>typeof a==='string'&&a.length<60000&&(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(a)||/^https:\/\/image\.pollinations\.ai\/[A-Za-z0-9%.,_~()!*?=&\/-]+$/.test(a));
const fant=()=>!!N.me&&/^CHIEDE-CODICE/.test(N.me.dev||''); // non è un giocatore: sta solo chiedendo il codice allo staff
const can=()=>N.me&&!fant()&&(N.st==='ok'||(N.st==null&&N.auto));
const dev=()=>{const u=navigator.userAgent;const a=/iPhone/.test(u)?'iPhone':/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':'Altro';
  const b=/CriOS|Chrome\//.test(u)&&!/Edg/.test(u)?'Chrome':/FxiOS|Firefox/.test(u)?'Firefox':/Edg/.test(u)?'Edge':/Safari/.test(u)?'Safari':'browser';return a+', '+b;};
const AB='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd=n=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n;};
const recCode=()=>{let c=LS.getItem('spells_rec');if(!/^[A-Z0-9]{12}$/.test(c||'')){c=Array.from({length:12},()=>AB[rnd(32)]).join('');LS.setItem('spells_rec',c);}return c;};
const recShow=c=>c.replace(/(.{4})(?=.)/g,'$1-');
function toast(t){let e=$('#ntoast');if(!e){e=document.createElement('div');e.id='ntoast';document.body.appendChild(e);}e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),3200);}

let risQ=[],risB=false; // risultati da mandare alla classifica
/* ----- registrazione ----- */
let lastSent='',loaded=0;
async function sync(){
  if(N.elim||!N.uid||N.me===undefined||N.st==='no'||loaded<3||!hasProfile())return;
  const name=clean(myName()),av=myAv(),from=LS.getItem('spells_from');
  const p={name,g:myGender(),dev:dev(),rec:recCode()};if(okAv(av))p.av=av;if(from)p.from=from;
  const k=JSON.stringify(p);
  if(k!==lastSent||!N.me){lastSent=k;try{await ref('players/'+N.uid).set({...p,t:(N.me&&N.me.t)||TS,last:TS});LS.setItem('spells_reg',N.uid);}catch(e){lastSent='';return;}}
  try{const d=svExport();if(d!==sync.d&&d.length<120000){sync.d=d;await ref('rec/'+p.rec).set({uid:N.uid,d});}}catch(_){}
}
let passando=false;
async function passo(){ // true = sto riavviando con il giocatore ritrovato
  if(!PK||hasProfile()||LS.getItem('spells_passo')===PK[0])return false;
  try{const q=ref('ponte/'+PK[0]),v=(await q.get()).val();LS.setItem('spells_passo',PK[0]);if(!v||hasProfile())return false;
    const a=JSON.parse(v.a);if(!a.uid||!a.stsTokenManager||!svImport(v.d))return false;
    passando=true;showModal('<h2>Bentornato!</h2><p>Ritrovo il tuo giocatore…</p>');
    if(v.r)LS.setItem('spells_rec',v.r);LS.setItem('spells_reg',a.uid);await q.remove().catch(()=>{});await au.currentUser.delete();
    localStorage.setItem('firebase:authUser:'+CFG.apiKey+':[DEFAULT]',JSON.stringify(a));await LS.flush();location.reload();return true;
  }catch(_){passando=false;return false;}
}
au.onAuthStateChanged(async u=>{
  if(passando)return;
  if(!u){au.signInAnonymously().catch(()=>{N.err='rete';paint();});return;}
  if(u.uid===N.uid)return;if(await passo())return;N.uid=u.uid;
  const up=()=>{if(loaded<3)loaded++;check();};
  ref('status/'+N.uid).on('value',s=>{const o=N.st;N.st=s.val();if(loaded>=3&&o!==N.st&&N.st==='ok'&&!N.auto)toast('Sei stato approvato: ora puoi giocare online!');up();});
  ref('config/auto').on('value',s=>{N.auto=s.val()===true;up();});
  ref('players/'+N.uid).on('value',s=>{N.me=s.val();up();});msgOn();ntfOn();sfOn();codOn();manuOn();
});
let conn=false;ref('.info/connected').on('value',s=>{conn=s.val()===true;N.on=conn;if(!conn)onKey='';if(conn&&R0){presence();if(R0.open&&!R0.guest)showLobby(R0);}meOnline();bar();paint();});
function check(){
  if(loaded<3||N.elim)return;
  if(N.st==='no')LS.setItem('spells_block','1');else LS.removeItem('spells_block');
  block(N.st==='no');if(N.st==='no')return;
  if(!N.me&&LS.getItem('spells_reg')===N.uid&&hasProfile()){ // eliminato dal gestore
    lastSent='';gia=giaPaint.v=0;['spells_reg','spells_profile','spells_name','spells_avatar','spells_from','spells_rec','spells_room'].forEach(k=>LS.removeItem(k));
    N.room=null;profileScreen(false);toast('Questo giocatore è stato eliminato dallo staff.');return;
  }
  if(!check.t){check.t=1;sync();if(N.me)ref('players/'+N.uid+'/last').set(TS).catch(()=>{});}
  paint();
}
function block(b){
  let e=$('#nblock');if(!b){if(e)e.remove();return;}if(e)return;
  knockStop();stopRoom();if(hallOff)hallOff();if(N.uid)ref('online/'+N.uid).remove().catch(()=>{});onKey='';gid++;closePick();try{SFX.musicStop();}catch(_){}
  e=document.createElement('div');e.id='nblock';e.innerHTML=`<div>${IC('lock')}<h2>Accesso bloccato</h2><p>Chi gestisce Spells ha bloccato questo giocatore.<br>Se pensi sia un errore, contattalo.</p></div>`;document.body.appendChild(e);
}
if(LS.getItem('spells_block')==='1')block(true);

/* ----- schermate ----- */
const _menu=startMenu;
startMenu=function(){
  knockStop();stopRoom();_menu();
  const pc=$('#mAnch');
  if(pc)pc.insertAdjacentHTML('afterend',`<button class="big" id="oOpen" style="margin:10px 0 4px">${IC('chat')}Gioca Online</button><p class="hint" id="oSt"></p>
  <button class="big" id="oCl" type="button" data-ocl="" style="margin:0 0 14px" hidden>${IC('trophy')}Classifica</button>
  <div class="oinv"><b>Invita un amico a giocare</b><span>Mandagli il link: crea il suo giocatore e vi sfidate.</span><div class="pbtns"><button id="oShare" type="button">${IC('chat')}Invita</button><button id="oLink" type="button">${IC('clip')}Copia il link</button></div></div>
  <div id="oMz" hidden><div class="omazzo"><img src="img/mazzo.jpg" alt="Sacchetto nero, mazzo di carte Spells e cinque carte dei maghi" width="1040" height="507"><b>Ti piace Spells?<br>Chiedi il mazzo vero!</b><span>Le carte da tenere in mano, con il loro sacchetto.</span><button class="big" id="oVoglio" type="button">Lo voglio</button></div></div>`);
  {const c=$('#oCl'),l=$('#mLtd');if(c&&l)c.after(l);}
  sync();paint();msgPaint();
  {const c=$('#mLtd')||$('#oCl');if(c&&feste()&&!$('#oNat'))c.insertAdjacentHTML('afterend','<button class="big ins" id="oNat" type="button">Rivedi Babbo Natale</button>');}
  if(nuovoG&&hasProfile()){nuovoG=0;codMostra();}
};
const _prof=profileScreen;
/* prima di creare un giocatore si chiede se ce n'è già uno: così non nascono doppioni con l'icona o un altro telefono */
let gia=0,nuovoG=0;
function codMostra(){ // appena creato il giocatore: il codice c'è già, qui lo si vede e lo si copia
  showModal(`<h2>Giocatore creato!</h2><div class="mecard">${meAvHTML()}<b>${myName()}</b></div><p>Questo è il tuo codice di recupero. Il gioco lo ha già salvato:</p><div class="pbox"><b class="ncode corto">${recShow(recCode())}</b><button id="rcCopy" type="button" class="cdb">Copia</button></div>
  <div class="gibox"><span>Serve per ritrovare il tuo giocatore se cambi telefono o metti l’icona. Non darlo a nessuno.</span><small>Lo rivedi quando vuoi: tocca l’ingranaggio in alto, poi «Il mio codice».</small></div><button class="big" id="giOk" type="button" style="margin-top:14px">Ho capito, vai al menu</button>`);
}
const LET='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M3.500 7l8.500 6.500L20.500 7"/></svg>';
function giaMod(h){gid++;ui.mode='idle';ui.pedit=false;{const bx=$('#bExit');if(bx)bx.hidden=true;}showModal(h);giaPaint();}
function giaPaint(){ // letterina con le risposte dello staff
  const z=$('#giLet');if(!z)return;const n=msNew(),L=msL();z.hidden=!L.length;if(!L.length)return;
  z.innerHTML=`<button class="gilet${n?' nuova':''}" id="giPosta" type="button">${LET}<span>${n?'Lo staff ti ha risposto!':'I tuoi messaggi allo staff'}</span>${n?`<i>${n}</i>`:''}</button>`;
  if($('#giSi')&&!giaPaint.v){giaPaint.v=1;giaCodice();}
}
function giaChiedi(){
  giaMod(`<h2>Hai già un giocatore?</h2><div id="giLet" hidden></div><p>Se hai già giocato a Spells, da un altro telefono o prima di mettere l’icona, <b>non crearne uno nuovo</b>: qui ritrovi il tuo.</p>
  <button class="big" id="giSi" type="button" style="margin-top:14px">Sì, ho già un giocatore</button><button class="big ins" id="giNo" type="button" style="margin-top:10px">No, è la prima volta</button>`);
}
function giaCodice(c){
  giaMod(`<h2>Ritrova il tuo giocatore</h2><div id="giLet" hidden></div><p>Scrivi il tuo codice di recupero:</p><div class="pbox"><input id="rcIn" type="text" maxlength="16" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Codice di recupero" placeholder="ABCD-EFGH-JKLM" value="${txt(c||'')}"><button id="rcGo" type="button" class="cdb">Recupera</button></div><p class="hint" id="rcMsg" role="status" style="color:#ffe08a"></p>
  <p class="hint">Il codice te lo dà il gioco: 12 caratteri, lettere e numeri. Non lo scegli tu.</p>
  <div class="gibox"><b>Non hai il codice?</b><span>Chiedilo allo staff di Spells: ti risponde qui, con una letterina.</span><button class="big" id="giScrivi" type="button" style="margin:6px 0 2px">${LET}Scrivi allo staff</button><small>Se dove giocavi prima Spells si apre ancora, lo trovi anche lì: tocca la tua foto in alto a destra.</small></div>
  <button class="big ins" id="giInd" type="button" style="margin-top:12px">Torna indietro</button>`);
}
function giaPosta(){
  const gia1=msL().length>0;msgScreen.k='problema';giaPaint.v=1;
  giaMod(`<h2>Scrivi allo staff</h2><div id="msL"></div><div id="giUsaZ"></div><p class="mwait" id="msW" hidden><b>Messaggio mandato allo staff.</b> Quando rispondono, riapri Spells da qui: trovi la letterina con il codice.</p>
  ${gia1?'':`<p>Nome del tuo giocatore</p><div class="pbox"><input id="giNome" type="text" maxlength="14" autocomplete="off" placeholder="Il nome che usavi" aria-label="Nome del tuo giocatore"></div>`}
  <p id="msN">${gia1?'Scrivi ancora':'Aiutaci a capire che sei tu'}</p><textarea id="msX" maxlength="450" rows="3" aria-label="Il tuo messaggio" placeholder="${gia1?'Scrivi qui':'Per esempio: chi sei, che telefono usavi, quanti punti avevi'}"></textarea>
  <p class="hint">Lo legge solo chi gestisce Spells. Non scrivere password.</p><p class="hint" id="msE" role="alert" style="color:#ffb3a8;min-height:0"></p>
  <button class="big" id="msGo" type="button">Invia</button><button class="big ins" id="giCod" type="button" style="margin-top:10px">Torna indietro</button>`);msgPaint();
}
async function giaIscrivi(){ // per scrivere serve un nome nel database: resta segnato come «chiede il codice» e non è un giocatore
  const e=$('#msE'),i=$('#giNome');if(!i)return N.me?'':(e.textContent='Riprova tra qualche secondo.',null);
  const n=clean(i.value,' ').trim();if(!n){e.textContent='Scrivi il nome del tuo giocatore.';i.focus();return null;}
  if(!N.uid||loaded<3){e.textContent='Mi sto collegando: riprova tra qualche secondo.';return null;}
  try{await ref('players/'+N.uid).set({name:n,dev:('CHIEDE-CODICE '+dev()).slice(0,60),t:(N.me&&N.me.t)||TS,last:TS});}catch(_){e.textContent='Non sono riuscito a mandarlo. Riprova tra poco.';return null;}
  return 'Chiedo il codice di recupero del giocatore «'+n+'». ';
}
profileScreen=function(e){
  if(!e&&!hasProfile()&&!gia)return giaChiedi();
  _prof(e);const sv=$('#pSave');if(!sv)return;
  sv.insertAdjacentHTML('beforebegin',`<p class="hint" style="margin:8px 0 0">Nome, immagine e tipo di telefono si salvano nel database di Spells: li vede chi gestisce il gioco; nome e immagine li vedono anche gli altri giocatori approvati. <a href="privacy.html" target="_blank" rel="noopener">Privacy</a></p>`);
};
const _save=saveMenu;
saveMenu=function(){_save();const p=document.querySelector('#modal .panel');if(p&&LS.getItem('spells_reg'))p.querySelectorAll('.tm').forEach(x=>{if(/Dove si salva/.test(x.textContent))x.lastElementChild.textContent='telefono e database';});if(p&&hasProfile())p.querySelector('h2').insertAdjacentHTML('afterend',`<p class="hint">Il tuo codice di recupero: serve per ritrovare il giocatore se cambi telefono. Conservalo e non darlo a nessuno: solo chi gestisce Spells può vederlo, per aiutarti se lo perdi.</p><div class="pbox"><b class="ncode corto">${recShow(recCode())}</b><button id="rcCopy" type="button" class="cdb">Copia</button></div>`);if(p&&hasProfile()&&$('#modal #tBack'))$('#modal #tBack').insertAdjacentHTML('beforebegin',`<p style="margin-top:14px">Hai il codice di un altro tuo giocatore?</p><div class="pbox"><input id="rcIn" type="text" maxlength="16" autocapitalize="characters" autocomplete="off" placeholder="Codice di recupero"><button id="rcGo" type="button" class="cdb">Recupera</button></div><p class="hint" id="rcMsg" role="status"></p>`);};
function stTxt(){
  if(!conn||loaded<3)return N.err?'Non riesco a collegarmi. Controlla la linea.':'Collegamento in corso…';
  if(can())return 'Sfida un amico, ognuno dal suo telefono.';
  return 'In attesa di approvazione: intanto puoi giocare contro il computer.';
}
function paint(){meOnline();if(ui.menu)instTasto();if(conn&&can())hallOn();const e=$('#oSt');if(e)e.textContent=stTxt();const b=$('#oOpen');if(b)b.disabled=!(can()&&conn);{const c=$('#oCl');if(c)c.hidden=!(can()&&conn);if(can()&&conn&&risQ.length&&!risB)risManda();if(can()&&conn&&ui.menu){podio();if(mioC&&!$('#bMe .cup'))drawMe();}}if($('#oWaitOk')&&can())onlineMenu();
  if(can()&&conn&&joinLink&&$('#oOpen')&&!$('#splash')){const c=joinLink;joinLink=null;ask(c);}}
let joinLink=(new URLSearchParams(location.search).get('p')||'').toUpperCase().match(/^[A-Z]{3,10}-\d{3}$/);joinLink=joinLink&&joinLink[0];
setInterval(()=>{if(joinLink)paint();},700);
const esc=x=>clean(x);
const avH=(o,u)=>okAv(o.av)?`<div class="av ph" style="background-image:url('${o.av}')"></div>`:`<div class="av" style="--h:${hueOf(clean(o.name))}">${MAGE_SVG}</div>`;
/* elenco di tutti i giocatori approvati: serve per vedere anche chi è offline */
let EL={},elT=0,elK='';
const miniAv=a=>new Promise(r=>{if(!a||!/^data:/.test(a))return r(a);const i=new Image();i.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),m=Math.min(i.width,i.height);g.fillStyle='#2a1f55';g.fillRect(0,0,96,96);g.drawImage(i,(i.width-m)/2,(i.height-m)/2,m,m,0,0,96,96);r(c.toDataURL('image/jpeg',.72));}catch(_){r(null);}};i.onerror=()=>r(null);i.src=a;});
/* chi ha preso il regalo di Natale: l'ora dell'ultimo accesso cade tra Natale e il 6 gennaio, oppure porta il segno «mezzo millisecondo», che resta anche agli accessi dopo */
const donoSi=l=>typeof l==='number'&&(l%1===.5||(l>=NAT&&l<NAT+13*864e5));let scarto=0;ref('.info/serverTimeOffset').on('value',s=>{scarto=s.val()||0;});
async function iscrivi(){ // la mia riga nell'elenco
  const m=mine(),n=ntfSi(),k=m.name+(m.av||'').length+n+(Date.now()>=NAT);if(k===elK||!APG)return;elK=k;
  try{const v=(await ref('elenco/'+N.uid+'/l').get()).val(),ora=Date.now()+scarto,o={name:m.name,l:donoSi(v)||donoSi(ora)?Math.floor(ora)-3000+.5:TS,n},a=await miniAv(m.av);if(okAv(a)&&a.length<16000)o.av=a;const z=pid||await pidFai();if(!z||!await tenta(ref('elenco/'+N.uid).set({...o,p:z})))await ref('elenco/'+N.uid).set(o);}catch(_){elK='';}
}
function elCarica(f){if(!can()||(!f&&Date.now()-elT<45000))return;elT=Date.now();ref('elenco').orderByChild('l').limitToLast(80).get().then(s=>{EL=s.val()||{};hallPaint();}).catch(()=>{});}
const chi=u=>hall.online[u]||EL[u];
/* creatori del gioco: li nomina il gestore, che dà a ciascuno una carta limitata. Accettano sempre la sfida:
   se il creatore non c'è gioca il suo mago (il computer). La pagina Privacy dice che in alcuni casi il gioco gioca in automatico. */
let CR={},crOff=null;const isCr=u=>LC.includes(CR[u]);
/* di notte i creatori vanno offline come gli altri: dall'una, e tornano tra le 9:30 e le 10. Se uno è collegato davvero resta online */
const minR=t=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t)).split(':');return p[0]*60+ +p[1];};
const notte=(u,t)=>{const m=minR(t);return m>=60&&m<570+15*(Object.keys(CR).filter(isCr).sort().indexOf(u)%3);};
const crSv=u=>isCr(u)&&(!!hall.online[u]||!notte(u,Date.now()));
const CRT='Accetta sempre la sfida: la partita comincia tra poco.';
const crB=u=>isCr(u)?`<i class="crb">Creatore</i>`:'',crN=u=>isCr(u)?'<p class="crn">Creatore del gioco</p>':'';
function crOn(){if(crOff)return;const a=ref('creatori'),h=a.on('value',s=>{CR=s.val()||{};const c=CR[N.uid];if(setCreatore(c)){if(ui.crC)toast('Sei un creatore del gioco! Hai la carta limitata del Mago '+INFO[ui.crC].name+'.');if($('#mAnch'))startMenu();}hallPaint();},()=>{crOff=null;});crOff=()=>a.off('value',h);}
let hall={online:{},lobby:{}},hallOff=null;
let mrOff=null;function mrLiv(){ // quanto gioca forte Mr Processore: lo sceglie il gestore
  if(mrOff)return;const a=ref('elenco/mrlivello/l'),h=a.on('value',s=>{ui.mrL=['','facile','medio','difficile'][s.val()]||'';},()=>{mrOff=null;});mrOff=()=>a.off('value',h);
}
function hallOn(){ // elenco di chi è online e delle stanze aperte
  if(!can())return;crOn();mrLiv();if(hallOff)return;const a=ref('online'),b=ref('lobby');
  const h1=a.on('value',s=>{hall.online=s.val()||{};hallPaint();ciSono();},()=>{}),h2=b.on('value',s=>{hall.lobby=s.val()||{};hallPaint();chSee();},()=>{});
  hallOff=()=>{a.off('value',h1);b.off('value',h2);hallOff=null;hall={online:{},lobby:{}};};
}
const busy=()=>!R0?0:R0.guest?(G&&G.net&&G.over?0:1):R0.ch?2:0;
const stOf=o=>o.t===1?1:o.t===2?2:0;
const stT=['libero','in partita','in attesa'];
/* se il gioco è aperto due volte sullo stesso telefono (browser e icona), o la linea è saltata, l'altra chiusura mi segna offline: mi rimetto online */
let ciT=0;function ciSono(){
  if(ciT||!conn||!can()||hall.online[N.uid]||(document.hidden&&!busy()))return;
  ciT=setTimeout(()=>{ciT=0;if(hallOff&&conn&&can()&&!hall.online[N.uid]&&!(document.hidden&&!busy())){onKey='';meOnline();}},2500);
}
function meOnline(){ // mi faccio vedere online
  if(!conn||!can())return;const m=mine(),bz=busy(),k=JSON.stringify(m)+conn+bz+(document.hidden&&!bz);if(k===onKey)return;onKey=k;const p=ref('online/'+N.uid);if(document.hidden&&!bz){p.remove().catch(()=>{});return;}iscrivi();p.onDisconnect().remove();p.set({...m,t:bz||TS}).catch(()=>{onKey='';});
}
setInterval(()=>{if(!document.hidden&&($('#oOn')||$('#olg')))hallPaint();},60000);
function hallPaint(){
  {const lg=$('#olg');if(lg)lg.innerHTML=plGrid();}
  const e=$('#oRooms');if(!e||hallPaint.busy){chWatch();return;}
  const L=Object.entries(hall.lobby).filter(([c,o])=>/^[A-Z]{3,10}-\d{3}$/.test(c)&&!CHR.test(c)&&o&&o.host!==N.uid).sort((a,b)=>(b[1].t||0)-(a[1].t||0)).slice(0,30);
  e.innerHTML=L.length?L.map(([c,o])=>`<div class="oroom">${avH(o)}<div><b>${esc(o.name)}</b>${isCr(o.host)?'<small class="crs">Creatore del gioco</small>':''}<small>${o.priv===true?IC('lock')+'stanza privata':'aspetta un avversario'}, <b class="${o.am===true?'tam':'tpu'}">${o.am===true?'amichevole':'a punti'}</b></small></div><button class="cdb" data-oj="${c}" type="button">${o.priv===true?'Bussa':'Entra'}</button></div>`).join(''):'<p class="hint ovuoto">Nessuna stanza libera in questo momento. Aprine una tu!</p>';
  $('#oRT').textContent=L.length?`Stanze libere adesso: ${L.length}`:'Stanze libere adesso';
  const P=Object.entries(hall.online).filter(([u,o])=>u!==N.uid&&o);
  $('#oOn').innerHTML=`<p>Tocca una foto per sfidare</p>${plGrid()}`;chWatch();
}
/* ----- sfida diretta: una stanza privata riservata a un giocatore -----
   Il nome della stanza contiene la sigla dello sfidato: solo il suo gioco la riconosce e gli mostra l'invito. */
const CHR=/^SF[A-Z]{8}-\d{3}$/;
const sig=u=>{let o='';for(let k=1;k<=2;k++){let h=2166136261^k*7919;for(const ch of u)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;h^=h>>>13;h=Math.imul(h,2654435761)>>>0;for(let i=0;i<4;i++){o+=String.fromCharCode(65+h%26);h=Math.floor(h/26);}}return o;};
let chNo={},chT=0,chW={};
function chWatch(){Object.keys(chW).forEach(u=>{const o=hall.online[u];if(!o)delete chW[u];else if(!stOf(o)){delete chW[u];SFX.turn();toast(clean(o.name)+' adesso è libero: puoi sfidarlo!');}});}
const cpO=u=>POD[u]?cup(POD[u]):'';
/* contatori: quante partite a punti mi restano oggi */
let CNT=null;const restano=u=>{if(!CNT)return null;const io=CNT.gr(N.uid),cr=u!=='mr'&&isCr(u),k=cr?dCh(io,true,Date.now()):dCh([io,CNT.gr(u)].sort().join('|'),false,Date.now());return Math.max(0,(cr?1:2)-(CNT.D[k]||0));};
const cnO=u=>{const n=restano(u);if(n===null)return '';return `<small class="rst${n?'':' z'}">Sfida a punti <b>${n}/${u!=='mr'&&isCr(u)?1:2}</b></small>`;};
function plGrid(){ // le foto di chi è online
  const visti=new Set(),segno=u=>EL[u]&&EL[u].p,solo=u=>{const p=segno(u);if(!p)return true;if(visti.has(p))return false;visti.add(p);return true;}; // un giocatore che ha cambiato telefono si vede una volta sola
  solo(N.uid);const P=Object.entries(hall.online).filter(([u,o])=>u!==N.uid&&o&&o.name!==MRN).sort((a,b)=>stOf(a[1])-stOf(b[1])).slice(0,40);
  const F=Object.entries(EL).filter(([u,o])=>u!==N.uid&&o&&o.name&&!hall.online[u]&&o.name!==MRN).sort((a,b)=>(b[1].l||0)-(a[1].l||0)).slice(0,60);
  const C=Object.keys(CR).filter(u=>u!==N.uid&&crSv(u)&&chi(u)&&chi(u).name!==MRN).sort((a,b)=>!!hall.online[b]-!!hall.online[a]||((EL[b]||{}).l||0)-((EL[a]||{}).l||0)).filter(solo).sort((a,b)=>clean(chi(a).name).localeCompare(clean(chi(b).name))),nC=([u])=>!crSv(u);
  const Pn=P.filter(nC).filter(([u])=>solo(u)),Fn=F.filter(nC).filter(([u])=>solo(u));
  const cH=C.length?`<p class="ogt cr">Creatori del gioco</p><div class="ogrid">${C.map(u=>{const o=chi(u);return `<button type="button" class="opl cr s0" data-opl="${u}" aria-label="Sfida ${esc(o.name)}, creatore del gioco">${avH(o)}${cpO(u)}${crB(u)}<b>${esc(o.name)}</b><small>libero</small>${cnO(u)}</button>`;}).join('')}</div>`:'';
  return `${cH}<p class="ogt on">Online</p><div class="ogrid">${Pn.map(([u,o])=>`<button type="button" class="opl s${stOf(o)}" data-opl="${u}" aria-label="Sfida ${esc(o.name)}, ${stT[stOf(o)]}">${avH(o)}${cpO(u)}<b>${esc(o.name)}</b><small>${stT[stOf(o)]}</small>${cnO(u)}</button>`).join('')}<button type="button" class="opl s0" data-opl="mr" aria-label="Sfida Mr Processore, libero"><span class="av ph" style="background-image:url('${mrImg()}')"></span>${cpO('mr')}<b>${MRN}</b><small>libero</small>${cnO('mr')}</button></div>${Fn.length?`<p class="ogt">Offline</p><div class="ogrid">${Fn.map(([u,o])=>`<button type="button" class="opl s3" data-opl="${u}" aria-label="${esc(o.name)}, offline">${avH(o)}${cpO(u)}${crB(u)}<b>${esc(o.name)}</b><small>offline</small>${cnO(u)}</button>`).join('')}</div>`:''}`;
}
const sheet=(id,h)=>{const x=$('#'+id);if(x)x.remove();const d=document.createElement('div');d.id=id;d.className='osheet';d.setAttribute('role','dialog');d.innerHTML=`<div>${h.includes('data-ox')?XB('Chiudi').replace('class="mx"','class="mx" data-sx="1"'):''}${h}</div>`;document.body.appendChild(d);};
const unsheet=()=>document.querySelectorAll('#ochi,#olist,#omsg,#ontf,#ocl').forEach(x=>x.remove());
function plList(){elCarica();sheet('olist',`<h2>Giocatori</h2><p>Tocca una foto per sfidare.</p><div id="olg">${plGrid()}</div><button class="big" data-ox="1" type="button" style="opacity:.85">Chiudi</button>`);}
function plAsk(u){ // ho toccato una foto
  const no='<button class="big" data-ox="1" type="button" style="margin-top:8px;opacity:.85">Annulla</button>';
  if(u==='mr')return sheet('ochi',`<span class="av ph" style="background-image:url('${mrImg()}')"></span><h2>Sfidi Mr Processore?</h2><p>Gli arriva l'invito. Se accetta, si apre una stanza privata solo per voi due.</p><button class="big" data-osf="mr" type="button">Sfida Mr Processore</button>${no}`);
  if(crSv(u)){const o=chi(u);if(!o)return;const n=esc(o.name);return sheet('ochi',`${avH(o)}<h2>Sfidi ${n}?</h2>${crN(u)}<p>${CRT}</p><button class="big" data-osf="${u}" type="button">Sfida ${n}</button>${no}`);}
  if(!hall.online[u]&&EL[u]){const o=EL[u],n=esc(o.name);
    return o.n&&CFG.w?sheet('ochi',`${avH(o)}<h2>${n} è offline</h2><p>Mandiamo un avviso sul suo telefono, anche a gioco chiuso. Tu resti in attesa: se accetta, la partita comincia da sola.</p><button class="big" data-osf="${u}" type="button">Sfida ${n}</button>${no}`)
      :sheet('ochi',`${avH(o)}<h2>${n} è offline</h2><p>Non ha le notifiche attive, quindi l'avviso non può arrivare. La sfida si può fare quando torna online.</p>${no.replace('Annulla','Ho capito')}`);}
  const o=hall.online[u];if(!o)return toast('Questo giocatore non c\'è più.');const n=esc(o.name),b=stOf(o);
  if(b)return sheet('ochi',`${avH(o)}<h2>${n} è già impegnato</h2><p>${b===1?'Sta giocando un\'altra partita.':'Sta aspettando la risposta a un\'altra sfida.'}</p><button class="big" data-ow="${u}" type="button">Avvisami quando è libero</button>${no}`);
  sheet('ochi',`${avH(o)}<h2>Sfidi ${n}?</h2>${crN(u)}<p>Gli arriva l'invito. Se accetta, si apre una stanza privata solo per voi due.</p><button class="big" data-osf="${u}" type="button">Sfida ${n}</button>${no}`);
}
const chGet=()=>{try{return JSON.parse(LS.getItem('spells_sfida')||'null');}catch(_){return null;}};
function chHide(){const e=$('#osfida');if(e)e.remove();}
function chSee(){ // qualcuno mi ha sfidato?
  if(!N.uid||!can())return chHide();const me='SF'+sig(N.uid)+'-';
  let A=Object.entries(hall.lobby).filter(([c,o])=>c.startsWith(me)&&o&&o.host!==N.uid&&!chNo[c]&&hall.online[o.host]).sort((a,b)=>(a[1].t||0)-(b[1].t||0));
  const e=$('#osfida'),bz=busy();
  if(bz===1){chHide();return A.forEach(([c])=>chAns(c,false,'#occupato'));}
  if(bz===2){chHide();return A.forEach(([c,o])=>{if(o.host!==R0.ch.u)chAns(c,false,'#attesa');else if(N.uid<o.host)chAns(c,true);});} // ci siamo sfidati a vicenda: si parte
  if(!A.length)return chHide();if(e&&A.some(([c])=>c===e.dataset.c))return;chHide();const [c,o]=A[0];
  const d=document.createElement('div');d.id='osfida';d.dataset.c=c;d.setAttribute('role','alertdialog');
  d.innerHTML=`<div>${avH(o)}<h2>${esc(o.name)} ti sfida ${o.am===true?'in amichevole':'a punti'}!</h2>${crN(o.host)}<p class="clavv">${AMT}</p><p>${isCr(N.uid)?'Entri tu, oppure lasci giocare il tuo mago.':'Uno contro uno, adesso.'}</p><button class="big" data-osa="1" type="button">Accetta la sfida</button><button class="big" data-osa="0" type="button" style="margin-top:8px;opacity:.85">${isCr(N.uid)?'Lascia giocare il mago':'Non ora'}</button></div>`;
  document.body.appendChild(d);if(o.am!==true)valScrivi(d.querySelector('.clavv'),presto(vale({k:'o',a:o.host,b:N.uid,io:'b',x:isCr(N.uid)}),6000).catch(()=>null),prima);SFX.turn();try{navigator.vibrate&&navigator.vibrate([200,100,200]);}catch(_){}
}
function chAns(c,si,why){chNo[c]=1;chHide();if(Object.keys(SFD).length){ref('sfide/'+N.uid).remove().catch(()=>{});SFD={};}if(si){unsheet();document.querySelectorAll('#xconf').forEach(x=>x.remove());if(R0){const o=R0;if(o.guest){o.left=true;ref('rooms/'+o.c+'/pres/'+N.uid).set('via').catch(()=>{});}else if(o.host){o.left=true;stopRoom();ref('rooms/'+o.c).remove().catch(()=>{});}}return joinRoom(c);}setTimeout(chSee,300);
  const q=ref('rooms/'+c+'/knock/'+N.uid);q.set({name:why||'#no',t:TS}).catch(()=>{});}
async function mrAsk(){ // Mr Processore è il robot di casa: gioca dal telefono di chi lo sfida
  if(R0)leaveRoom();const my=++gid;
  showModal(`<h2>Sfida inviata</h2><div class="ochw"><span class="av ph" style="background-image:url('${mrImg()}')"></span><b>${MRN}</b></div><p class="hint nwait">Aspetto la sua risposta…</p><button class="big" id="oMenu" style="opacity:.85">Annulla la sfida</button>`);
  await new Promise(r=>setTimeout(r,1800+Math.random()*1600));if(my!==gid)return;toast(MRN+' ha accettato la sfida!');mrGo();
}
/* sfida a un creatore: gli arriva l'avviso sul telefono e ha circa due minuti (100-120 secondi, a caso) per entrare; poi gioca il suo mago.
   Se non può ricevere avvisi e non è nel gioco, è inutile far aspettare: bastano 30-60 secondi. */
function crTempo(r,u){
  const e=EL[u],da=hall.online[u]||(e&&e.n&&CFG.w)?[100,120]:[30,60];
  r.crT=Date.now()+(da[0]+Math.random()*(da[1]-da[0]))*(CFG.emu?50:1000);
  const t=setInterval(()=>{if(R0!==r||r.guest)return clearInterval(t);if(Date.now()>=r.crT){clearInterval(t);crCede(r);}},1000);
}
function crMago(w){gid++;ui.amic=!!w.am;mrGo({name:clean(w.name),av:okAv(w.av)?w.av:null,c:w.cr,u:w.u});}
function crCede(r){if(R0!==r||r.guest)return;const w=r.ch;r.left=true;ref('rooms/'+r.c).remove().catch(()=>{});LS.removeItem('spells_room');LS.removeItem('spells_open');stopRoom();crMago(w);}
async function challenge(u,am){
  unsheet();ui.amic=!!am;if(u==='mr'){return mrAsk();}
  if(!crSv(u)&&hall.online[u]&&stOf(hall.online[u]))return plAsk(u);
  const o=chi(u);if(!o)return onlineMenu('Questo giocatore non c\'è più.');
  const off=!hall.online[u],w={u,name:clean(o.name)};if(am)w.am=1;if(off)w.off=1;if(crSv(u))w.cr=CR[u];if(okAv(o.av))w.av=o.av;LS.setItem('spells_sfida',JSON.stringify(w));await createRoom('SF'+sig(u),am);
  const r=R0;if(!r||!r.ch)return;if(w.cr){crTempo(r,u);if(hall.online[u])setTimeout(()=>{if(R0===r&&!r.guest&&!r.crNo)sfAvvisa(r);},7000);else sfAvvisa(r);return;}if(off)return sfAvvisa(r);
  setTimeout(()=>{if(R0===r&&!r.guest)sfAvvisa(r);},7000); // è online ma non risponde: forse ha il telefono in tasca
}
/* avvisi immediati (Cloudflare) */
async function chiama(tipo,o){if(!CFG.w)return false;try{const q=await fetch(CFG.w,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tipo,io:N.uid,token:await au.currentUser.getIdToken(),...o})});return (await q.json()).ok===true;}catch(_){return false;}}
async function sfAvvisa(r){
  const u=r.ch.u;if(!CFG.w)return;let ok=false;
  try{const m={};m['sfide/'+u+'/'+N.uid]={name:clean(myName()),t:TS,...(r.am?{am:true}:{})};m['sfidet/'+N.uid]=TS;await db.ref().update(m);ok=await chiama('sfida',{a:u,cr:r.ch.cr?1:0});}catch(_){}
  if(R0!==r||r.guest||!$('#oW'))return;
  if(ok)$('#oW').textContent='Avviso mandato sul telefono di '+r.ch.name+'. Aspetto la sua risposta…';
  else if(r.ch.off)$('#oW').textContent='Non sono riuscito ad avvisare '+r.ch.name+'. Riprova tra un minuto.';
}
/* qualcuno mi ha sfidato mentre non c'ero */
let SFD={},sfOff=null;
function sfOn(){if(sfOff)sfOff();const a=ref('sfide/'+N.uid),h=a.on('value',s=>{SFD=s.val()||{};},()=>{});sfOff=()=>a.off('value',h);}
function sfPop(){
  if(!can()||!hallOff||R0||KN||!$('#mAnch')||$('#modal').hidden||$('#splash')||document.querySelector('.osheet,#osfida,#nblock'))return;
  if(!sfPop.t){sfPop.t=Date.now();return;}if(Date.now()-sfPop.t<4000)return; // prima do il tempo all'invito vero di comparire
  const L=Object.entries(SFD).filter(([u,s])=>s&&s.t&&Date.now()-s.t<43200000).sort((a,b)=>b[1].t-a[1].t);if(!L.length)return;
  const [u,s]=L[0],me='SF'+sig(N.uid)+'-';if(Object.entries(hall.lobby).some(([c,o])=>c.startsWith(me)&&o&&!chNo[c]))return;
  ref('sfide/'+N.uid).remove().catch(()=>{});SFD={};
  sheet('ochi',`${avH(chi(u)||{name:s.name})}<h2>${esc(s.name)} ti ha sfidato</h2><p>${isCr(N.uid)&&!notte(N.uid,s.t)?`Era ${when(s.t)}: al tuo posto ha giocato il tuo mago.`:`Era ${when(s.t)}, ma adesso non ti sta più aspettando.`}</p><button class="big" data-opl="${u}" type="button">Sfida tu</button><button class="big" data-ox="1" type="button" style="margin-top:8px;opacity:.85">Chiudi</button>`);
}
setInterval(sfPop,1300);
function chWait(r){const w=r.ch;
  if(w.cr)return showModal(`<h2>Sfida a un creatore</h2><div class="ochw">${avH(w)}<b>${esc(w.name)}</b><p class="crn">Creatore del gioco</p></div><p class="hint nwait">Sfida mandata! Resta in questa schermata, per attendere il giocatore…</p><button class="big" id="oLeave" style="opacity:.85">Annulla la sfida</button>`);
  showModal(`<h2>Sfida inviata</h2><div class="ochw">${avH(w)}<b>${esc(w.name)}</b></div><p class="hint nwait" id="oW">Aspetto la sua risposta…</p><div id="oKn"></div><p class="hint">${w.off?'Resta su questa schermata: appena apre il gioco e accetta, la partita comincia da sola.':'Sul suo schermo è comparso il tuo invito. Se accetta, la partita comincia da sola.'}</p><button class="big" id="oLeave" style="opacity:.85">Annulla la sfida</button>`);
  clearTimeout(chT);chT=setTimeout(()=>{if(R0===r&&!r.guest&&$('#oW'))$('#oW').textContent=w.name+' non risponde ancora: forse ha il telefono in tasca.';},45000);}
function chEnd(r,m){if(r.ch&&r.ch.cr){if(!r.crNo){r.crNo=1;r.crT=Math.min(r.crT||1/0,Date.now()+4000+Math.random()*8000);}return;}r.left=true;ref('rooms/'+r.c).remove().catch(()=>{});LS.removeItem('spells_room');LS.removeItem('spells_open');stopRoom();onlineMenu(m);}
const HOW=`<ul><li><b>Tocca la foto</b> di chi è online: gli arriva la tua sfida e, se accetta, giocate subito in una stanza privata. Se è già impegnato, te lo diciamo. Se è offline, gli mandiamo un avviso sul telefono.</li><li><b>I creatori del gioco</b> quando sono online accettano sempre la sfida: la partita comincia entro due minuti.</li><li><b>Apri una stanza</b> e aspetta: gli altri la vedono e il primo che entra gioca contro di te.</li><li><b>Stanza privata:</b> la accendi con un tocco. Nessuno entra da solo: chi vuole giocare bussa, tu vedi il suo nome e decidi.</li><li><b>Cerca stanze</b> per vedere quelle libere. Con il lucchetto devi bussare.</li><li>Durante la partita chi ha aperto la stanza tiene il gioco aperto: se esce, la partita si ferma. Nelle partite a punti chi resta fuori più di 5 minuti perde.</li><li><b>A punti o amichevole:</b> lo sceglie chi sfida o chi apre la stanza. L'amichevole non cambia la classifica.</li></ul>`;
let podT=0,POD={};async function podio(){ // coppe dei primi tre anche sulle foto dei giocatori online
  if(Date.now()-podT<120000)return;podT=Date.now();try{await clDati('sempre');hallPaint();}catch(_){}
}
/* il mio cappello sulla mia foto in alto a destra: c'è solo finché sono nei primi tre */
let mioC=+LS.getItem('spells_pos')||0;
function mioPos(n){if(n===mioC)return;const su=n&&(!mioC||n<mioC);mioC=n;LS.setItem('spells_pos',String(n));drawMe();if(su&&ui.menu)toast(`Sei ${PO[n].toLowerCase()} in classifica: il cappello è tuo!`);}
const _dme=drawMe;drawMe=function(){_dme();const b=$('#bMe');if(!b||b.hidden)return;b.insertAdjacentHTML('beforeend','<span class="mlab" aria-hidden="true">Profilo</span>');if(!mioC||!can())return;b.insertAdjacentHTML('beforeend',cup(mioC));b.setAttribute('aria-label',b.getAttribute('aria-label')+`. ${PO[mioC]} in classifica`);};
const _mem=meMenu;meMenu=function(){_mem();const c=$('#modal .mecard');if(!c||!mioC||!can())return;c.insertAdjacentHTML('afterbegin',cup(mioC));c.insertAdjacentHTML('beforeend',`<small>${PO[mioC]} in classifica</small>`);};
/* ----- Scarica Spells: icona nella schermata Home ----- Android: finestra del telefono. iPhone: guida animata, Apple non permette altro */
const andr=/Android/.test(navigator.userAgent),instSi=()=>!casa&&!!(window.INST||iOS||(andr&&LS.getItem('spells_inst')!=='1'));
const SHI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 6.500L12 2.500l4 4M7 10H5.500v11h13V10H17"/></svg>',PTI='<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.500" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.500" cy="12" r="2"/></svg>',PIU='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M12 8v8M8 12h8"/></svg>',SCA='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M7.500 10l4.500 4.500L16.500 10M4.500 17v3.500h15V17"/></svg>';
window.instVedi=fatto=>{const b=$('#oIns');if(b&&!instSi())b.remove();else if(!b)instTasto();if(fatto){toast('Fatto! Trovi Spells tra le app del telefono.');const g=$('#insg');if(g)g.remove();}};
function instTasto(){} // Scarica Spells sta nelle Impostazioni
/* schermata dopo il logo, prima del menu: a ogni apertura; con la X torna il giorno dopo */
let insV=0;const insO=()=>new Date().toLocaleDateString('sv');
function instVia(){const e=$('#insb');if(e){e.classList.add('via');e.id='';setTimeout(()=>e.remove(),380);}}
setInterval(()=>{const e=$('#insb');if(e){if(!ui.menu||!instSi()||document.querySelector('.osheet,#osfida,#nblock,#manut'))instVia();return;}
  if(insV||!instSi()||manu||joinLink||nataleOra()||!hasProfile()||!can()||LS.getItem('spells_insf')==='1'||LS.getItem('spells_insx')===insO())return;
  const sp=$('#splash');if(sp?!sp.classList.contains('out')||document.querySelector('.osheet,#osfida,#nblock,#manut'):!libero())return;
  insV=1;const d=document.createElement('div');d.id='insb';d.setAttribute('role','dialog');d.setAttribute('aria-label','Aggiungi Spells alla Home');
  d.innerHTML=`<style>body:has(#insb) #ntoast{visibility:hidden}.insb{position:fixed;inset:0;z-index:59;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:calc(env(safe-area-inset-top) + 20px) 24px calc(env(safe-area-inset-bottom) + 24px);text-align:center;color:#fff;background:radial-gradient(circle at 50% 34%,#3b2378 0%,#170c36 55%,#07041a 100%);overflow:auto}.insb.via{transition:opacity .36s;opacity:0;pointer-events:none}.insb .il{position:relative;width:min(42vw,170px,26vh);margin-bottom:10px}.insb .il:before{content:'';position:absolute;inset:-38%;border-radius:50%;background:radial-gradient(circle,rgba(255,214,110,.5),rgba(255,214,110,0) 66%);animation:iL 2.6s ease-in-out infinite}.insb .il img{position:relative;width:100%;display:block;border-radius:24%;box-shadow:0 0 0 2px #e9c46a,0 14px 34px rgba(0,0,0,.6);animation:iG 3.4s ease-in-out infinite}@keyframes iL{50%{opacity:.55;transform:scale(1.1)}}@keyframes iG{50%{transform:translateY(-7px)}}.insb h2{margin:0;font:700 27px/1.2 Cinzel,Georgia,serif;color:#ffe08a;max-width:330px}.insb p{margin:0 0 8px;font:500 17px/1.4 system-ui,-apple-system,sans-serif;color:#e4dbfa;max-width:310px}.insb .big{width:min(84vw,320px);margin:0}.insb .big svg{width:20px;height:20px;vertical-align:-4px;margin-right:9px}.insb .ip{background:none;border:0;color:#d9cff5;font:600 17px/1 system-ui,-apple-system,sans-serif;padding:14px 24px;cursor:pointer}.insb .ick{display:flex;align-items:center;gap:11px;min-height:44px;padding:4px 8px;font:500 16px/1.3 system-ui,-apple-system,sans-serif;color:#e4dbfa;text-align:left;cursor:pointer}.insb .ick input{appearance:none;-webkit-appearance:none;flex:none;width:26px;height:26px;margin:0;border:2px solid #e9c46a;border-radius:8px;background:rgba(20,10,50,.7);display:grid;place-items:center}.insb .ick input:checked{background:#e9c46a}.insb .ick input:checked:after{content:'✓';color:#201400;font:800 18px/1 system-ui}.insb .ix{position:absolute;right:14px;top:calc(env(safe-area-inset-top) + 14px);width:48px;height:48px;border-radius:50%;border:1.5px solid #e9c46a;background:rgba(20,10,50,.7);color:#ffe9b0;font:400 27px/1 system-ui;cursor:pointer;padding:0}@media(max-height:460px){.insb{gap:9px;padding-top:14px;padding-bottom:8px}.insb .il{width:88px;margin:0}.insb h2{font-size:22px;max-width:none}.insb p{font-size:15px;max-width:none;margin:0}.insb .ip{padding:7px 24px}.insb .ick{min-height:36px}}@media(min-height:461px) and (max-height:560px){.insb{gap:9px}.insb .il{width:92px}.insb h2{font-size:23px}.insb .ip{padding:9px 24px}}</style><button class="ix" type="button" aria-label="Chiudi">×</button><div class="il"><img src="icona-s.png" alt=""></div><h2>Aggiungi Spells alla tua Home</h2><p>Lo apri con un tocco, come una vera app. Funziona con sistema iOS (Apple) e sistema Android.</p><button class="big iv" type="button">${SCA}Scarica per ${iOS?'Apple (iOS)':andr?'Android':'computer'}</button><button class="ip" type="button">Più tardi</button><label class="ick"><input type="checkbox"><span>Ho già messo l’icona, non mostrarlo più</span></label>`;
  d.className='insb';document.body.appendChild(d);d.querySelector('.ick input').addEventListener('change',e=>{SFX.tap();if(e.target.checked){LS.setItem('spells_insf','1');setTimeout(()=>{if(e.target.checked)instVia();},600);}else LS.setItem('spells_insf','');});
  d.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('.ix,.ip')){SFX.tap();LS.setItem('spells_insx',insO());instVia();}else if(e.target.closest('.iv')){SFX.confirm();instVia();instVai();}});
},120);
async function instVai(){
  if(window.INST){const e=window.INST;e.prompt();const s=await e.userChoice.catch(()=>null);if(s&&s.outcome==='accepted'){window.INST=null;LS.setItem('spells_inst','1');window.instVedi();}return;}
  instGuida();
}
/* guida ferma: tutti i passaggi insieme, in alto, così restano visibili mentre si tocca in basso */
const RIG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M4 6.500h16M4 12h16M4 17.500h11"/></svg>',GIU='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>';
function instGuida(bar){
  const u=navigator.userAgent,cr=/CriOS|FxiOS|EdgiOS/.test(u),ve=+((u.match(/Version\/(\d+)/)||[])[1]||0),pad=iOS&&!/iPhone/.test(u),chi=iOS&&!cr&&!pad&&ve>=26;
  const b=andr?(/SamsungBrowser/.test(u)?'g':'m'):cr||pad?'t':!chi?'s':bar||(ve>=27?'p':'b');
  const con=[SHI,'Tocca <b>Condividi</b>'],alt=chi?[[GIU,'Tocca <b>Visualizza altro</b>','Se non c’è, scorri in giù']]:[],home=[PIU,(chi?'T':'Scorri e t')+'occa <b>Aggiungi alla schermata Home</b>'],agg=['✓','Tocca <b>Aggiungi</b>, in alto a destra'];
  const T={g:[[RIG,'Tocca le <b>tre lineette</b>, in basso a destra'],[PIU,'Tocca <b>Aggiungi pagina a</b>'],['✓','Scegli <b>Schermata Home</b> e conferma']],m:[[PTI,'Tocca i <b>tre puntini</b> del browser, in alto o in basso a destra'],[PIU,'Tocca <b>Installa app</b> o <b>Aggiungi a schermata Home</b>'],['✓','Conferma con <b>Installa</b>']],
    t:[[SHI,'Tocca questo <b>quadratino</b>, in alto a destra'],...alt,home,agg],s:[[SHI,'Tocca questo <b>quadratino</b>, in basso al centro'],...alt,home,agg],
    p:[[RIG,'Tocca queste <b>lineette</b>, in basso vicino all’indirizzo'],con,...alt,home,agg],b:[[PTI,'Tocca i <b>tre puntini</b>, in basso a destra'],con,...alt,home,agg]}[b];
  const v=$('#insg');if(v)v.remove();const d=document.createElement('div');d.id='insg';d.className=b==='t'?'su':'';d.setAttribute('role','dialog');d.setAttribute('aria-label','Come mettere Spells sul telefono');
  d.innerHTML=`<style>#insg{position:fixed;inset:0;z-index:8800;background:radial-gradient(circle at 50% 20%,#3b2378,#170c36 55%,#07041a);color:#fff;display:flex;flex-direction:column;align-items:center;gap:9px;padding:calc(env(safe-area-inset-top) + 12px) 14px 84px;overflow:auto;font:500 17px/1.28 system-ui,-apple-system,sans-serif}#insg.su{padding-top:calc(env(safe-area-inset-top) + 84px);padding-bottom:16px}#insg h2{margin:0 0 2px;font:700 22px/1.2 Cinzel,Georgia,serif;color:#ffe08a;text-align:center}#insg ol{list-style:none;margin:0;padding:0;width:100%;max-width:400px;display:flex;flex-direction:column;gap:8px}#insg li{display:flex;align-items:center;gap:12px;min-height:60px;padding:6px 12px;border-radius:16px;background:rgba(20,10,50,.75);border:1.5px solid rgba(233,196,106,.5)}#insg li:first-child{border-color:#ffd84d;box-shadow:0 0 16px rgba(255,214,77,.35)}#insg li>i{flex:none;width:26px;font:800 24px/1 system-ui;color:#ffe08a;text-align:center}#insg li>u{flex:none;width:46px;height:46px;border-radius:12px;background:#f2f2f7;color:#1c1c1e;display:grid;place-items:center;text-decoration:none;font:800 24px/1 system-ui}#insg li:first-child>u{background:#ffd84d}#insg li svg{width:29px;height:29px;display:block}#insg li b{color:#ffe08a;font-weight:700}#insg small{display:block;font-size:14px;color:#cfc4ee;margin-top:2px}#insg .gd{background:none;border:0;color:#d9cff5;font:600 16px/1.2 system-ui;text-decoration:underline;text-underline-offset:4px;padding:11px 18px;cursor:pointer}#insg .gk{width:min(84vw,300px);margin:4px 0 0}#insg .fr{position:fixed;width:52px;height:52px;color:#ffd84d;filter:drop-shadow(0 0 9px rgba(255,200,40,.95));pointer-events:none}#insg .fr svg{width:100%;height:100%;display:block;animation:gFr .8s ease-in-out infinite}@keyframes gFr{50%{transform:translateY(10px)}}#insg .fr.s{left:50%;margin-left:-26px;bottom:6px}#insg .fr.p{left:29.5%;margin-left:-26px;bottom:6px}#insg .fr.b,#insg .fr.g{right:9px;bottom:6px}#insg .fr.m{display:none}#insg .fr.t{right:9px;top:calc(env(safe-area-inset-top) + 8px);transform:rotate(180deg)}@media(max-height:460px){#insg .fr{display:none}#insg{padding-bottom:12px}}@media(max-height:560px){#insg{gap:6px}#insg h2{font-size:18px}#insg ol{gap:4px}#insg li{min-height:42px;padding:2px 10px;font-size:15px}#insg li>u{width:34px;height:34px}#insg small{display:none}#insg .gd{padding:6px}#insg .gk{margin:0}}</style>
<h2>Metti Spells sul telefono</h2><ol>${T.map(([ic,t,n],k)=>`<li><i>${k+1}</i><u>${ic}</u><span>${t}${n?`<small>${n}</small>`:''}</span></li>`).join('')}</ol>
<button class="big gk" type="button">Chiudi</button>${chi?`<button class="gd" type="button">${b==='s'?'Torna indietro':'Non vedi '+(b==='p'?'le lineette':'i tre puntini')+'? Tocca qui'}</button>`:''}<div class="fr ${b}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 2h6v10h5.500L12 22 3.500 12H9z"/></svg></div>`;
  document.body.appendChild(d);
  d.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('.gk')){SFX.tap();d.remove();}else if(e.target.closest('.gd')){SFX.tap();instGuida(b==='s'?'':'s');}});if(iOS&&!bar&&bar!==''&&LS.getItem('spells_reg'))ponte();
}
function onlineMenu(msg){
  const r=LS.getItem('spells_room');hallOn();elCarica();
  showModal(`<h2>Gioca Online</h2>${msg?`<p class="hint" id="oMsg" style="color:#ffb3a8;min-height:0">${msg}</p>`:''}
  ${r?`<button class="big" id="oBackR" style="margin-bottom:12px">${IC('play')}Rientra nella tua partita</button>`:''}
  <button class="big" id="oFind">Cerca stanze</button><p id="oRT">Stanze libere adesso</p><div id="oRooms"></div>
  <button class="big" id="oNew" style="margin-top:10px">Apri una stanza</button><p class="hint">Tutti i giocatori approvati la vedono e il primo che entra gioca contro di te.</p>
  <div id="oOn"></div>
  <details class="ohow"><summary>Come funzionano le stanze</summary>${HOW}</details>
  <button class="big" id="oMenu" style="margin-top:8px;opacity:.85">Torna al menu</button>`);hallPaint();podio();
}
function ask(c){showModal(`<h2>${LS.getItem('spells_room')===c?'Rientri in partita?':'Sei stato sfidato!'}</h2><p>Un amico ti aspetta nella sua stanza.</p><p class="clavv" id="oAskT">&nbsp;</p><button class="big" id="oAskGo" data-c="${c}">Entra nella partita</button><button class="big" id="oMenu" style="margin-top:8px;opacity:.85">Non ora</button>`);ref('rooms/'+c+'/am').get().then(s=>{const e=$('#oAskT');if(e)e.textContent=s.val()===true?AMT:'Partita a punti: 3 se vinci, 1 se perdi.';}).catch(()=>{const e=$('#oAskT');if(e)e.remove();});}
const W=['DRAGO','MAGO','LUNA','FUOCO','GRIFO','TORRE','CORVO','SPADA','RUNA','LUPO','STELLA','CRISTALLO','FENICE','GOLEM','OMBRA','TUONO','PIUMA','GEMMA','ELFO','NEBBIA'];
const link=c=>location.origin+location.pathname+'?p='+c;
const SITE=()=>location.origin+location.pathname.replace(/index\.html$/,'');
const passa=()=>`Vieni a giocare a Spells, il gioco di carte dei maghi! Apri il link, crea il tuo giocatore e sfidami: ${SITE()}`;
async function share(){if(navigator.share){try{await navigator.share({title:'Spells',text:'Vieni a giocare a Spells, il gioco di carte dei maghi! Crea il tuo giocatore e sfidami.',url:SITE()});return;}catch(e){if(e&&e.name==='AbortError')return;}}window.open('https://wa.me/?text='+encodeURIComponent(passa()),'_blank');}
const invite=c=>`Ti sfido a Spells! Apri questo link per entrare nella mia stanza: ${link(c)}`;
function waitScreen(r){
  showModal(`<h2>La tua stanza</h2><p class="clavv">${r.am?AMT:'Partita a punti: 3 se vinci, 1 se perdi.'}</p><p class="hint nwait" id="oW"></p><div id="oKn" aria-live="polite"></div>
  <button id="oPrivT" type="button" class="opt" role="switch"></button>
  <button class="big" id="oPl" type="button">${IC('chat')}Cerca giocatore online</button><p class="hint">Tocchi la sua foto e gli mandi la sfida: la stanza diventa privata, solo per voi due.</p>
  <p>Come funziona</p>${HOW}
  <p>Vuoi avvisare un amico?</p><div class="pbtns"><button id="oWa" type="button">${IC('chat')}WhatsApp</button><button id="oCp" type="button">${IC('clip')}Copia l'invito</button></div>
  <div class="pbtns"><button id="pRules" type="button">${IC('book')}Regolamento del gioco</button></div>
  <button class="big" id="oLeave" style="opacity:.85">Chiudi la stanza</button>`);waitPaint(r);
}
function waitPaint(r){
  const t=$('#oPrivT');if(!t||R0!==r)return;
  t.classList.toggle('on',!!r.priv);t.setAttribute('aria-checked',!!r.priv);
  t.innerHTML=`${IC(r.priv?'lock':'unlock')}<span><b>${r.priv?'Stanza privata':'Stanza aperta a tutti'}</b><small>${r.priv?'Entra solo chi decidi tu. Tocca per aprirla a tutti.':'Tocca per renderla privata.'}</small></span><i></i>`;
  $('#oW').textContent=r.priv?'Aspetto che qualcuno bussi…':'Aspetto che entri qualcuno…';
  const K=Object.entries(r.knock||{}).filter(([u])=>!(r.ansd||{})[u]);
  $('#oKn').innerHTML=K.map(([u,o])=>`<div class="oroom okn">${avH(o)}<div><b>${esc(o.name)}</b><small>vuole entrare</small></div><button class="cdb si" data-osi="${u}" type="button">Fai entrare</button><button class="cdb" data-ono="${u}" type="button">No</button></div>`).join('');
}
async function setPriv(){const r=R0;if(!r||!r.host||r.guest||r.pbusy)return;r.pbusy=1;const v=!r.priv;try{await ref('rooms/'+r.c+'/priv').set(v);r.priv=v;showLobby(r);if(!v&&r.knock)Object.keys(r.knock).forEach(u=>{if(!(r.ansd||{})[u])answer(u,true);});}catch(_){toast('Non riesco a cambiare la stanza: controlla la linea.');}r.pbusy=0;waitPaint(r);}
function answer(u,si){const r=R0;if(!r||!r.host)return;r.ansd=r.ansd||{};r.ansd[u]=1;ref('rooms/'+r.c+'/ans/'+u).set(si?'si':'no').catch(()=>{delete r.ansd[u];waitPaint(r);});if(si&&$('#oW'))$('#oW').textContent='Sta entrando…';waitPaint(r);}
/* chi bussa a una stanza privata */
let KN=null;
function knockStop(){if(!KN)return;const k=KN;KN=null;k.off.forEach(f=>f());const q=ref('rooms/'+k.c+'/knock/'+N.uid);q.onDisconnect().cancel();q.remove().catch(()=>{});}
async function knock(c,who){
  knockStop();const k=KN={c,off:[]},base='rooms/'+c+'/';
  showModal(`<h2>Stanza privata</h2><p>Hai bussato${who?' alla stanza di <b>'+who+'</b>':''}.</p><p class="hint nwait">Aspetto che ti faccia entrare…</p><p class="hint">Chi ha aperto la stanza vede il tuo nome e decide se farti entrare.</p><button class="big" id="oKx" style="opacity:.85">Annulla</button>`);
  const end=m=>{if(KN!==k)return;knockStop();onlineMenu(m);};
  try{const q=ref(base+'knock/'+N.uid);q.onDisconnect().remove();await q.set({...mine(),t:TS});}catch(_){return end('Non puoi bussare a questa stanza: ti hanno già detto di no, oppure non c\'è più.');}
  if(KN!==k)return;
  const w=(p,f)=>{const q=ref(base+p),h=q.on('value',s=>f(s.val()),()=>{});k.off.push(()=>q.off('value',h));};
  w('ans/'+N.uid,v=>{if(KN!==k)return;if(v==='no')end((who||'Il giocatore')+' non ti ha fatto entrare.');else if(v==='si'){knockStop();joinRoom(c);}});
  w('guest',v=>{if(v&&v!==N.uid)end('Nel frattempo è entrato un altro giocatore.');});
  w('host',v=>{if(!v)end('La stanza è stata chiusa.');});
}

/* ----- messaggi al team -----
   Non è una chat: il giocatore scrive, il messaggio resta lì e la risposta arriva quando il team può. */
let MS=null,MI={},msOff=null,msSeen=0;
const txt=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const when=t=>new Date(t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const msL=()=>Object.values(MS||{}).filter(m=>m&&m.t).sort((a,b)=>a.t-b.t);
const msNew=()=>msL().filter(m=>m.da==='t'&&m.t>(MI.lp||0)).length;
const MSK={mazzo:'Ciao! Mi piace Spells e vorrei il mazzo di carte vero. Mi dite come posso averlo?'};
const letto=()=>{ref('msgi/'+N.uid+'/lp').set(TS).catch(()=>{});if(APG&&APG.s)ref('avvisi/pg/'+N.uid+'/l').set(TS).catch(()=>{});};
function msgOn(){
  if(msOff)msOff();const a=ref('msg/'+N.uid),b=ref('msgi/'+N.uid);
  const h1=a.on('value',s=>{MS=s.val()||{};msgPaint();},()=>{MS=null;msgPaint();}),h2=b.on('value',s=>{MI=s.val()||{};msgPaint();},()=>{});
  msOff=()=>{a.off('value',h1);b.off('value',h2);msOff=null;};
}
function msgPaint(){
  if(!hasProfile()){giaPaint();const z=$('#giUsaZ');if(z){const m=msL().filter(m=>m.da==='t').map(m=>(String(m.x).toUpperCase().match(/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/)||[])[0]).filter(Boolean).pop();z.innerHTML=m?`<button class="big" id="giUsa" type="button" data-c="${m}" style="margin:4px 0 12px">Usa il codice ${m}</button>`:'';}}
  const z=$('#oMz');if(z)z.hidden=!(MS&&hasProfile());
  const n=msNew(),b=document.querySelector('#oScrivi .nbad');if((ui.meN||0)!==n){ui.meN=n;drawMe();}
  if(MS&&navigator.setAppBadge)(n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{});
  if(b){b.hidden=!n;b.textContent=n;$('#oScrT').textContent=n?'Lo staff ti ha risposto':'Scrivi allo staff';}
  const e=$('#msL');if(e){const L=msL();
    e.innerHTML=L.map(m=>`<div class="ms ${m.da==='t'?'mt':'mg'}"><small>${m.da==='t'?'Team di Spells':'Tu'}, ${when(m.t)}</small>${txt(m.x)}</div>`).join('');
    const u=L[L.length-1],w=$('#msW');w.hidden=!u||u.da==='t';
    $('#msN').textContent=u?'Vuoi aggiungere qualcosa?':$('#giNome')?'Aiutaci a capire che sei tu':'Il tuo messaggio';
    if(n)letto();
  }else if(n&&n!==msSeen&&!$('#mAnch')&&!(G&&G.net&&!G.over)&&!$('#splash'))toast('Lo staff di Spells ti ha risposto: lo trovi nel menu, in alto a destra.');
  msSeen=n;
}
/* ----- Impostazioni: si aprono dall'ingranaggio in alto. Ogni cosa sta solo qui ----- */
const sv0=(d,x='')=>`<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IMI={ing:sv0('<path d="M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),cam:sv0('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>'),chi:sv0('<circle cx="8" cy="15.500" r="4.500"/><path d="M11.200 12.300L20 3.500M16 7.500l3 3"/>'),scu:sv0('<path d="M12 3l8 3v6c0 4.500-3.200 7.700-8 9-4.800-1.300-8-4.500-8-9V6z"/>'),ces:sv0('<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>')};
const imR=(id,ic,t,s,x='')=>`<button class="imr${x}" id="${id}" type="button">${ic}<span><b>${t}</b><small>${s}</small></span></button>`;
saveMenu=function(){
  gid++;const nt=ntfSi();
  showModal(`<h2>Impostazioni</h2><div class="ims">
  ${casa?'':imR('oIns',SCA,'Scarica Spells','Mette l\'icona di Spells sul tuo telefono.')}
  ${nt?imR('imNo',IMI.cam,'Notifiche attive','Ti avvisiamo quando qualcuno ti sfida.'):APUB&&N.me&&APG?imR('oNtf',IMI.cam,'Attiva le notifiche','Ti avvisiamo quando qualcuno ti sfida.'):''}
  ${LS.getItem('spells_reg')?imR('imCod',IMI.chi,'Il mio codice','Serve per ritrovare il tuo giocatore su un altro telefono.'):''}
  ${MS?`<button class="imr" id="oScrivi" type="button">${IC('chat')}<span><b id="oScrT">Scrivi allo staff</b><small>Hai un problema o una domanda? Scrivici.</small></span><i class="nbad" hidden></i></button>`:''}
  ${imR('svCalmo2',IC('bolt'),'Animazioni: '+(REDUCED?'ridotte':'complete'),REDUCED?'Tocca per rimetterle tutte.':'Tocca se il gioco va lento.')}
  ${imR('imPri',IMI.scu,'Privacy','Quali dati usa Spells.')}
  ${LS.getItem('spells_reg')?imR('imEl',IMI.ces,'Elimina il mio account','Cancella per sempre il tuo giocatore.',' imx'):''}
  </div><button class="big" id="tBack" type="button" style="margin-top:12px">Torna al menu</button>`);msgPaint();
};
function imCodice(){
  showModal(`<h2>Il mio codice</h2><p>Con questo codice ritrovi il tuo giocatore se cambi telefono. <b>Non darlo a nessuno.</b></p><div class="pbox"><b class="ncode corto">${recShow(recCode())}</b><button id="rcCopy" type="button" class="cdb">Copia</button></div>
  <div class="gibox" style="margin-top:18px"><b>Hai già un altro giocatore?</b><span>Scrivi qui il suo codice. Prende il posto di quello che stai usando.</span><div class="pbox"><input id="rcIn" type="text" maxlength="16" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Codice dell'altro giocatore" placeholder="ABCD-EFGH-JKLM"><button id="rcGo" type="button" class="cdb">Recupera</button></div><p class="hint" id="rcMsg" role="status"></p></div>
  <button class="big" id="imI" type="button" style="margin-top:14px">Indietro</button><button id="tBack" type="button" hidden>Torna al menu</button>`);
}
/* ingranaggio in alto, accanto alla foto: si vede solo nel menu */
{const m=$('#bMe');if(m)m.insertAdjacentHTML('beforebegin',`<button id="bImp" class="ghost ic" type="button" title="Impostazioni" aria-label="Impostazioni">${IMI.ing}</button>`);}
/* eliminare l'account: due conferme, poi via giocatore, codice, elenco e avvisi */
function elChiedi(n){
  document.querySelectorAll('#oel').forEach(e=>e.remove());SFX.back();
  if(CR[N.uid])return sheet('oel',`<h2>Sei un creatore</h2><p>Il giocatore di un creatore lo può eliminare solo chi gestisce Spells.</p><button class="big" data-ox="1" type="button">Ho capito</button>`);
  sheet('oel',n===1?`<h2>Vuoi eliminare il tuo account?</h2><div class="mecard">${meAvHTML()}<b>${myName()}</b></div><p>Perdi tutto:</p><ul class="ell"><li>il tuo giocatore e la sua foto</li><li>i tuoi punti in classifica</li><li>le carte che hai sbloccato</li></ul><button class="big" data-ox="1" type="button">No, lo tengo</button><button class="big elx" id="elA" type="button">Voglio eliminarlo</button>`
   :`<h2>Sei proprio sicuro?</h2><p><b>Non si può tornare indietro.</b> Nemmeno con il tuo codice.</p><button class="big" data-ox="1" type="button">No, lo tengo</button><button class="big elx" id="elB" type="button">Sì, elimina per sempre</button><p class="hint" id="elM" role="status"></p>`);
}
async function elFai(b){
  const say3=t=>{const m=$('#elM');if(m)m.textContent=t;};if(!conn)return say3('Serve la linea per eliminare l\'account. Riprova quando sei collegato.');
  b.disabled=true;say3('Elimino…');N.elim=1;const u=N.uid,m={};['players/','elenco/','online/','avvisi/pg/'].forEach(p=>m[p+u]=null);const rc=LS.getItem('spells_rec');if(rc)m['rec/'+rc]=null;
  let ok=await tenta(presto(db.ref().update(m),9000));if(!ok){N.elim=0;b.disabled=false;return say3('Non ci sono riuscito, non ho cancellato niente. Riprova tra poco.');}
  try{Object.keys(localStorage).filter(k=>k.startsWith('spells')).forEach(k=>localStorage.removeItem(k));}catch(_){}
  G=null;ui.tour=null;try{await presto(firebase.auth().signOut(),4000);}catch(_){}
  document.querySelectorAll('.osheet').forEach(e=>e.remove());sheet('oelf',`<h2>Account eliminato</h2><p>Il tuo giocatore non c'è più. Se vuoi tornare a giocare, ne crei uno nuovo.</p><button class="big" id="elF" type="button">Va bene</button>`);
}
/* avatar in alto a destra: numerino rosso e risposta a un tocco */
const _me=meMenu;
meMenu=function(){
  if(R0||KN)return toast('Prima chiudi la stanza con la X.');
  if(msNew())return msgScreen();
  _me();const b=$('#modal #svOpen');if(b)b.remove();
};
/* appena si apre il gioco: guarda che il team ti ha risposto */
function msgPop(){
  if(!msNew()||R0||KN||!$('#mAnch')||$('#modal').hidden||$('#splash')||$('#omsg')||document.querySelector('.osheet,#osfida,#nblock,#insb,#insg'))return;
  const L=msL().filter(m=>m.da==='t'&&m.t>(MI.lp||0)),u=L[L.length-1];if(u.t===msgPop.t)return;msgPop.t=u.t;
  sheet('omsg',`<h2>Lo staff di Spells ti ha risposto!</h2><div class="ms mt">${L.map(m=>txt(m.x)).join('<br><br>')}</div><button class="big" data-omr="1" type="button">Rispondi</button><button class="big" data-ox="1" data-oml="1" type="button" style="margin-top:8px;opacity:.85">Ho letto</button>`);SFX.turn();
}
setInterval(msgPop,900);
/* ----- notifiche sul telefono del giocatore ----- */
const iOS=/iPhone|iPad/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1),casa=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const ntfOk='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window,b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),un64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let APUB=null,APG=null,ntfOff=null;
function ntfOn(){if(ntfOff)ntfOff();const a=ref('avvisi/pub'),h=a.on('value',s=>{APUB=s.val();ntfRinnova();},()=>{}),b=ref('avvisi/pg/'+N.uid),h2=b.on('value',s=>{APG=s.val()||{};ntfRinnova();if(N.uid&&can())iscrivi();},()=>{});ntfOff=()=>{a.off('value',h);b.off('value',h2);};}
const ntfSi=()=>ntfOk&&Notification.permission==='granted'&&!!(APG&&APG.s)&&LS.getItem('spells_ntf_pub')===APUB;
async function chiudi(pub,o){const EC={name:'ECDH',namedCurve:'P-256'},k=await crypto.subtle.importKey('raw',un64(pub),EC,false,[]),e=await crypto.subtle.generateKey(EC,true,['deriveBits']),d=await crypto.subtle.deriveBits({name:'ECDH',public:k},e.privateKey,256),a=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',d),'AES-GCM',false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12));
  return [b64(await crypto.subtle.exportKey('raw',e.publicKey)),b64(iv),b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},a,new TextEncoder().encode(JSON.stringify(o))))].join('.');}
async function ntfIscrivi(){
  const reg=await navigator.serviceWorker.register('gestione-sw.js');await navigator.serviceWorker.ready;
  const o=await reg.pushManager.getSubscription();if(o)await o.unsubscribe();
  const s=(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:un64(APUB)})).toJSON();
  LS.setItem('spells_ntf_pub',APUB);elK='';await ref('avvisi/pg/'+N.uid+'/s').set(await chiudi(APUB,{endpoint:s.endpoint,keys:s.keys}));
}
function ntfRinnova(){ // il team ha rifatto la chiave: mi riscrivo da solo
  if(ntfRinnova.b||!ntfOk||!APUB||!APG||!N.me||Notification.permission!=='granted'||!LS.getItem('spells_ntf_pub')||ntfSi())return;ntfRinnova.b=1;ntfIscrivi().catch(()=>{});}
async function ntfAttiva(b){
  const e=$('#nfE');b.disabled=true;
  try{const p=await Notification.requestPermission();if(p!=='granted'){e.textContent='Le notifiche sono bloccate per Spells: puoi accenderle dalle impostazioni del telefono.';b.disabled=false;return;}
    b.textContent='Attivo…';await ntfIscrivi();document.querySelectorAll('#ontf').forEach(x=>x.remove());toast('Notifiche attive: ti avvisiamo per le sfide e le risposte del team.');if($('#oNtf'))$('#oNtf').remove();
  }catch(_){e.textContent='Non riesco ad attivarle adesso. Riprova tra poco.';b.disabled=false;b.textContent='Attiva le notifiche';}
}
const ntfPuo=()=>!!APUB&&!!N.me&&!!APG&&!ntfSi()&&(ntfOk?Notification.permission!=='denied':iOS&&!casa);
function ntfChiedi(){
  LS.setItem('spells_ntf',String(Date.now()));const no='<button class="big" data-ox="1" type="button" style="margin-top:8px;opacity:.85">Non ora</button>';
  if(ntfOk)return sheet('ontf',`<h2>Vuoi le notifiche?</h2><p>Ti arriva un avviso quando un giocatore ti sfida o quando il team ti risponde, anche a gioco chiuso.</p><p id="nfE" role="alert" style="color:#ffb3a8"></p><button class="big" id="nfGo" type="button">Attiva le notifiche</button>${no}`);
  sheet('ontf',`<h2>Vuoi le notifiche?</h2><p>Ti arriva un avviso quando un giocatore ti sfida o quando il team ti risponde. Sull'iPhone serve prima l'icona di Spells sulla schermata Home:</p><ol><li>Premi il tasto <b>Condividi</b> di Safari.</li><li>Scegli <b>Aggiungi alla schermata Home</b>.</li><li>Apri Spells dalla nuova icona: ritrovi il tuo giocatore e attivi le notifiche.</li></ol><p style="font-size:13px;color:#d8ccaa">Se non lo ritrovi, usa il codice di recupero: <b style="color:#ffe08a;white-space:nowrap">${recShow(recCode())}</b></p><p id="nfE" role="alert" style="color:#ffb3a8"></p><button class="big" data-ox="1" type="button">Ho capito</button>`);
  ponte();
}
async function ponte(){ // preparo il passaggio del giocatore verso l'icona: vale un'ora, una volta sola
  if(ponte.t&&Date.now()-ponte.t<3000000)return;ponte.t=Date.now();
  try{const k=Array.from({length:24},()=>AB[rnd(32)]).join('');await ref('ponte/'+k).set({a:JSON.stringify(au.currentUser.toJSON()),d:svExport(),r:recCode(),t:TS});history.replaceState(null,'',location.pathname+'?k='+k);}
  catch(_){ponte.t=0;const e=$('#nfE');if(e)e.textContent='Prima di farlo copia il codice di recupero dalle Impostazioni: ti servirà per ritrovare il giocatore.';}
}
function ntfPop(){ // all'apertura, al massimo una volta ogni 3 giorni
  if(!ntfPuo()||Date.now()-(+LS.getItem('spells_ntf')||0)<259200000||msNew()||R0||KN||!$('#mAnch')||$('#modal').hidden||$('#splash')||document.querySelector('.osheet,#osfida,#nblock,#insb,#insg'))return;ntfChiedi();
}
setInterval(ntfPop,1500);
function msgScreen(k){
  const ch=[['mazzo','Vorrei il mazzo'],['altro','Informazioni'],['problema','Un problema']];msgScreen.k=k||'altro';
  showModal(`<h2>Scrivi allo staff</h2><div id="msL"></div><p class="mwait" id="msW" hidden><b>Abbiamo mandato il tuo messaggio allo staff.</b> Attendi la loro risposta: quando arriva te lo diciamo appena apri il gioco, e vedi un numerino rosso sul tuo avatar in alto a destra.</p>
  <p id="msN">Il tuo messaggio</p><div class="seg" id="msK">${ch.map(([c,t])=>`<button type="button" data-msk="${c}" class="${msgScreen.k===c?'on':''}">${t}</button>`).join('')}</div>
  <textarea id="msX" maxlength="600" rows="4" aria-label="Il tuo messaggio" placeholder="${msgScreen.k==='problema'?'Che cosa succede? Scrivi anche in che schermata eri.':'Scrivi qui'}">${msgScreen.k==='mazzo'&&!msL().some(m=>m.k==='mazzo')?MSK.mazzo:''}</textarea>
  <p class="hint">Lo legge solo chi gestisce Spells. Non scrivere password o codici. Se hai meno di 14 anni, per il mazzo chiedi prima a un genitore.</p><p class="hint" id="msE" role="alert" style="color:#ffb3a8;min-height:0"></p>
  <button class="big" id="msGo" type="button">Invia</button><button class="big" id="oMenu" style="margin-top:8px;opacity:.85">Torna al menu</button>`);msgPaint();
}
async function msgSend(){
  const b=$('#msGo'),e=$('#msE');let x=$('#msX').value.trim().slice(0,600);e.textContent='';
  if(!x)return e.textContent=$('#giNome')?'Scrivi due parole per farci capire che sei tu.':'Scrivi prima il messaggio.';if(!conn)return e.textContent='Sei senza linea: riprova tra poco.';
  if(!hasProfile()&&!(Date.now()-(msgSend.t||0)<16000)){const g=await giaIscrivi();if(g===null)return;x=g+x;}
  if(!N.me)return e.textContent='Sto ancora registrando il tuo giocatore: riprova tra qualche secondo.';
  if(Date.now()-(msgSend.t||0)<16000)return e.textContent='Aspetta qualche secondo prima di mandarne un altro.';
  b.disabled=true;b.textContent='Invio…';const id=ref('msg/'+N.uid).push().key,u={};
  u['msg/'+N.uid+'/'+id]={da:'g',k:msgScreen.k,x,t:TS};u['msgi/'+N.uid+'/g']=TS;u['avvisi/tot']=firebase.database.ServerValue.increment(1);u['avvisi/t']=TS;
  let ok=0;for(let i=0;i<3&&!ok;i++){try{await db.ref().update(u);ok=1;}catch(_){await new Promise(r=>setTimeout(r,500+500*i));}} // se due scrivono nello stesso istante, riprovo
  if($('#msGo')){$('#msGo').disabled=false;$('#msGo').textContent='Invia';}
  if(ok&&$('#giNome')){chiama('msg',{k:msgScreen.k});msgSend.t=Date.now();giaPosta();toast('Messaggio mandato allo staff!');return;}
  if(ok){chiama('msg',{k:msgScreen.k});msgSend.t=Date.now();if($('#msX'))$('#msX').value='';toast('Messaggio mandato al team!');const w=$('#msW');if(w)w.scrollIntoView({block:'center',behavior:'smooth'});}else if($('#msE'))$('#msE').textContent='Non sono riuscito a mandarlo. Riprova tra poco.';
}

/* ----- stanza ----- */
const mine=()=>{const o={name:clean(myName())},a=myAv();if(okAv(a))o.av=a;return o;};
function presence(){if(!R0)return;const p=ref('rooms/'+R0.c+'/pres/'+N.uid);p.onDisconnect().set(false);p.set(true).catch(()=>{});}
function stopRoom(){
  if(!R0)return;const r=R0;R0=null;N.room=null;r.off.forEach(f=>f());
  if(r.open){const l=ref('lobby/'+r.c);l.onDisconnect().cancel();l.remove().catch(()=>{});}
  const p=ref('rooms/'+r.c+'/pres/'+N.uid);p.onDisconnect().cancel();if(!r.left)p.set(false).catch(()=>{});
  const b=$('#netbar');if(b)b.remove();meOnline();setTimeout(chSee,300);
}
function showLobby(r){const l=ref('lobby/'+r.c);l.onDisconnect().remove();l.set({host:N.uid,...mine(),priv:!!r.priv,...(r.am?{am:true}:{}),t:TS}).catch(()=>toast('Non riesco a mostrare la stanza agli altri.'));}
async function leaveRoom(){if(garaLeggi()&&G&&G.net&&!G.over)await Promise.race([garaPersa(),new Promise(f=>setTimeout(f,2500))]);if(R0){const r=R0;r.left=true;ref('rooms/'+r.c+'/pres/'+N.uid).set('via').catch(()=>{});if(r.host&&!r.guest)ref('rooms/'+r.c).remove().catch(()=>{});}LS.removeItem('spells_room');startMenu();}
function on(r,p,ev,f){const q=ref('rooms/'+r.c+'/'+p);const h=q.on(ev,f,()=>{});r.off.push(()=>q.off(ev,h));}
function findRooms(){const e=$('#oRooms'),b=$('#oFind');if(!e||hallPaint.busy)return;hallPaint.busy=true;b.disabled=true;b.textContent='Cerco…';e.innerHTML='<p class="hint ovuoto nwait">Cerco le stanze libere…</p>';setTimeout(()=>{hallPaint.busy=false;const x=$('#oFind');if(x){x.disabled=false;x.textContent='Cerca stanze';}hallPaint();},1100);}
async function createRoom(w,am){
  await Promise.race([Promise.resolve(garaPersa()),new Promise(f=>setTimeout(f,2500))]);
  const old=LS.getItem('spells_room');if(old)ref('rooms/'+old).remove().catch(()=>{});
  for(let k=0;k<6;k++){
    const c=(w||W[rnd(W.length)])+'-'+(100+rnd(900));
    try{await ref('rooms/'+c).set({host:N.uid,t:TS,priv:!!w,...(am?{am:true}:{}),info:{[N.uid]:mine()},pres:{[N.uid]:true}});}catch(_){continue;}
    LS.setItem('spells_room',c);LS.setItem('spells_open',c);return openRoom(c);
  }
  onlineMenu('Non riesco a creare la partita. Riprova.');
}
async function joinRoom(c){
  c=String(c||'').toUpperCase().replace(/\s+/g,'').replace(/^([A-Z]+)-?(\d{3})$/,'$1-$2');
  if(!/^[A-Z]{3,10}-\d{3}$/.test(c))return onlineMenu('Stanza non valida.');
  try{
    const h=(await ref('rooms/'+c+'/host').get()).val();if(!h)return onlineMenu('Questa stanza non c\'è più.');
    if(h!==N.uid){
      const g=(await ref('rooms/'+c+'/guest').get()).val();
      if(g&&g!==N.uid)return onlineMenu('In questa stanza ci sono già due giocatori.');
      if(!g){
        const o=hall.lobby[c],who=o?clean(o.name):'';
        if((await ref('rooms/'+c+'/priv').get()).val()===true&&(await ref('rooms/'+c+'/ans/'+N.uid).get()).val()!=='si')return knock(c,who);
        await ref('rooms/'+c+'/guest').set(N.uid);
      }
      await ref('rooms/'+c+'/info/'+N.uid).set(mine());
    }
    LS.setItem('spells_room',c);await openRoom(c);
  }catch(e){onlineMenu('Non riesco a entrare. Riprova.');}
}
async function openRoom(c){
  knockStop();stopRoom();gid++;const my=gid;joinLink=null;try{if(location.search)history.replaceState(null,'',location.pathname);}catch(_){}
  const host=(await ref('rooms/'+c+'/host').get()).val();if(my!==gid)return;
  if(!host){LS.removeItem('spells_room');return onlineMenu('La partita non esiste più.');}
  const r=R0={c,host:host===N.uid,off:[],evs:{},pv:{},wake:[],opp:null,oppUid:null,L:0,info:null};N.room=c;presence();r.am=(await ref('rooms/'+c+'/am').get().catch(()=>({val:()=>null}))).val()===true;if(my!==gid||R0!==r)return;
  const kick=()=>{const w=r.wake;r.wake=[];w.forEach(f=>f());};r.kick=kick;
  r.open=r.host&&LS.getItem('spells_open')===c;r.priv=r.host&&(await ref('rooms/'+c+'/priv').get()).val()===true;if(my!==gid||R0!==r)return;
  if(r.host){r.ch=CHR.test(c)?chGet():null;if(r.ch)chWait(r);else waitScreen(r);on(r,'knock','value',s=>{if(r.ch){const K=s.val()||{};if(r.guest)return;Object.keys(K).forEach(u=>{if(u!==r.ch.u)return answer(u,false);const n=K[u].name;if(n[0]==='#')chEnd(r,r.ch.name+(n==='#occupato'?' è già impegnato in un\'altra partita.':n==='#attesa'?' sta aspettando la risposta a un\'altra sfida.':' non può giocare adesso.'));else answer(u,true);});return;}const o=r.knock||{};r.knock=s.val()||{};const nw=Object.keys(r.knock).filter(u=>!o[u]);if(nw.length&&!r.guest){nw.forEach(u=>{if(r.ansd)delete r.ansd[u];});if(r.priv){SFX.turn();toast(clean(r.knock[nw[0]].name)+' vuole entrare nella tua stanza');try{navigator.vibrate&&navigator.vibrate(200);}catch(_){}}else nw.forEach(u=>answer(u,true));}waitPaint(r);});}else showModal('<h2>Ci siamo quasi…</h2><p>Mi collego alla partita.</p><button class="big" id="oLeave" style="opacity:.85">Annulla</button>');
  meOnline();on(r,'guest','value',s=>{const g=s.val();r.guest=g;if(g)unsheet();meOnline();chSee();if(r.open){const l=ref('lobby/'+c);if(g){LS.setItem('spells_open','');r.open=false;l.onDisconnect().cancel();l.remove().catch(()=>{});SFX.win&&SFX.turn();}else showLobby(r);}r.oppUid=r.host?g:host;if(g&&r.host)startServer(r);kick();});
  on(r,'info','value',s=>{r.info=s.val()||{};const o=r.info[r.oppUid];if(o&&G&&G.net&&okAv(o.av)&&clean(o.name)===G.players[1].name&&ui_botAv[G.players[1].name]!==o.av){ui_botAv[G.players[1].name]=o.av;render();}kick();});
  if(!r.host)ref('rooms/'+c+'/in/'+N.uid+'/0').set({k:'sk',v:mySk().join(' ')}).catch(()=>{});
  ref('rooms/'+c+'/info/'+N.uid).set(mine()).catch(()=>{}); // rientrando aggiorno nome e foto
  on(r,'pres','value',s=>{const v=s.val()||{};r.opp=r.oppUid?v[r.oppUid]:null;if(r.oppUid==null&&s.val()){r.presAll=v;}r.presAll=v;bar();kick();});
  on(r,'ev','child_added',s=>{r.evs[+s.key]=s.val();kick();});
  on(r,'pv/'+N.uid,'child_added',s=>{r.pv[+s.key]=s.val();kick();});
  r.seen=+(LS.getItem('spells_seen_'+c)||0);
  pump(r,my);
}
const until=(r,f)=>new Promise(res=>{const t=()=>{if(R0!==r)return res(false);if(f())return res(true);r.wake.push(t);};t();});
function bar(){
  let b=$('#netbar');const r=R0;let t='';
  if(r&&G&&G.net){const v=(r.presAll||{})[r.oppUid];
    if(!conn)t='Sei senza linea: provo a ricollegarmi…';else if(v==='via')t='';else if(v===false)t=offT?`${G.players[1].name} è offline: se non rientra vinci tu tra ${(q=>Math.floor(q/60)+':'+String(q%60).padStart(2,'0'))(Math.max(0,Math.ceil((OFF-(Date.now()-offT))/1000)))}`:`${G.players[1].name} si è scollegato: aspetto che rientri…`;
    if(v==='via'&&!r.gone&&!G.over){if(!r.am&&G.turns>=((garaIo()||{}).x?1:3))assegnata(r,true);else{r.gone=1;gid++;closePick();showModal(`<h2>Partita interrotta</h2><p>${G.players[1].name} ha abbandonato la partita.</p><button class="big" id="oLeave">Torna al menu</button>`);}}
    if(v==='via'&&G.over&&$('#oRe')){$('#oRe').disabled=true;$('#oReT').textContent=G.players[1].name+' è uscito.';}}
  if(!t){if(b)b.remove();return;}if(!b){b=document.createElement('div');b.id='netbar';document.body.appendChild(b);}b.textContent=t;
}

/* ----- arbitro: gira solo sul telefono di chi crea la partita ----- */
async function startServer(r){
  if(r.srv)return;r.srv=1;
  let S=null;try{const h=(await ref('rooms/'+r.c+'/hs').get()).val();S=h?JSON.parse(h):null;}catch(_){r.srv=0;return;}
  if(R0!==r)return;if(!S)S={ph:'S',n:0,g:null};
  const uids=[N.uid,r.guest];let inp={},busy=false;
  const emit=(ev,priv)=>{S.n++;const z=inp[r.guest];ev.sk={h:mySk().join(' '),g:String(z&&z[0]&&z[0].v||'').slice(0,20)}; // carte limitate in uso, per farle vedere all'altro
    const u={};u['ev/'+S.n]=ev;if(priv)Object.keys(priv).forEach(p=>{u['pv/'+uids[p]+'/'+S.n]=priv[p];});u.hs=JSON.stringify(S);return ref('rooms/'+r.c).update(u);};
  const get=p=>{const a=inp[uids[p]];return a?a[S.n]:null;};
  async function run(){
    if(busy)return;busy=true;
    try{for(;;){
      if(R0!==r)break;const g=S.g;
      if(S.ph==='S'){
        S.g=newGame(2,['0','1']);const rolls=[];for(;;){const a=rollD6(),b=rollD6();rolls.push([a,b]);if(a!==b){S.g.turn=a>b?0:1;break;}}
        S.ph='T';await emit({k:'start',rolls,first:S.g.turn},{0:S.g.players[0].hand.slice(),1:S.g.players[1].hand.slice()});
      }else if(S.ph==='T'){
        const p=g.turn;g.reshuffled=false;const c=drawCard(g);if(c)g.players[p].hand.push(c);g.turns++;
        const ev={k:'draw',p,no:!c,sh:!!g.reshuffled};
        if(!g.players[p].hand.length){ev.skip=true;g.turn=1-p;}else S.ph='D';
        await emit(ev,c?{[p]:c}:null);
      }else if(S.ph==='D'){
        const p=g.turn,i=get(p);if(!i||i.k!=='play'||!g.players[p].hand.includes(i.c))break;
        const c=i.c;placeCard(g,p,c);S.col=c;
        if(g.over)S.ph='O';else{const inf=legalTargets(g,p,c);S.ph=inf.type!=='none'&&inf.list.length?'P':'E';}
        await emit({k:'play',p,c,win:g.over?g.winKind:null});
      }else if(S.ph==='P'||S.ph==='E'){
        const p=g.turn,c=S.col;let t=null;
        if(S.ph==='P'){const i=get(p);if(!i||i.k!=='t')break;t=legalTargets(g,p,c).list.find(x=>typeof x==='number'?x===i.t:(i.t&&x.p===i.t.p&&x.c===i.t.c));if(t==null)break;}
        g.reshuffled=false;applyEffect(g,p,c,t);const fx=g.fx&&g.fx.card;
        const ev={k:'eff',p,c,sh:!!g.reshuffled};if(t!=null)ev.t=t;let pr=null;
        if(c==='bianco'){if(fx)pr={[p]:fx};else ev.no=true;}else if(fx)ev.card=fx;
        g.turn=1-p;S.ph='T';await emit(ev,pr);
      }else if(S.ph==='O'){
        const a=get(0),b=get(1);if(!a||!b||a.k!=='re'||b.k!=='re')break;S.ph='S';
      }else break;
    }}catch(e){r.srvErr=String(e&&e.message||e);setTimeout(()=>{if(R0===r)resync();},1500);}
    busy=false;
  }
  async function resync(){try{const h=(await ref('rooms/'+r.c+'/hs').get()).val();S=h?JSON.parse(h):{ph:'S',n:0,g:null};run();}catch(_){setTimeout(()=>{if(R0===r)resync();},3000);}}
  on(r,'in','value',s=>{inp=s.val()||{};run();});run();
}

/* ----- giocatore: identico sui due telefoni, segue gli eventi ----- */
Object.defineProperty(LEVEL_INFO,'online',{value:{label:'Online',desc:''},enumerable:false});
async function pump(r,my){
  while(R0===r&&my===gid){
    const n=r.L+1;
    if(!await until(r,()=>r.evs[n]&&r.info&&r.oppUid&&r.info[r.oppUid]&&r.info[N.uid]))return;
    const e=r.evs[n],seat=r.host?0:1,s=e.p===seat?0:1;
    const priv=e.k==='start'||(s===0&&!e.no&&(e.k==='draw'||(e.k==='eff'&&e.c==='bianco')));
    if(priv&&!await until(r,()=>r.pv[n]!==undefined))return;
    if(my!==gid||R0!==r)return;
    const quiet=n<=r.seen&&(r.evs[n+1]||n<=r.seen);
    if(e.k==='start'){r.gn=n;r.gm=mese(r.evs[n].t||Date.now());r.gone=0;garaSegui(r);}
    await step(r,my,e,s,r.pv[n],quiet);
    if(my!==gid||R0!==r)return;
    r.L=n;LS.setItem('spells_seen_'+r.c,String(n));
    if(!r.evs[n+1])await decide(r,my,e,s,n,quiet);
  }
}
const send=(r,n,o)=>ref('rooms/'+r.c+'/in/'+N.uid+'/'+n).set(o).catch(()=>toast('Mossa non inviata: controlla la linea.'));
const draw1=(sh)=>{if(sh||!G.deck.length){G.deck=Array(G.discard.length).fill('x');G.discard=[];}G.deck.pop();};
function loc(r,t){const seat=r.host?0:1,f=p=>p===seat?0:1;return t==null?null:typeof t==='number'?f(t):{p:f(t.p),c:t.c};}
const okSk=(r,e)=>{const v=String(e.sk&&e.sk[r.host?'g':'h']||'').split(' ');return LC.filter(c=>v.includes(c));};
async function step(r,my,e,s,pv,q){
  if(e.k!=='start'&&G&&G.net&&e.sk)G.sk=okSk(r,e);
  if(e.k==='start'){
    const o=r.info[r.oppUid],on=clean(o.name,'Avversario');
    G={players:[{name:clean(myName(),'Tu'),hand:Object.values(pv),field:emptyField()},{name:on,hand:['x','x','x'],field:emptyField()}],deck:Array(44).fill('x'),discard:[],turn:loc(r,e.first),over:false,winner:null,winKind:null,log:[],turns:0,fx:null,reshuffled:false,level:'online',teams:null,net:true};
    G.sk=okSk(r,e);if(isCr(r.oppUid)){G.crea='Creatore';G.creaC=CR[r.oppUid];}
    if(okAv(o.av))ui_botAv[on]=o.av;else delete ui_botAv[on];
    ui.last=null;ui.sel=null;ui.mode='idle';ui.logOpen=false;ui.hide=null;ui.hideStack=null;ui.thinking=null;ui.dealHide=!q;ui.dealt=null;hideModal();syncHeader();bar();meOnline();
    if(q){render();return;}
    setStatus('Si tira il dado per decidere chi inizia…');render();
    await dice(my,e.rolls,r);if(my!==gid)return;
    setStatus('Si distribuiscono le carte…');render();await sleep(400);if(my!==gid)return;
    await dealAnim(my);if(my!==gid)return;setStatus(G.turn===0?'Inizi tu!':'Inizia '+on);render();await sleep(400);return;
  }
  const P=G.players[s];
  if(e.k==='draw'){
    G.turn=s;G.turns++;ui.sel=null;garaVia();
    if(!q){await turnAnnounce(s);if(my!==gid)return;}
    if(!e.no){draw1(e.sh);P.hand.push(s===0?pv:'x');}
    if(q)return render();
    if(e.sh){G.reshuffled=true;checkShuffle();}
    if(s===0){
      ui.hide=e.no?null:new Set([P.hand.length-1]);
      if(!e.no){
        setStatus('Tocca il mazzo per pescare');ui.mode='drawwait';document.body.classList.add('drawwait');render();
        const hd=$('#hand');if(hd)hd.scrollLeft=hd.scrollWidth;
        await pescaTocco();document.body.classList.remove('drawwait');ui.mode='idle';if(my!==gid)return;
        setStatus(`Hai pescato il Mago ${INFO[pv].name}.`);await fxDraw(0,pv);if(my!==gid)return;ui.hide=null;
      }
      render();
    }else{setStatus(`Turno di ${P.name}…`);render();if(!e.no)await fxDraw(1,'x');if(my!==gid)return;ui.thinking=1;render();}
    if(e.skip)say(P.name+' non ha carte da giocare.');
    return;
  }
  if(e.k==='play'){
    ui.thinking=null;if(s===1)P.hand[0]=e.c;
    let from=null;if(!q){render();from=s===1?spot(1):(r.from||spot(0,0));}r.from=null;
    placeCard(G,s,e.c);ui.last={pi:s,color:e.c};
    if(!q){
      ui.hideStack=P.field[e.c]===1?{p:s,c:e.c}:null;setStatus(`${P.name} gioca il Mago ${INFO[e.c].name}`);render();
      await castPlay(s,e.c,from);if(my!==gid)return;ui.hideStack=null;render();pop(elStack(s,e.c));await sleep(150);if(my!==gid)return;
      if(!G.over){await castAbility(s,e.c);if(my!==gid)return;}
    }
    if(G.over){render();say(`${P.name} ▸ Mago ${INFO[e.c].name} — completa la combinazione!`);netFinish(r);}
    else if(s===1){setStatus(`${P.name} sta scegliendo…`);render();}
    return;
  }
  if(e.k==='eff'){
    const t=loc(r,e.t),c=e.c,nm=i=>G.players[i].name;let txt='nessun bersaglio';G.fx=null;
    const out=(i,card)=>{const h=G.players[i].hand;if(i===0){const k=h.indexOf(card);if(k>=0)h.splice(k,1);}else h.pop();};
    if(c==='rosso'&&t){G.players[t.p].field[t.c]--;G.discard.push(t.c);txt=`distrugge un Mago ${INFO[t.c].name} (campo: ${nm(t.p)})`;}
    else if(c==='blu'&&t){G.players[t.p].field[t.c]--;G.players[t.p].hand.push(t.p===0?t.c:'x');txt=`riporta in mano un Mago ${INFO[t.c].name} (di ${nm(t.p)})`;}
    else if(c==='bianco'){if(e.no)txt='il mazzo è finito';else{draw1(e.sh);P.hand.push(s===0?pv:'x');G.fx={card:s===0?pv:null};txt='pesca dal mazzo'+(s===0?` (Mago ${INFO[pv].name})`:'');}}
    else if(c==='nero'&&t!=null){out(t,e.card);G.discard.push(e.card);G.fx={card:e.card};txt=`fa scartare a caso dalla mano di ${nm(t)}: Mago ${INFO[e.card].name}`;}
    else if(c==='verde'&&t!=null){out(t,e.card);P.hand.push(s===0?e.card:'x');G.fx={card:e.card};txt=`pesca a caso dalla mano di ${nm(t)} (Mago ${INFO[e.card].name})`;}
    say(`${P.name} ▸ Mago ${INFO[c].name} — ${txt}`);
    if(q)return render();
    if(e.sh){G.reshuffled=true;checkShuffle();}
    setStatus(`${P.name}: ${txt}`);await fxEffect(s,c,t);if(my!==gid)return;render();await sleep(550);
  }
}
async function decide(r,my,e,s,n,q){
  if(q)setStatus('Partita ripresa.'),render();
  if(e.k==='start'||e.skip||(e.k==='eff')||s!==0){if(q&&s===1&&e.k!=='eff'){ui.thinking=e.k==='draw'?1:null;setStatus(`Turno di ${G.players[1].name}…`);render();}if(q&&G.over)netFinish(r);return;}
  if(e.k==='draw'){
    ui.mode='play';setStatus('Tocca a te!');render();SFX.turn();
    const i=await new Promise(x=>{ui.playResolve=x;});if(my!==gid)return;
    const c=G.players[0].hand[i],el=$(`#hand .card[data-i="${i}"]`);r.from=el?R(el):null;ui.mode='idle';setStatus('Invio la mossa…');render();await send(r,n,{k:'play',c});
  }else if(e.k==='play'){
    if(G.over){if(q)netFinish(r);return;}
    const inf=legalTargets(G,0,e.c);if(inf.type==='none'||!inf.list.length)return;
    let t;if(inf.type==='field'){t=await chooseFieldTarget(e.c);closePick();ui.mode='idle';render();}else{t=await chooseHandTarget(e.c,inf.list);}
    if(my!==gid)return;await send(r,n,{k:'t',t:loc(r,t)});
  }
}
function dice(my,rolls,r){return (async()=>{
  showModal(`<h2>Chi inizia?</h2><p id="dmsg"></p><div class="dgrid">${G.players.map((p,i)=>`<div class="dp ${i===0?'me':''}" data-d="${i}">${dieHTML()}<b>${p.name}</b><span class="dv">–</span></div>`).join('')}</div><div id="dact"></div>`);
  const el=i=>$(`.dp[data-d="${i}"]`),msg=t=>{const e=$('#dmsg');if(e)e.textContent=t;};
  const seat=r.host?0:1;
  for(let k=0;k<rolls.length;k++){
    const v=[rolls[k][seat],rolls[k][1-seat]];[0,1].forEach(i=>{setDie(el(i),1);el(i).querySelector('.dv').textContent='–';});
    msg(k?'Pareggio! Tirate di nuovo.':'Ogni giocatore tira un dado: inizia chi fa il numero più alto.');
    $('#dact').innerHTML='<button class="big" id="rollBtn">Lancia il dado</button>';await new Promise(x=>{ui.diceResolve=x;});if(my!==gid)return;$('#dact').innerHTML='';SFX.dice();
    await Promise.all([0,1].map(i=>rollDie(el(i),v[i],i*250).then(()=>{if(my===gid&&el(i))el(i).querySelector('.dv').textContent=v[i];})));if(my!==gid)return;await sleep(500);
    if(v[0]!==v[1]){const w=v[0]>v[1]?0:1;el(w).classList.add('win');msg(w===0?`Hai fatto ${v[0]}: inizi tu!`:`${G.players[1].name} fa ${v[1]} e inizia.`);SFX.turn();await sleep(1500);}else{msg('Pareggio!');await sleep(1000);}
    if(my!==gid)return;
  }
  hideModal();
})();}
function netFinish(r){
  meOnline();
  {const bx=$('#bExit');if(bx)bx.hidden=true;}
  const me=G.winner===0,w=G.players[G.winner],kind=G.winKind==='set'?'tutti e 5 i colori':`5 maghi ${INFO[G.winKind.split(':')[1]].name.toLowerCase()}`;
  const title=me?'Hai vinto!':w.name+' ha vinto';setStatus(title);render();if(me){SFX.win();confetti();}else SFX.lose();
  showModal(`<div class="win"><svg class="trophy" viewBox="0 0 100 100"><use href="#star"/></svg><h2>${title}</h2><p>${me?'Hai':w.name+' ha'} messo in campo ${kind}.</p><div class="wf">${COLORS.map(c=>miniHTML(G.winner,c)).join('')}</div>
  <button class="big" id="oRe">Rivincita</button><p class="hint" id="oReT"></p><button class="big" id="oLeave" style="opacity:.85">Torna al menu</button></div>`);gara2(me);bar();
}
/* ----- aggiornamenti ----- il gestore chiude il gioco mentre si lavora; quando riapre esce «Ci sono novità» una volta sola */
let manu=false,manuD=false,manuF=false,novT=0;
function manuCalc(){const era=manu;manu=manuD||manuF;if(era&&!manu&&$('#manut'))return location.reload();manuVedi();} // chiuso dal gestionale (manuD) oppure da chi carica gli aggiornamenti (manuF, file stato.json)
const inPartita=()=>!!(G&&!G.over&&!ui.menu&&!$('#mAnch'));
function manuVedi(){
  const e=$('#manut'),si=manu&&!isCr(N.uid)&&(!inPartita()||!!e);if(!si){if(e)e.remove();return;}if(e||$('#nblock'))return;
  knockStop();stopRoom();gid++;closePick();unsheet();chHide();const d=document.createElement('div');d.id='manut';d.setAttribute('role','alert');
  d.innerHTML='<div><img src="img/logo.png" alt="Spells"><h2>L\'applicazione è in aggiornamento</h2><p class="nwait">Torna tra poco: si riapre da sola.</p><p>Tranquillo, non perdi niente: giocatore, carte, tornei e punti restano salvati.</p></div>';document.body.appendChild(d);
}
const manuOn=()=>{ref('config/manut').on('value',s=>{manuD=s.val()===true;manuCalc();},()=>{});ref('config/nov').on('value',s=>{novT=Math.max(novT,+s.val()||0);},()=>{});};
setInterval(manuVedi,1500);
/*NATALE*/
/* ----- regalo di Natale: subito dopo il caricamento parte il film (img/natale.mp4, audio img/natale.m4a) ----- */
const fiocchi=n=>Array.from({length:n},()=>{const a=(x,y)=>x+Math.random()*(y-x),r=a(2,6).toFixed(1);return `<i style="left:${a(-4,102).toFixed(1)}%;width:${r}px;height:${r}px;opacity:${a(.35,.85).toFixed(2)};--w:${a(-60,60).toFixed(0)}px;animation-duration:${a(6,13).toFixed(1)}s;animation-delay:-${a(0,13).toFixed(1)}s"></i>`;}).join('');
let NF=null;function filmPrepara(){ // scarico film e musica mentre c'è la schermata di caricamento
  if(NF)return;const f=NF={ok:false,url:'',au:null};const a=fetch('img/natale.m4a').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(x=>{f.ab=x;}).catch(()=>{});
  fetch('img/natale.mp4').then(r=>r.ok?r.blob():Promise.reject()).then(x=>a.then(()=>{f.url=URL.createObjectURL(new Blob([x],{type:'video/mp4'}));f.ok=true;})).catch(()=>{setTimeout(()=>{if(NF===f)NF=null;},15000);});
}
function filmNatale(nome,fine){
  const old=$('#natale');if(old)old.remove();const d=document.createElement('div');d.id='natale';d.setAttribute('role','dialog');d.setAttribute('aria-label','Buon Natale! Ti regalo 15 punti in classifica');
  d.innerHTML=`<style>#natale{position:fixed;inset:0;z-index:9000;background:#0a0722;overflow:hidden;color:#fff;text-align:center}#natale i{position:absolute;top:-12px;border-radius:50%;background:#fff;pointer-events:none;animation:dNv linear infinite}@keyframes dNv{to{transform:translate(var(--w),calc(100vh + 30px))}}#natale .sf{position:absolute;inset:-40px;background:url(img/natale.jpg) center/cover;filter:blur(26px) brightness(.6)}#natale video,#natale .fo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 40%}#natale.st video,#natale.st .fo{object-fit:contain}#natale .fo{opacity:0;transition:opacity .5s}#natale.fermo .fo{opacity:1}#natale .ne{position:absolute;inset:0;opacity:0;transition:opacity 1.2s}#natale.pronto .ne{opacity:1}
#natale .bs{position:absolute;left:50%;bottom:calc(max(env(safe-area-inset-bottom),0px) + 10px);transform:translate(-50%,30px);width:min(94vw,400px);opacity:0;pointer-events:none;transition:opacity .6s,transform .6s cubic-bezier(.2,.9,.3,1.2)}#natale.pronto .bs{opacity:1;transform:translate(-50%,0);pointer-events:auto}#natale .di{display:inline-block;margin:0 auto 9px;padding:8px 14px;border-radius:18px;background:#fffaf0;color:#3a1420;font:600 clamp(13.5px,3.75vw,16px)/1.3 system-ui,sans-serif;box-shadow:0 5px 20px rgba(0,0,0,.45)}#natale .di b{color:#b3142a}#natale .di span{display:block;margin-top:5px;padding-top:6px;border-top:1px solid rgba(179,20,42,.25);font:700 clamp(15px,4.3vw,18px)/1.22 Cinzel,Georgia,serif;color:#7a1020}#natale .bo{display:flex;gap:8px}#natale .bo .big{flex:1;margin:0;padding-left:6px;padding-right:6px;font-size:15px}#natale .bo .ami{background:#2a1a55!important;color:#ffe9b0!important}
@media(max-height:480px){#natale .bs{left:auto;right:3vw;width:min(33vw,300px);bottom:16vh;transform:translate(0,30px)}#natale.pronto .bs{transform:none}#natale .bo{flex-direction:column}#natale .bo .big{flex:none}}#natale .sl{position:absolute;right:12px;top:calc(max(env(safe-area-inset-top),10px) + 2px);z-index:3;padding:9px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.5);background:rgba(10,8,40,.6);color:#fff;font:600 14px system-ui}#natale.pronto .sl{display:none}#natale .car{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:600 18px system-ui}#natale.va .car,#natale.tocca .car{display:none}#natale .pl{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;display:none;flex-direction:column;align-items:center;gap:12px;border:0;background:none;color:#fff;font:700 20px/1.25 system-ui,sans-serif;text-shadow:0 2px 10px #000;cursor:pointer;width:80vw}#natale .pl u{width:96px;height:96px;border-radius:50%;background:linear-gradient(#ffe08a,#c9973a);display:grid;place-items:center;box-shadow:0 0 0 6px rgba(255,224,138,.3),0 8px 30px rgba(0,0,0,.6);animation:dPl 1.4s ease-in-out infinite}#natale .pl svg{width:46px;height:46px;margin-left:7px}@keyframes dPl{50%{transform:scale(1.08)}}#natale.tocca .pl{display:flex}#natale.tocca .fo{opacity:1;filter:brightness(.55)}</style><div class="sf"></div><div class="car">Sta arrivando qualcuno…</div><video playsinline webkit-playsinline muted preload="auto"></video><img class="fo" src="img/natale.jpg" alt=""><div class="ne">${fiocchi(34)}</div><button class="sl" type="button">Salta</button><button class="pl" type="button" data-pl="1"><u><svg viewBox="0 0 24 24" fill="#201400"><path d="M6 3.500v17l14-8.500z"/></svg></u>Tocca per vedere Babbo Natale</button><div class="bs"><div class="di">Ho ho ho, ${nome||'mago'}! Ecco <b>15 punti</b> per te.<span>Vi auguriamo uno splendido Natale<br>dal team di Spells</span></div><div class="bo"><button class="big" type="button" data-nc="1">Classifica</button><button class="big ami" type="button" data-pl="1">Rivedi</button><button class="big ami" type="button" data-nc="0">Grazie!</button></div></div>`;
  document.body.appendChild(d);const v=d.querySelector('video'),F=NF||{};v.muted=true;v.src=F.url||'img/natale.mp4';let so=null,sb=null;
  // la musica passa dall'audio del gioco, già sbloccato dal tocco di ingresso: così si sente anche su iPhone
  const suona=()=>{if(so||!F.ab||!SFX.ok())return;so=1;const c=SFX.ctx,t0=performance.now()-v.currentTime*1000;(F.au?Promise.resolve(F.au):new Promise((s,n)=>c.decodeAudioData(F.ab.slice(0),s,n))).then(b=>{F.au=b;if(!d.isConnected||d.classList.contains('fermo'))return;sb=c.createBufferSource();sb.buffer=b;const g=c.createGain();g.gain.value=1.15;sb.connect(g);g.connect(SFX.out);sb.start(0,Math.max(0,(performance.now()-t0)/1000));}).catch(()=>{});},zitto=()=>{if(sb)try{sb.stop();}catch(_){}sb=null;so=null;};
  const mu=ui.mus!==false&&SFX.on;try{SFX.musicStop();}catch(_){}
  const mis=()=>{const w=innerWidth,h=innerHeight,st=w/h>(w<600?1.05:.7);d.classList.toggle('st',st);const cr=Math.max(0,w*2-h),y=st?'50%':-Math.min(cr*.4,w*.05).toFixed(0)+'px';d.querySelectorAll('video,.fo').forEach(e=>{e.style.objectPosition=w*2>h&&!st?'50% '+y:'';});}; // telefoni: sempre a schermo pieno, tagliando solo la neve in basso
  mis();addEventListener('resize',mis);
  const pronto=()=>{if(!d.classList.contains('pronto'))d.classList.add('pronto');},fermo=()=>{d.classList.remove('tocca');d.classList.add('va','fermo');pronto();},tocca=()=>{if(!d.classList.contains('va'))d.classList.add('tocca');}; // il telefono non lascia partire il video da solo: serve un tocco
  v.addEventListener('playing',()=>{d.classList.remove('tocca');d.classList.add('va');SFX.init();setTimeout(suona,30);});v.addEventListener('timeupdate',()=>{if(v.currentTime>9)pronto();});v.addEventListener('ended',fermo);v.addEventListener('error',fermo);
  const g=v.play();if(g&&g.catch)g.catch(tocca);
  const T=setTimeout(()=>{tocca();},9000); // se la linea non ce la fa, resta il tasto per farlo partire
  const vis=()=>{if(document.hidden){v.pause();zitto();}else if(!v.ended&&!d.classList.contains('fermo'))v.play().catch(tocca);};document.addEventListener('visibilitychange',vis);
  d.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;SFX.tap();if(b.dataset.pl){zitto();d.classList.remove('fermo','pronto','va','tocca');try{v.currentTime=0;}catch(_){}SFX.init();const q=v.play();if(q&&q.catch)q.catch(tocca);return;}if(b.classList.contains('sl')){v.pause();zitto();SFX.win();return fermo();}
    clearTimeout(T);v.pause();zitto();if(F.url)setTimeout(()=>{URL.revokeObjectURL(F.url);NF=null;},800);document.removeEventListener('visibilitychange',vis);removeEventListener('resize',mis);d.style.transition='opacity .45s';d.style.opacity='0';setTimeout(()=>d.remove(),460);if(mu)try{SFX.init();SFX.musicStart&&SFX.musicStart();}catch(_){}if(fine)fine(b.dataset.nc==='1');});
}
const nataleOra=()=>{const n=Date.now();return n>=NAT&&n<NAT+13*864e5&&LS.getItem('spells_nat')!=='26'&&hasProfile();};
function natale(){if(!NF||!NF.ok){filmPrepara();return false;}LS.setItem('spells_nat','26');iscrivi().then(()=>{clC={};podT=0;}).catch(()=>{});filmNatale(esc(clean(myName(),'mago')),c=>{if(c)clApri();});return true;}
setInterval(()=>{if(!nataleOra())return;filmPrepara();if(!document.hidden&&libero())natale();},250);
/* novità del 25 dicembre 2026: una volta sola per giocatore, quando apre il gioco ed è libero nel menu */
setInterval(()=>{const v=$('#onov');if(v&&!ui.menu){v.remove();LS.removeItem('spells_novt');} // parte una sfida: l'avviso torna al prossimo menu
  if(LS.getItem('spells_novt')==='1'||document.hidden||!hasProfile()||!can()||nataleOra()||!libero()||$('#insb'))return;LS.setItem('spells_novt','1');SFX.confirm();
  sheet('onov',`<h2>Novità in Spells!</h2><div class="nvb"><b>${IC('trophy')}Punti anche offline</b><p>Fai punti in classifica anche contro il computer, con il <b>Torneo Offline</b>. Hai una prova al giorno.</p><p>Ogni avversario che batti ti dà <b>1 punto</b> a livello Medio e <b>2</b> a livello Difficile.</p><p>Le regole sono in <b>Classifica</b>, alla voce «Come si fanno i punti».</p></div><div class="nvb"><b>${IC('unlock')}Carte limitate</b><p>Vinci il torneo da 32 e ne scegli una. Vinci quello da 64 e le prendi tutte e tre.</p></div><div class="nvb"><b>${IC('play')}Menu nuovo</b><p>In alto trovi <b>Gioca Offline</b>, <b>Torneo Offline</b> e <b>Gioca Online</b>. L'ingranaggio in alto apre le <b>Impostazioni</b>.</p></div><button class="big" data-ox="1" type="button">Ho capito</button>`);},900);
const feste=()=>Date.now()>=NAT&&Date.now()<NAT+13*864e5&&LS.getItem('spells_nat')==='26';
function rivedi(b){b.disabled=true;b.textContent='Sta arrivando…';filmPrepara();const t=Date.now(),i=setInterval(()=>{if(NF&&NF.ok||Date.now()-t>20000){clearInterval(i);if(b.isConnected){b.disabled=false;b.textContent='Rivedi Babbo Natale';}if(NF&&NF.ok&&!$('#natale')&&$('#mAnch')&&!R0)filmNatale(esc(clean(myName(),'mago')),c=>{if(c)clApri();});else if(!NF||!NF.ok)toast('La linea è lenta: riprova tra poco.');}},200);}
/*FINE NATALE*/
const libero=()=>can()&&!manu&&!R0&&!KN&&$('#mAnch')&&!$('#modal').hidden&&!$('#splash')&&!document.querySelector('.osheet,#osfida,#nblock,#manut,#natale,#insg,#insb');
setInterval(()=>{if(!hasProfile())return;const v=+LS.getItem('spells_nov');if(novT&&!v&&!LS.getItem('spells_reg'))return LS.setItem('spells_nov',String(novT));if(!libero())return;
if(nataleOra())return;
  if(novT>v){LS.setItem('spells_nov',String(novT));SFX.confirm();sheet('ochi','<svg class="nstar" viewBox="0 0 100 100"><use href="#star"/></svg><h2>Ci sono novità!</h2><p>Spells è stato aggiornato: scoprile giocando.</p><button class="big" data-ox="1" type="button">Scoprile</button>');}
},1700);
/* versione nuova sul sito: se sono nel menu il gioco si ricarica da solo */
let verT=0;async function versione(){
  if(!CFG.v||document.hidden||Date.now()-verT<(manuF?20000:60000))return;verT=Date.now();
  try{const s=await (await fetch('stato.json?'+Date.now(),{cache:'no-store'})).json();manuF=s.chiuso===true;novT=Math.max(novT,+s.nov||0);manuCalc();if(manuF)return;}catch(_){}
  try{const v=(await (await fetch('versione.txt?'+Date.now(),{cache:'no-store'})).text()).trim();if(!/^[0-9a-f]{10}$/.test(v)||v===CFG.v||sessionStorage.getItem('spells_ver')===v)return;
    if(R0||KN||inPartita()||document.querySelector('.osheet,#osfida')||(document.activeElement&&/INPUT|TEXTAREA/.test(document.activeElement.tagName))){verT=0;return;}
    sessionStorage.setItem('spells_ver',v);showModal('<h2>Aggiornamento</h2><p class="hint nwait">Spells si sta aggiornando…</p>');await LS.flush();setTimeout(()=>location.replace(location.pathname+'?v='+v),900);
  }catch(_){}
}
setInterval(versione,15000);document.addEventListener('visibilitychange',versione);setTimeout(versione,300);

/* ----- codice del mazzo ----- lo crea il gestore: qui arriva solo l'impronta, da cui il codice non si ricava */
let codH=LS.getItem('spells_cod')||'',codV=!!codH;
const codOn=()=>ref('config/cod').on('value',s=>{codV=true;codH=s.val()||'';if(codH)LS.setItem('spells_cod',codH);},()=>{});
async function codUsa(){
  const v=(($('#cdIn')||{}).value||'').toUpperCase().replace(/[^A-Z0-9]/g,''),b=$('#cdGo'),di=x=>{const m=$('#cdMsg');if(m)m.textContent=x;};if(!v)return di('Scrivi il codice che trovi nel mazzo.');
  if(!codV)return di('Serve la linea per controllare il codice: riprova tra poco.');b.disabled=true;let ok=false;
  try{if(!codH)ok=codeOk(v);else{const [s,h]=codH.split('.'),k=await crypto.subtle.importKey('raw',new TextEncoder().encode(v),'PBKDF2',false,['deriveBits']),q=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(s),iterations:150000},k,128);ok=[...new Uint8Array(q)].map(x=>x.toString(16).padStart(2,'0')).join('')===h;}}catch(_){}
  b.disabled=false;if(!ok){SFX.back();return di('Codice non valido. Controlla di averlo scritto bene.');}
  ui.ltdU=true;LS.setItem('spells_ltd_unlocked','1');SFX.confirm();unlockAnim(()=>startMenu());
}

/* ----- classifica -----
   Contano le partite online uno contro uno, comprese quelle con i creatori e con Mr Processore.
   Ogni partita è una riga che non si può più cambiare; la classifica si calcola da quelle righe. */
const GK='spells_gara',mese=d=>new Date(d).toISOString().slice(0,7),tenta=q=>q.then(()=>true,()=>false);
const garaLeggi=()=>{try{return JSON.parse(LS.getItem(GK)||'null');}catch(_){return null;}};
const sfidaCr=(c,a,b)=>CHR.test(c)&&isCr(b); // solo quando è il creatore a essere sfidato
const amici=()=>!!G&&(G.net?!!(R0&&R0.am):!!G.am); // partita amichevole: non tocca la classifica
const garaIo=()=>!G||amici()?null:G.net&&R0&&R0.gn?{k:'o',c:R0.c,n:R0.gn,m:R0.gm,a:R0.host?N.uid:R0.oppUid,b:R0.host?R0.oppUid:N.uid,io:R0.host?'a':'b',x:sfidaCr(R0.c,R0.host?N.uid:R0.oppUid,R0.host?R0.oppUid:N.uid)}:G.level==='immenso'?{k:'c',id:G.rid||(G.rid=String(Date.now())+rnd(1e6)),b:G.mrw&&G.mrw.u||'mr',x:!!(G.mrw&&G.mrw.u)}:null;
const garaId=g=>g?g.k+(g.id||g.c+'/'+g.n):'';
let clC={};try{risQ=JSON.parse(LS.getItem('spells_ris')||'[]');}catch(_){}
function garaVia(){const g=garaIo(),o=garaLeggi();if(!g||G.turns<(g.x?1:3)||LS.getItem('spells_gfin')===garaId(g)||garaId(g)===garaId(o))return;if(o)risMetti(o,false,'a');LS.setItem(GK,JSON.stringify(g));} // da qui in poi chi abbandona perde
function garaFine(win,come){const g=garaIo(),o=garaLeggi();if(garaId(g)===garaId(o))LS.removeItem(GK);if(g&&LS.getItem('spells_gfin')!==garaId(g)){LS.setItem('spells_gfin',garaId(g));return risMetti(g,win,come||'f');}}
function garaPersa(){const o=garaLeggi();if(!o)return;LS.removeItem(GK);LS.setItem('spells_gfin',garaId(o));return risMetti(o,false,'a');}
function risMetti(g,win,come){clC={};podT=0;risQ.push({g,w:win?1:0,f:come,p:0,id:db.ref().push().key,m:g.m||mese(Date.now())});risQ=risQ.slice(-20);LS.setItem('spells_ris',JSON.stringify(risQ));return risManda();}
async function risManda(){
  if(risB||!N.uid||!can()||!conn)return;risB=true;const resto=[];
  for(const q of risQ.splice(0)){const g=q.g,m=q.m||g.m||mese(Date.now()),z={k:q.f||'f',x:!!g.x,t:TS};let ok;
    if(g.k==='o')ok=await tenta(ref(`ris/${m}/o/${g.c}/${g.n}`).set({a:g.a,b:g.b,v:q.w?g.io:g.io==='a'?'b':'a',...z})); // la scrive il primo dei due telefoni, l'altro trova già la riga
    else ok=await tenta(db.ref().update({[`ris/${m}/c/${N.uid}/${q.id||(q.id=db.ref().push().key)}`]:{b:g.b,v:q.w?'a':'b',...z},['risu/'+N.uid]:TS}));
    if(!ok&&g.k==='c')try{if((await ref(`ris/${m}/c/${N.uid}/${q.id}`).get()).exists())ok=true;}catch(_){} // era già arrivato: ogni partita ha un numero suo e si scrive una volta sola
    if(!ok&&g.k==='c'&&q.p<6)resto.push({...q,p:q.p+1});}
  risQ=[...resto,...risQ];LS.setItem('spells_ris',JSON.stringify(risQ));risB=false;clC={};podT=0;if(risQ.length)setTimeout(risManda,65000);
}
let pid='';async function pidFai(){try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('spells-'+recCode()));pid=[...new Uint8Array(h)].slice(0,10).map(x=>x.toString(16).padStart(2,'0')).join('');}catch(_){}return pid;} // resta uguale se il giocatore cambia telefono
const NAT=Date.UTC(2026,11,24,23); // 25 dicembre 2026, mezzanotte in Italia
const ANN=x=>x.b==='mr'&&x.v==='b'&&x.t>=Date.UTC(2026,11,23,21,48)&&x.t<Date.UTC(2026,11,23,21,49); // partita del 23 dicembre delle 22:48 annullata da Daniele
async function clDati(per){
  const c=clC[per];if(c&&Date.now()-c.t<20000)return c.r;
  const m=mese(Date.now()),v=(await ref(per==='mese'?'ris/'+m:'ris').get()).val()||{},M=per==='mese'?{[m]:v}:v,L=[];
  for(const k in M){const o=M[k].o||{},q=M[k].c||{},tt=M[k].t||{};
    for(const u in tt)for(const n in tt[u]){const x=tt[u][n],w=x&&x.w||{};if(!x||!x.t)continue;L.push([u,null,x.t,false,'',{k:n,q:x.t,s:x.s,l:x.l,n:0}]);for(const j in w)L.push([u,null,w[j],false,'',{k:n,q:x.t,s:x.s,l:x.l,n:+j}]);}
    for(const s in o)for(const n in o[s]){const x=o[s][n];if(x&&x.a&&x.b)L.push([x.v==='a'?x.a:x.b,x.v==='a'?x.b:x.a,x.t,x.k==='a',x.x===true?x.a:'']);}
    for(const u in q)for(const n in q[u]){const x=q[u][n];if(x&&x.b&&!ANN(x))L.push([x.v==='a'?u:x.b,x.v==='a'?x.b:u,x.t,x.k==='a',x.x===true?u:'']);}}
  EL={...EL,...((await ref('elenco').orderByChild('l').limitToLast(80).get()).val()||{})};
  const man=[...new Set(L.flatMap(x=>[x[0],x[1]]))].filter(u=>u&&u!=='mr'&&!EL[u]).slice(0,60);
  await Promise.all(man.map(async u=>{const x=await ref('elenco/'+u).get().catch(()=>null);if(x&&x.val())EL[u]=x.val();}));
  const gr=u=>u==='mr'||(EL[u]&&EL[u].name===MRN)?'mr':EL[u]&&EL[u].p?'p'+EL[u].p:u,R={mr:{u:'mr',name:MRN,v:0,p:0,s:0}},D={};
  for(const u in EL){const k=gr(u),o=EL[u];if(k==='mr'||!o.name)continue;if(!R[k]||(o.l||0)>(R[k].l||0))R[k]={u,name:clean(o.name),av:o.av,l:o.l,v:0,p:0,s:0};}
  if(R[gr(N.uid)])R[gr(N.uid)].io=1;
  // punti: vinta 3, persa 1, vinta perché l'altro se ne va 2, abbandono 0; al massimo 2 partite al giorno con la stessa persona.
  // Chi sfida un creatore: una volta al giorno, +10 se vince e -5 se perde. Chi viene sfidato prende sempre i punti normali, anche se tutti e due sono creatori. Mai sotto zero.
  const dai=(k,n,v)=>{const x=R[k];if(!x)return 0;const d=x.s;x.s=Math.max(0,x.s+n);if(v)x.v++;else x.p++;return x.s-d;},me=gr(N.uid),MIE=[];
  const DN=new Set(Object.keys(EL).filter(u=>donoSi(EL[u].l)).map(gr));let dono=Date.now()>=NAT&&true;const regala=()=>{if(dono){dono=false;for(const k in R)if(k==='mr'||DN.has(k))R[k].s+=15;}}; // regalo di Natale 2026: 15 punti solo a chi apre il gioco tra Natale e il 6 gennaio
  const TG={},MT={};
  for(const [w,l,q,ab,sf,to] of L.sort((x,y)=>x[2]-y[2])){if(q>=NAT)regala();
    if(to){const a=gr(w),g=a+'|'+giorno(to.q);if(!TG[g])TG[g]=to.k;if(TG[g]!==to.k||!R[a])continue;let r=MT[to.k];if(!r&&a===me){r=MT[to.k]={q:to.q,tor:to,vin:0,n:0};MIE.push(r);}
      if(to.n){const d=R[a].s;R[a].s+=torV(to.l);if(r){r.vin++;r.n+=R[a].s-d;}}continue;} // un torneo a punti al giorno
    const a=gr(w),b=gr(l);if(a===b)continue;const z=sf?gr(sf):'',k=dCh(z||[a,b].sort().join('|'),!!z,q);
    const mia=a===me||b===me?{q,win:a===me,k:a===me?b:a,ab,n:null}:null;if(mia)MIE.push(mia);
    if((D[k]||0)>=(z?1:2))continue;if(!(z===a&&ab))D[k]=(D[k]||0)+1; // se è il creatore ad andarsene, la sfida del giorno resta
    const da=dai(a,ab?2:z===a?10:3,1),db_=dai(b,z===b?-5:ab?0:1,0);if(mia)mia.n=a===me?da:db_;}
  regala();const r=Object.values(R).sort((x,y)=>y.s-x.s||y.v-x.v||(y.v+y.p>0)-(x.v+x.p>0)||x.p-y.p||x.name.localeCompare(y.name));
  r.forEach((x,i)=>{const z=r[i-1];x.pos=!z?1:z.s===x.s?z.pos:z.pos+1;});
  if(per==='sempre'){CNT={D,gr};const x=r.find(x=>x.io);mioPos(x&&x.pos<4?x.pos:0);}
  if(per==='sempre')POD=Object.fromEntries(r.filter(x=>x.pos<4).map(x=>[x.u,x.pos]));
  for(const x of MIE)if(!x.tor)x.nome=(R[x.k]||{}).name||'giocatore eliminato';clC[per]={t:Date.now(),r,D,gr,MIE};return r;
}
const giorno=d=>new Date(d).toLocaleDateString('sv',{timeZone:'Europe/Rome'}),dCh=(k,x,q)=>(x?'x|':'n|')+k+'|'+giorno(q);
/* prima e dopo la partita: quanto vale */
async function vale(g){ // quante partite a punti hanno già fatto oggi
  clC={};await clDati('mese');const c=clC.mese,io=c.gr(N.uid),al=c.gr(g.k==='c'?g.b:g.io==='a'?g.b:g.a),sfido=g.x&&(g.k==='c'||g.io==='a');
  return {n:c.D[dCh(g.x?(sfido?io:al):[io,al].sort().join('|'),!!g.x,Date.now())]||0,x:!!g.x,sfido,alto:!!sfido};
}
const prima=v=>v.x?(v.n?(v.sfido?'Hai già fatto la sfida a punti di oggi contro un creatore. Potete giocare, ma questa non dà punti.':'Questa partita non dà punti: chi ti sfida ha già fatto la sua sfida di oggi.'):v.alto?'Sfida del giorno contro un creatore: se vinci +10 punti, se perdi −5.':'Partita a punti: 3 se vinci, 1 se perdi.')
  :v.n>=2?'Oggi avete già fatto 2 partite a punti. Potete giocare, ma questa non dà punti.':v.n?'Ultima partita a punti di oggi tra voi: 3 se vinci, 1 se perdi.':'Partita a punti: 3 se vinci, 1 se perdi. Dopo questa, oggi ne avete ancora una.';
const dopo=(v,win,ab)=>{if(v.x?v.n:v.n>=2)return v.x?'Questa partita non dava punti. Da domani si ricomincia.':'Bella partita! Oggi tra voi due i punti sono finiti. Da domani si ricomincia.';
  const s=win?(ab?2:v.x&&v.alto?10:3):v.x&&v.alto?-5:ab?0:1;return s===0?'Nessun punto in classifica':(s<0?'−'+(-s):'+'+s)+(s===1?' punto':' punti')+' in classifica'+(v.x?'':v.n===1?'. Era la seconda di oggi tra voi: i punti finiscono qui.':'. Oggi con questo giocatore te ne resta una a punti.');};
const presto=(q,ms)=>Promise.race([q,new Promise((_,f)=>setTimeout(()=>f(new Error('tardi')),ms))]);
let valO={id:'',q:null};
function valDi(g){const id=garaId(g);if(valO.id!==id)valO={id,q:presto(vale(g),6000).catch(()=>null)};return valO.q;}
function valScrivi(e,q,f){if(!e)return;e.innerHTML='&nbsp;';q.then(v=>{if(e.isConnected){if(v)e.textContent=f(v);else e.remove();}});}
const _smo=showModal;showModal=function(h){_smo(h);
  if(h.includes('class="dgrid"')&&G&&(G.net||G.level==='immenso')){if(!G.net&&!G.turns)G.am=!!ui.amic;const g=garaIo(),m=$('#dmsg');if(m&&amici())m.insertAdjacentHTML('beforebegin','<p class="clavv">'+AMT+'</p>');if(g&&m){m.insertAdjacentHTML('beforebegin','<p class="clavv"></p>');valScrivi($('#modal .clavv'),valDi(g),prima);}}};
const AMT='Amichevole: si gioca per divertirsi, la classifica non cambia.';
const _plA=plAsk;plAsk=function(u){_plA(u);const b=$('#ochi [data-osf]');if(!b||!can())return; // si sceglie: a punti o amichevole
  b.textContent='Sfida a punti';b.insertAdjacentHTML('beforebegin','<div class="ccnt" hidden></div><p class="clavv"></p>');b.insertAdjacentHTML('afterend',`<button class="big ami" data-osf="${u}" data-am="1" type="button">Amichevole</button>`);
  const x=u!=='mr'&&isCr(u),q=presto(vale({k:'c',b:u,x}),6000).catch(()=>null);
  valScrivi($('#ochi .clavv'),q,v=>v.n>=(v.x?1:2)?(v.x?'Hai già fatto la sfida a punti di oggi contro un creatore.':'Oggi tra voi due i punti sono finiti.')+' Da domani si ricomincia: intanto potete giocare un\'amichevole.':prima(v));
  q.then(v=>{if(!v||!b.isConnected)return;const M=v.x?1:2,n=Math.max(0,M-v.n),e=$('#ochi .ccnt');if(e){e.innerHTML=`<b>${n}/${M}</b><span>${v.x?'sfida del giorno a un creatore':'partite a punti che vi restano oggi'}</span>`;e.classList.toggle('z',!n);e.hidden=false;}if(!n)b.remove();});};
async function gara2(win,come){ // fine partita: segno il risultato e dico quanti punti vale
  if(amici()){ui.amic=G.net?ui.amic:true;const h=$('#modal .win h2');if(h&&!$('#modal .clavv'))h.insertAdjacentHTML('afterend','<p class="clavv">Era un\'amichevole: la classifica non cambia.</p>');return;}
  const g=garaIo();if(!g)return;const q=valO.id===garaId(g)?valO.q:valDi(g);clBtn();const p=$('#modal .win h2,#modal h2');if(p&&!$('#modal .clavv')){p.insertAdjacentHTML('afterend','<p class="clavv"></p>');valScrivi($('#modal .clavv'),q,v=>dopo(v,win,come==='a'));}
  await presto(q,2500).catch(()=>{});return garaFine(win,come);
}
/* torneo a punti: uno al giorno, contato quando si inizia (il giorno lo dice il server). Ogni avversario battuto vale 1 punto a Medio e 2 a Difficile.
   Riga: ris/mese/t/giocatore/torneo = {s partecipanti, l livello, t inizio, w:{1:ora,2:ora…}} */
let torQ=[],torB=false,torO={u:'',t:0};try{torQ=JSON.parse(LS.getItem('spells_torq')||'[]');}catch(_){}
const torV=l=>l==='d'||l==='difficile'?2:1,ptx=n=>n+(n===1?' punto':' punti');
async function torManda(){
  if(torB||!N.uid||!can()||!conn||!torQ.length)return;torB=true;const resto=[];let fatti=0;
  for(const q of torQ.splice(0)){if(q.u!==N.uid)continue;const f=ref(`ris/${q.m}/t/${q.u}/${q.k}/w/${q.n}`);let ok=await tenta(f.set(TS));
    if(!ok)try{ok=(await f.get()).exists();}catch(_){}
    if(ok)fatti++;else if((q.p||0)<8)resto.push({...q,p:(q.p||0)+1});}
  torQ=[...resto,...torQ];LS.setItem('spells_torq',JSON.stringify(torQ));torB=false;if(fatti){clC={};podT=0;}
}
setInterval(torManda,20000);
tourVinta=(T,n)=>{if(!T.pt)return '';torQ.push({u:T.pt.u,m:T.pt.m,k:T.pt.k,n});LS.setItem('spells_torq',JSON.stringify(torQ));torManda();return `<b class="tpu">+${ptx(torV(T.level))}</b>`;};
tourTot=(T,n)=>T.pt?`<p class="clavv">${n?`Torneo a punti: hai fatto ${ptx(n*torV(T.level))} in classifica.`:'Torneo a punti: questa volta nessun punto. Domani ne hai un altro!'}</p>`:'';
const _tse=tourSetup;tourSetup=function(){_tse();const s=$('#tStart');if(!s||!can())return;
  const T=loadTour();if(T&&T.pt){s.insertAdjacentHTML('beforebegin',`<p class="clavv">Hai un torneo a punti da finire.</p><button class="big" id="tResume" type="button" style="margin-bottom:8px">${IC('play')}Riprendi il torneo</button><button class="big ami" id="tAbb" type="button">Abbandonalo e iniziane un altro</button>`);s.remove();return;}
  const c=ui.tcfg,l=c.s>=32?'difficile':c.lv,R=Math.log2(c.s),v=torV(l);s.textContent='Torneo libero';s.classList.add('ami');
  if(l==='facile'){s.insertAdjacentHTML('beforebegin','<p class="clavv">A livello Facile non ci sono punti: scegli livello Medio o Difficile.</p>');return;}
  s.insertAdjacentHTML('beforebegin',`<div class="ccnt" id="tCnt" hidden></div><p class="clavv" id="tDi">Ogni avversario che batti: <b>${ptx(v)}</b>.<br>Hai <b>una sola prova al giorno</b>.</p><button class="big" id="tPun" type="button" disabled>${IC('trophy')}Torneo a punti</button>`);torStato();};
async function torStato(){
  const di=t=>{const e=$('#tDi');if(e)e.textContent=t;},p=()=>$('#tPun');if(!conn){di('Per iniziare il torneo a punti serve la linea. Poi puoi giocarlo anche senza.');return;}
  if(torO.u!==N.uid)torO={u:N.uid,t:0};if(giorno(torO.t)!==giorno(Date.now()+scarto))try{torO.t=(await presto(ref('toru/'+N.uid).get(),6000)).val()||0;}catch(_){di('Non riesco a controllare il torneo di oggi. Riprova tra poco.');return;}
  if(!p())return;const usato=giorno(torO.t)===giorno(Date.now()+scarto),e=$('#tCnt');e.innerHTML=`<b>${usato?0:1}/1</b><span>torneo a punti di oggi</span>`;e.classList.toggle('z',usato);e.hidden=false;
  if(usato){p().remove();di('La prova di oggi l\'hai già fatta. Torna domani per altri punti.');}else p().disabled=false;
}
async function torVia(b){
  b.disabled=true;const c=ui.tcfg,l=c.s>=32||c.lv==='difficile'?'d':'m',m=mese(Date.now()+scarto),k=db.ref().push().key,u=N.uid;
  const ok=await tenta(presto(db.ref().update({[`ris/${m}/t/${u}/${k}`]:{s:c.s,l,t:TS},['toru/'+u]:TS}),8000));
  if(!ok){torO.t=0;if($('#tDi'))$('#tDi').textContent='Non riesco a iniziarlo adesso. Riprova tra poco.';b.disabled=false;return;}
  torO={u,t:Date.now()+scarto};ui.torP={m,k,u};SFX.start();tourStart();
}
/* chi resta offline 5 minuti perde la partita, che va a chi è rimasto */
const OFF=CFG.emu?20000:300000;let offT=0,garaOff=null;
function garaSegui(r){ // la partita può finire anche dall'altro telefono: guardo la riga del risultato
  if(garaOff)garaOff();if(r.am)return;const n=r.gn,q=ref(`ris/${r.gm}/o/${r.c}/${n}`),h=q.on('value',s=>{const x=s.val();if(!x||x.k!=='a'||R0!==r||r.gn!==n||!G||!G.net||G.over)return;assegnata(r,x.v===(r.host?'a':'b'));},()=>{});garaOff=()=>{q.off('value',h);garaOff=null;};r.off.push(()=>{if(garaOff)garaOff();});
}
function assegnata(r,mia){
  if(r.gone)return;r.gone=1;gid++;closePick();{const b=$('#bExit');if(b)b.hidden=true;}const n=G.players[1].name,via=(r.presAll||{})[r.oppUid]==='via';
  showModal(mia?`<h2>Hai vinto tu!</h2><p>${via?n+' ha abbandonato la partita.':n+' è rimasto offline per 5 minuti.'}</p><button class="big" id="oLeave">Torna al menu</button>`:`<h2>Partita persa</h2><p>Sei rimasto offline più di 5 minuti: la partita è andata a ${n}.</p><button class="big" id="oLeave">Torna al menu</button>`);
  if(mia)SFX.win();else SFX.lose();const g=garaIo();if(garaId(g)===garaId(garaLeggi()))LS.removeItem(GK);return gara2(mia,'a');
}
setInterval(()=>{const r=R0;if(!r||!G||!G.net||G.over||r.gone||!r.gn||r.am){offT=0;return;}
  if(!conn||document.hidden||(r.presAll||{})[r.oppUid]!==false){if(offT){offT=0;bar();}return;}
  if(!offT)offT=Date.now();if(Date.now()-offT>=OFF){offT=0;const b=$('#netbar');if(b)b.remove();assegnata(r,true);}else bar();},1000);
/* partite sul mio telefono contro Mr Processore o un creatore: stessa regola dei 5 minuti */
const mioB=()=>{if(G&&!G.over&&!G.net&&G.level==='immenso'&&!ui.menu&&!document.hidden)LS.setItem('spells_batt',String(Date.now()));};setInterval(mioB,5000);
const scaduta=g=>{const o=garaLeggi();return !!(g&&g.level==='immenso'&&o&&o.k==='c'&&o.id===g.rid&&Date.now()-(+LS.getItem('spells_batt')||0)>OFF);};
const _lsv=loadSave;loadSave=function(){const g=_lsv();if(!scaduta(g))return g;garaPersa();clearSave();setTimeout(()=>toast('Sei rimasto fuori più di 5 minuti: la partita con '+g.players[1].name+' è persa.'),1500);return null;};
document.addEventListener('visibilitychange',()=>{if(document.hidden||!G||G.over||G.net||ui.menu)return;if(scaduta(G)){const n=G.players[1].name;garaPersa();clearSave();gid++;closePick();G.over=true;showModal(`<h2>Partita persa</h2><p>Sei rimasto offline più di 5 minuti: la partita è andata a ${n}.</p><button class="big" id="again">Torna al menu</button>`);SFX.lose();}else mioB();});
function mieVedi(M){const e=$('#clM');if(!e)return;const L=(M||[]).slice(-30).reverse(),p=n=>n===null?'senza punti':(n>0?'+':n<0?'−':'')+Math.abs(n)+(Math.abs(n)===1?' punto':' punti');
  e.innerHTML=L.length?L.map(x=>`<p class="mia"><span>${new Date(x.q).toLocaleString('it-IT',{timeZone:'Europe/Rome',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span><b>${x.tor?`Torneo da ${x.tor.s}: ${x.vin} su ${Math.log2(x.tor.s)}`:`${x.win?'Vinta':'Persa'} con ${esc(x.nome)}${x.ab?' <i>(abbandono)</i>':''}`}</b><em>${p(x.n)}</em></p>`).join('')+'<p class="hint">Le amichevoli non ci sono. «Senza punti» vuol dire che quel giorno le partite a punti con quella persona erano finite.</p>':'<p class="hint">Ancora nessuna partita a punti.</p>';}
let clP='sempre';const PO=['','Primo','Secondo','Terzo'],HAT=['',`<svg aria-hidden="true" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="url(#hk1)"/><g stroke="#6b3d00" stroke-width="1.8" stroke-linejoin="round"><ellipse cx="32" cy="51" rx="29" ry="8" fill="url(#gk1)"/><path d="M13 49C19 36 21 22 30 11c4-5 12-7 20-3-6 0-8 3-7 8 2 12 5 23 8 33-9 6-29 6-38 0z" fill="url(#gk1)"/><path d="M15.200 43.500C24 48.500 41 48.500 49.300 43.500L51 49c-9 6-29 6-38 0z" fill="#7b2fd0"/></g><path d="M24 38c2-9 4-16 9-23" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/><path d="M51 0.5L52.65 6.35L58.5 8L52.65 9.65L51 15.5L49.35 9.65L43.5 8L49.35 6.35Z" fill="#fff" opacity="1"/><path d="M12 16L12.88 19.12L16 20L12.88 20.88L12 24L11.12 20.88L8 20L11.12 19.12Z" fill="#fff6c8" opacity="1"/><path d="M56 26.6L56.748 29.252L59.4 30L56.748 30.748L56 33.4L55.252 30.748L52.6 30L55.252 29.252Z" fill="#fff6c8" opacity="1"/><path d="M38 14.4L38.572 16.428L40.6 17L38.572 17.572L38 19.6L37.428 17.572L35.4 17L37.428 16.428Z" fill="#fff" opacity="0.9"/><text x="32" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="20" fill="#fff" stroke="#6b3d00" stroke-width="3" paint-order="stroke" stroke-linejoin="round">1</text></svg>`,`<svg aria-hidden="true" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="url(#hk2)"/><g stroke="#39415a" stroke-width="1.8" stroke-linejoin="round"><ellipse cx="32" cy="51" rx="29" ry="8" fill="url(#gk2)"/><path d="M13 49C19 36 21 22 30 11c4-5 12-7 20-3-6 0-8 3-7 8 2 12 5 23 8 33-9 6-29 6-38 0z" fill="url(#gk2)"/><path d="M15.200 43.500C24 48.500 41 48.500 49.300 43.500L51 49c-9 6-29 6-38 0z" fill="#2f6fe0"/></g><path d="M24 38c2-9 4-16 9-23" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/><path d="M51 0.5L52.65 6.35L58.5 8L52.65 9.65L51 15.5L49.35 9.65L43.5 8L49.35 6.35Z" fill="#fff" opacity="1"/><path d="M12 16L12.88 19.12L16 20L12.88 20.88L12 24L11.12 20.88L8 20L11.12 19.12Z" fill="#ffffff" opacity="1"/><path d="M56 26.6L56.748 29.252L59.4 30L56.748 30.748L56 33.4L55.252 30.748L52.6 30L55.252 29.252Z" fill="#ffffff" opacity="1"/><path d="M38 14.4L38.572 16.428L40.6 17L38.572 17.572L38 19.6L37.428 17.572L35.4 17L37.428 16.428Z" fill="#fff" opacity="0.9"/><text x="32" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="20" fill="#fff" stroke="#39415a" stroke-width="3" paint-order="stroke" stroke-linejoin="round">2</text></svg>`,`<svg aria-hidden="true" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="url(#hk3)"/><g stroke="#4d2208" stroke-width="1.8" stroke-linejoin="round"><ellipse cx="32" cy="51" rx="29" ry="8" fill="url(#gk3)"/><path d="M13 49C19 36 21 22 30 11c4-5 12-7 20-3-6 0-8 3-7 8 2 12 5 23 8 33-9 6-29 6-38 0z" fill="url(#gk3)"/><path d="M15.200 43.500C24 48.500 41 48.500 49.300 43.500L51 49c-9 6-29 6-38 0z" fill="#1f9a5a"/></g><path d="M24 38c2-9 4-16 9-23" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/><path d="M51 0.5L52.65 6.35L58.5 8L52.65 9.65L51 15.5L49.35 9.65L43.5 8L49.35 6.35Z" fill="#fff" opacity="1"/><path d="M12 16L12.88 19.12L16 20L12.88 20.88L12 24L11.12 20.88L8 20L11.12 19.12Z" fill="#ffe0c0" opacity="1"/><path d="M56 26.6L56.748 29.252L59.4 30L56.748 30.748L56 33.4L55.252 30.748L52.6 30L55.252 29.252Z" fill="#ffe0c0" opacity="1"/><path d="M38 14.4L38.572 16.428L40.6 17L38.572 17.572L38 19.6L37.428 17.572L35.4 17L37.428 16.428Z" fill="#fff" opacity="0.9"/><text x="32" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="20" fill="#fff" stroke="#4d2208" stroke-width="3" paint-order="stroke" stroke-linejoin="round">3</text></svg>`],cup=n=>`<i class="cup" role="img" aria-label="${PO[n]} in classifica">${HAT[n]}</i>`; // cappelli da mago ai primi tre
document.body.insertAdjacentHTML('beforeend',`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gk1" x1="0" x2="1" y1="0" y2=".5"><stop offset="0" stop-color="#ffc933"/><stop offset=".3" stop-color="#fff6c8"/><stop offset=".6" stop-color="#ffc933"/><stop offset="1" stop-color="#b06f00"/></linearGradient><radialGradient id="hk1"><stop offset="0" stop-color="#ffd84d" stop-opacity=".6"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient><linearGradient id="gk2" x1="0" x2="1" y1="0" y2=".5"><stop offset="0" stop-color="#c3cde0"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".6" stop-color="#c3cde0"/><stop offset="1" stop-color="#6d7890"/></linearGradient><radialGradient id="hk2"><stop offset="0" stop-color="#cfe0ff" stop-opacity=".6"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient><linearGradient id="gk3" x1="0" x2="1" y1="0" y2=".5"><stop offset="0" stop-color="#d98545"/><stop offset=".3" stop-color="#ffe0c0"/><stop offset=".6" stop-color="#d98545"/><stop offset="1" stop-color="#86451a"/></linearGradient><radialGradient id="hk3"><stop offset="0" stop-color="#ffb27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffb27a" stop-opacity="0"/></radialGradient></defs></svg>`);
async function clApri(per){
  clP='sempre';
  if(!$('#ocl'))sheet('ocl',`<h2>Classifica</h2><div id="clL"></div><p class="hint">Tocca un giocatore per sfidarlo.</p><details class="clreg"><summary>Le mie partite</summary><div id="clM"></div></details><details class="clreg"><summary>Come si fanno i punti</summary><ul><li><b>3 punti</b> se vinci una partita a punti online, <b>1</b> se perdi ma giochi fino alla fine.</li><li><b>2 punti</b> se l'altro abbandona o resta offline 5 minuti. Chi se ne va prende <b>0</b>.</li><li>Con la stessa persona contano <b>2 partite al giorno</b>. Poi potete giocare quanto volete, senza punti.</li><li><b>Sfida del giorno:</b> una volta al giorno puoi sfidare a punti un creatore. Se vinci <b>+10</b>, se perdi <b>−5</b>. Il creatore prende i punti normali.</li><li><b>Amichevole:</b> quando sfidi puoi scegliere di giocare senza punti. Non conta niente e non consuma le partite del giorno.</li><li>Sotto zero non si va mai.</li><li><b>Cappelli da mago:</b> oro, argento e bronzo per i primi tre posti. A pari punti il cappello è di tutti.</li></ul><div class="nvb" id="rgT"><b>${IC('trophy')}Torneo Offline a punti</b><ul><li>Hai <b>una sola prova al giorno</b>.</li><li>Ogni avversario che batti ti dà punti: <b>1</b> a livello Medio, <b>2</b> a livello Difficile. A livello Facile niente.</li><li>Se perdi, il torneo finisce. <b>I punti fatti restano tuoi.</b></li><li>Per fare altri punti con il torneo <b>aspetti domani</b>.</li><li>Vuoi fermarti? Premi <b>Esci e salva</b>: lo continui quando vuoi.</li><li>Se premi <b>Abbandona</b>, è come perdere.</li><li>Puoi giocare altri tornei, ma non danno punti.</li></ul><p><b>Esempio:</b> a livello Difficile batti un avversario e poi perdi. Hai fatto 2 punti. Fino a domani il torneo non ti dà altri punti.</p></div></details><button class="big" data-ox="1" type="button" style="opacity:.85">Chiudi</button>`);
  $('#clL').innerHTML='<p class="hint nwait">Carico la classifica…</p>';const q=clP;
  try{await risManda();await torManda();const r=await clDati(q);if(!$('#clL')||clP!==q)return;
    const riga=x=>{const av=x.u==='mr'?`<span class="av ph" style="background-image:url('${mrImg()}')"></span>`:avH(x);return `<button type="button" class="clr${x.io?' io':''}${x.pos&&x.pos<4&&x.s?' m'+x.pos:''}" ${x.io?'disabled':`data-opl="${x.u}"`}>${x.pos<4?cup(x.pos):`<i class="clp">${x.pos}</i>`}${av}<span class="cln"><b>${esc(x.name)}${x.io?' (tu)':''}${isCr(x.u)?' <em class="crp">Creatore</em>':''}</b>${x.io?'':cnO(x.u)}</span><span class="clv"><b>${x.s}</b> ${x.s===1?'punto':'punti'}<small>${x.v} ${x.v===1?'vinta':'vinte'}, ${x.p} ${x.p===1?'persa':'perse'}</small></span></button>`;};
    const io=r.findIndex(x=>x.io);mieVedi((clC[q]||{}).MIE);$('#clL').innerHTML=r.slice(0,50).map(riga).join('')+(io>=50?'<p class="hint">…</p>'+riga(r[io]):'');
  }catch(_){if($('#clL'))$('#clL').innerHTML='<p class="hint">La classifica non è disponibile in questo momento. Riprova tra poco.</p>';}
}
const clBtn=()=>{const p=$('#modal .win');if(p&&!$('#oClF'))p.insertAdjacentHTML('beforeend',`<button class="big" id="oClF" type="button" data-ocl="" style="opacity:.85;margin-top:8px">${IC('trophy')}Classifica</button>`);};
const _fin=finish;finish=function(){_fin();if(G&&G.over&&G.level==='immenso')gara2(G.winner===0);};
const _sav=saveGame;saveGame=function(){if(G&&!G.over&&!G.net&&G.level==='immenso'){mioB();garaVia();}_sav();};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#xNo2,#nvYes')&&G&&!G.over&&G.level==='immenso')garaPersa();else if(e.target.closest&&e.target.closest('[data-resume="0"]')){const s=loadSave();if(s&&s.level==='immenso')garaPersa();}},true);
const _hdr=syncHeader;syncHeader=function(){_hdr();if(G&&G.net)$('#sub').textContent='Online';};
const _exit=exitAsk;
exitAsk=function(){
  if(!(G&&G.net&&R0)){_exit();if(G&&G.level==='immenso'&&garaLeggi()&&$('#xconf p'))$('#xconf p').textContent='Puoi riprenderla dal menu, ma se resti fuori più di 5 minuti la perdi. Se esci senza salvare è persa subito.';return;}if($('#xconf'))return;
  const o=document.createElement('div');o.id='xconf';o.innerHTML=`<div class="xp"><h2>Esci dalla partita?</h2><p>${R0.am?(R0.host?'La partita gira sul tuo telefono: se esci, si ferma finché non rientri.':'Puoi rientrare dal menu «Gioca Online».'):R0.host?'La partita gira sul tuo telefono: se esci si ferma, e se non rientri entro 5 minuti la perdi.':'Puoi rientrare dal menu «Gioca Online», ma se resti fuori più di 5 minuti la perdi.'}${garaLeggi()&&!G.over?' Anche se abbandoni la partita è persa.':''}</p><div class="choices"><button id="oOut">Esci e rientra dopo</button><button id="oQuit">Abbandona la partita</button><button id="xBack" class="ghost">Continua a giocare</button></div></div>`;document.body.appendChild(o);SFX.modal();
};
async function copy(t,m){try{await navigator.clipboard.writeText(t);toast(m);}catch(_){prompt('Copia questo testo:',t);}}
async function recover(){
  const m=$('#rcMsg'),c=($('#rcIn').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');const say2=t=>{if(m)m.textContent=t;};
  if(c.length!==12)return say2('Il codice ha 12 caratteri, per esempio ABCD-EFGH-JKLM.');
  if(hasProfile()){if(c===recCode())return say2('È già il codice di questo giocatore.');if(recover.ok!==c){recover.ok=c;return say2('Attenzione: su questo telefono «'+clean(myName())+'» verrà sostituito dal giocatore di quel codice. Premi ancora Recupera per confermare.');}}
  if(!N.uid||!conn)return say2('Sei senza linea: riprova tra poco.');
  say2('Cerco il tuo giocatore…');
  try{const v=(await ref('rec/'+c).get()).val();if(!v||!svImport(v.d))return say2('Codice non trovato: controlla di averlo scritto bene.');
    LS.setItem('spells_from',c.slice(0,4)+'…');
    let mio=false;try{await ref('rec/'+c).set({uid:N.uid,d:v.d});mio=true;}catch(_){}if(mio)LS.setItem('spells_rec',c);else LS.removeItem('spells_rec'); // il codice resta lo stesso
    LS.removeItem('spells_reg');say2('Trovato! Riavvio…');await LS.flush();setTimeout(()=>location.reload(),700);
  }catch(_){say2('Non riesco a collegarmi. Riprova.');}
}
document.addEventListener('click',ev=>{
  const t=ev.target;if(!t.closest)return;const h=(q,f)=>{const e=t.closest(q);if(!e||e.disabled)return false;ev.stopImmediatePropagation();ev.preventDefault();SFX.tap();f(e);return true;};
  h('#oOpen',()=>onlineMenu())||h('#imCod',()=>{SFX.tap();imCodice();})||h('#bImp',()=>{if(!hasProfile())return;if(R0||KN)return toast('Prima chiudi la stanza con la X.');SFX.tap();saveMenu();})||h('#imI',()=>{SFX.back();saveMenu();})||h('#imPri',()=>{SFX.tap();window.open('privacy.html','_blank','noopener');})||h('#imNo',()=>{SFX.tap();toast('Per spegnerle vai nelle impostazioni del telefono, alla voce Notifiche.');})||h('#svCalmo2',()=>{SFX.tap();setCalmo(!REDUCED);LS.setItem('spells_calmo',REDUCED?'1':'0');saveMenu();})||h('#imEl',()=>elChiedi(1))||h('#elA',()=>elChiedi(2))||h('#elB',elFai)||h('#elF',()=>location.reload())||h('#tPun',torVia)||h('#tAbb',()=>{clearTour();const g=loadSave();if(g&&g.tourGame)clearSave();tourSetup();})||h('[data-ocl]',e=>clApri(e.dataset.ocl))||h('#oVoglio',()=>msgScreen('mazzo'))||h('#oScrivi',()=>msgScreen())||h('[data-msk]',e=>{const v=$('#msX').value;msgScreen(e.dataset.msk);if(v.trim()&&v!==MSK.mazzo)$('#msX').value=v;})||h('#msGo',msgSend)||h('[data-opl]',e=>{const u=e.dataset.opl;if(e.closest('#ochi'))unsheet();plAsk(u);})||h('#oPl',plList)||h('#oShare',share)||h('#oLink',()=>copy(passa(),'Link copiato: ora incollalo al tuo amico!'))||h('#nfGo',ntfAttiva)||h('#oNtf',ntfChiedi)||h('[data-omr]',()=>{$('#omsg').remove();msgScreen();})||h('[data-ox]',e=>{if(e.dataset.oml)letto();e.closest('.osheet').remove();})||h('[data-ow]',e=>{chW[e.dataset.ow]=1;unsheet();toast('Va bene: ti avviso appena si libera.');})||h('[data-osf]',e=>{e.disabled=true;challenge(e.dataset.osf,!!e.dataset.am);})||h('[data-osa]',e=>chAns($('#osfida').dataset.c,e.dataset.osa==='1'))||h('#oFind',findRooms)||h('#oNew',()=>sheet('ochi',`<h2>Che partita vuoi?</h2><p>Chi entra nella stanza lo vede prima.</p><button class="big" data-onw="0" type="button">Stanza a punti</button><button class="big ami" data-onw="1" type="button">Stanza amichevole</button><button class="big" data-ox="1" type="button" style="margin-top:8px;opacity:.85">Annulla</button>`))||h('[data-onw]',e=>{e.disabled=true;const am=e.dataset.onw==='1';unsheet();createRoom('',am);})||h('#cdGo',codUsa)||h('#oPrivT',setPriv)||h('[data-osi]',e=>answer(e.dataset.osi,true))||h('[data-ono]',e=>answer(e.dataset.ono,false))||h('#oKx',()=>{knockStop();onlineMenu();})||h('[data-oj]',e=>{e.disabled=true;joinRoom(e.dataset.oj);})||h('#oAskGo',e=>joinRoom(e.dataset.c))||h('#oBackR',()=>joinRoom(LS.getItem('spells_room')))||h('#oMenu',()=>startMenu())
  ||h('#oWa',()=>window.open('https://wa.me/?text='+encodeURIComponent(invite(R0.c)),'_blank'))||h('#oCp',()=>copy(invite(R0.c),'Invito copiato!'))||h('#oNat',e=>{SFX.tap();rivedi(e);})||h('#oIns',()=>{SFX.confirm();instVai();})||h('#rcCopy',()=>copy(recShow(recCode()),'Codice copiato!'))||h('#rcGo',recover)||h('#giSi',()=>{SFX.tap();giaCodice();})||h('#giNo',()=>{SFX.tap();gia=nuovoG=1;profileScreen(false);})||h('#giScrivi',()=>{SFX.tap();giaPosta();})||h('#giPosta',()=>{SFX.tap();giaPosta();})||h('#giCod',()=>{SFX.tap();giaCodice();})||h('#giUsa',e=>{SFX.confirm();giaCodice(e.dataset.c);recover();})||h('#giOk',()=>{SFX.confirm();startMenu();})||h('#giInd',()=>{SFX.tap();giaChiedi();})
  ||h('#oLeave',leaveRoom)||h('#oQuit',()=>{$('#xconf').remove();leaveRoom();})||h('#oOut',()=>{$('#xconf').remove();startMenu();})
  ||h('#oRe',e=>{e.disabled=true;$('#oReT').textContent='Aspetto '+G.players[1].name+'…';send(R0,R0.L,{k:'re'});});
},true);
const css=document.createElement('style');css.textContent=`
#ntoast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,80px);opacity:0;transition:.3s;z-index:90;background:#2a1f55;border:1px solid #e9c46a;color:#ffe9b0;border-radius:14px;padding:12px 18px;font-size:15px;max-width:86%;text-align:center;pointer-events:none}
#ntoast.on{transform:translate(-50%,0);opacity:1}
.osheet,#osfida{position:fixed;inset:0;z-index:95;background:rgba(6,3,16,.78);display:flex;align-items:center;justify-content:center;padding:20px}.osheet>div,#osfida>div{width:100%;max-width:360px;box-sizing:border-box;text-align:center;background:linear-gradient(#33246b,#1a1138);border:2px solid #ffd166;border-radius:18px;padding:20px;box-shadow:0 0 40px rgba(255,200,80,.4);color:#f1e3b8}#ontf ol{text-align:left;padding-left:22px;margin:10px 0 14px;line-height:1.45}#ontf li{margin:0 0 7px}#ontf li b{color:#ffe08a}#omsg>div,#ontf>div{max-height:84vh;overflow-y:auto}#omsg .ms{margin:10px 0 14px}#ochi .av,#osfida .av,.ochw .av{display:block;width:92px;height:92px;margin:0 auto 10px;font-size:34px;border-radius:50%;background-size:cover;border:2px solid #e9c46a}
.osheet h2,#osfida h2{color:#ffe08a;font:700 22px Cinzel,Georgia,serif;margin:0 0 6px}.osheet{z-index:92}#osfida{z-index:96}#olist>div,#ocl>div,#onov>div{max-height:84vh;max-height:88dvh;overflow-y:auto}#ocl{z-index:91}#ocl>div{padding:18px 12px}
#manut{position:fixed;inset:0;z-index:190;background:radial-gradient(120% 75% at 50% 42%,#2a1d58,#0e0822);display:flex;align-items:center;justify-content:center;text-align:center;color:#f1e3b8;padding:24px;font-size:17px;line-height:1.5}#manut img{width:min(64vw,280px)}#manut h2{color:#ffe08a;font:700 23px Cinzel,Georgia,serif;margin:26px 0 8px}.nstar{width:64px;height:64px;fill:#ffd166;filter:drop-shadow(0 0 12px rgba(255,209,102,.7))}
.osheet .big.ami,#modal .big.ami{margin-top:8px;background:rgba(255,255,255,.06);color:#ffe9a8;border:1.5px solid #e9c46a;box-shadow:none;text-shadow:none}.tam{color:#9fd8ff;font-weight:600}.tpu{color:#ffe08a;font-weight:600}
.nvb{text-align:left;margin:0 0 10px;padding:11px 13px;border-radius:14px;background:#150f30;border:1px solid #a68232}.nvb>b{display:flex;align-items:center;gap:8px;color:#ffe08a;font-size:17px}.nvb .i{width:20px;height:20px;margin:0;flex:none}#onov .nvb p,#rgT p{margin:5px 0 0;font-size:15px;line-height:1.4}.nvb ul{margin:7px 0 0;padding-left:19px;font-size:15px;line-height:1.4}.nvb li{margin:4px 0}.clavv{margin:8px 0;padding:8px 10px;border-radius:11px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.4);color:#ffe9a8!important;font-size:14px;line-height:1.35;text-align:center}#modal .clavv{position:relative;z-index:1}.clreg{text-align:left;margin:0 0 12px;font-size:14px}.clreg summary{color:#ffe08a;font-weight:700;text-align:center;padding:9px;cursor:pointer}.clreg ul{margin:4px 0 0;padding-left:20px}.clreg li{margin:0 0 7px;line-height:1.4}
.cup{flex:none;width:42px;height:42px;display:block;font-style:normal}.cup svg{width:100%;height:100%;display:block;overflow:visible}.inmenu #bMe{top:3px;margin-left:12px;margin-right:6px}#bMe .mlab{position:absolute;left:50%;bottom:-12px;transform:translateX(-50%);padding:2px 7px 3px;border-radius:9px;background:#ffe08a;color:#201400;font:700 12px/1.1 system-ui,-apple-system,sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.5)}#bMe .cup{position:absolute;left:-12px;top:-11px;width:36px;height:36px;transform:rotate(-16deg);pointer-events:none}.mecard{position:relative}.mecard .cup{width:84px;height:84px;margin:-4px 0 -40px -62px;transform:rotate(-16deg);position:relative;z-index:1}.mecard small{color:#d8ccaa;font-size:15px}.clr .cup{margin:-3px -8px -3px -4px}.opl .cup{position:absolute;right:0;top:38px;width:42px;height:42px}.opl.cr .cup{top:43px}
body:has(#giOk) #ntoast{visibility:hidden}#ocl h2{margin-bottom:20px}#giScrivi svg{width:20px;height:20px;vertical-align:-4px;margin-right:9px}.gilet{width:100%;display:flex;align-items:center;gap:11px;margin:2px 0 14px;padding:11px 14px;min-height:50px;border-radius:14px;border:1.5px solid #e9c46a;background:rgba(20,10,50,.6);color:#ffe9b0;font:700 16px/1.25 system-ui,-apple-system,sans-serif;text-align:left;cursor:pointer}.gilet svg{flex:none;width:28px;height:28px}.gilet span{flex:1}.gilet i{flex:none;min-width:26px;height:26px;border-radius:13px;background:#e0342b;color:#fff;font:800 15px/26px system-ui;text-align:center}.gilet.nuova{background:#ffe08a;color:#201400;animation:giL 1.4s ease-in-out infinite}@keyframes giL{50%{box-shadow:0 0 0 4px rgba(255,224,138,.35),0 0 20px rgba(255,214,110,.7)}}.gibox{margin-top:12px;padding:13px 14px;border-radius:14px;border:1.5px solid #e9c46a;background:rgba(20,10,50,.6);display:flex;flex-direction:column;gap:5px;text-align:left}.gibox b{color:#ffe08a;font-size:17px}.gibox span{font-size:17px;line-height:1.35;color:#fff}.gibox small{font-size:14px;line-height:1.35;color:#d9cff5}.ins{background:#2a1a55!important;color:#ffe9b0!important;border:1px solid #e9c46a!important}.ins svg{width:20px;height:20px;vertical-align:-4px;margin-right:9px}.mia{display:flex;align-items:baseline;gap:8px;margin:0!important;padding:8px 2px;border-bottom:1px solid rgba(233,196,106,.2);font-size:13px;text-align:left}.mia span{flex:none;color:#c9bb93;width:88px}.mia b{flex:1;font-size:14px}.mia i{font-weight:400}.mia em{flex:none;font-style:normal;color:#ffe08a}.ccnt{display:flex;align-items:center;justify-content:center;gap:10px;margin:10px 0 0}.ccnt[hidden]{display:none}.ccnt b{font:800 26px/1 system-ui,sans-serif;color:#201400;background:linear-gradient(#ffe08a,#c9973a);border-radius:12px;padding:8px 13px}.ccnt span{text-align:left;font-size:14px;line-height:1.25;max-width:170px}.ccnt.z b{background:#4a4070;color:#d8ccf0}.opl small.rst,.clr small.rst{color:#ffe08a;opacity:1}.opl small.rst.z,.clr small.rst.z{color:#a79cc4}.opl small.rst{margin-top:3px;font-size:11px;letter-spacing:-.01em;white-space:nowrap}small.rst b{display:inline!important;font:inherit!important;font-weight:800!important;color:inherit!important}.clr small.rst{white-space:nowrap}.crp{display:inline-block;vertical-align:2px;font:700 10px/1 system-ui,sans-serif;font-style:normal;color:#241700;background:linear-gradient(#ffe08a,#c9973a);border-radius:7px;padding:3px 6px;white-space:nowrap}.osheet .mx+h2{padding-left:46px}.osheet .mx+.nstar{margin-left:46px}.clr{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 6px;padding:7px 10px 7px 6px;border-radius:13px;border:1px solid rgba(233,196,106,.28);background:rgba(0,0,0,.28);color:#f1e3b8;text-align:left;box-shadow:none;opacity:1!important}.clr.io{border-color:#ffe08a;background:rgba(255,209,102,.16)}
.clp{flex:none;width:30px;height:30px;line-height:30px;text-align:center;font:700 16px/30px Cinzel,Georgia,serif;border-radius:50%;color:#d9caa0}.m1 .clp{background:linear-gradient(#fff0b0,#d99a1e);color:#2a1a00}.m2 .clp{background:linear-gradient(#fff,#9aa3b5);color:#1b2130}.m3 .clp{background:linear-gradient(#f3c49a,#a55f2b);color:#2a1200}
.clr .av{width:40px;height:40px;flex:none;border-radius:50%;background-size:cover;background-position:center}.cln{flex:1;min-width:0}.cln b{display:block;font-size:16px;line-height:1.15;overflow-wrap:anywhere}.clr small{display:block;font-size:12px;color:#c9bb93}.clv{flex:none;text-align:right;font-size:13px}.clv b{font-size:19px;color:#ffe08a}
.ogrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:8px 0 12px}.opl{min-width:0;background:#150f30;border:1px solid #a68232;border-radius:14px;padding:10px 4px 8px;text-align:center;color:#f1e3b8;font:inherit}.opl .av{display:block;width:64px;height:64px;margin:0 auto 7px;border-radius:50%;background-size:cover;border:3px solid #3cc47a;font-size:24px;box-sizing:border-box}.opl b{display:block;font-size:13px;line-height:1.15;color:#ffe08a;overflow-wrap:anywhere}.opl small{display:block;font-size:12px;color:#8fe3b4;margin-top:1px}.opl.s1 .av,.opl.s2 .av{border-color:#e08a3c;filter:saturate(.5)}.opl.s1 small,.opl.s2 small{color:#ffb67a}.opl.s3{border-color:#4a4070}.opl.s3 .av{border-color:#77709a;filter:grayscale(.85) brightness(.75)}.opl.s3 b{color:#c9c0dc}.opl.s3 small{color:#9d95b8}.ogt{display:flex;align-items:center;gap:7px;font-weight:600;color:#b7b0cc!important;margin:12px 0 4px!important;text-align:left}.ogt::before{content:'';width:10px;height:10px;border-radius:50%;background:#77709a}.ogt.on{color:#8fe3b4!important}.ogt.on::before{background:#3cc47a}.ogt.cr{color:#ffe08a!important}.ogt.cr::before{background:#ffd166}.opl{position:relative}.opl.cr{border:2px solid #ffd166;background:linear-gradient(#33246b,#1a1138)}.opl.mago .av{border-color:#ffd166}.opl.mago small{color:#ffe08a}.crb{position:absolute;left:50%;top:-9px;transform:translateX(-50%);font:700 11px/1 system-ui,sans-serif;font-style:normal;color:#241700;background:linear-gradient(#ffe08a,#c9973a);border-radius:8px;padding:4px 8px}.ogrid .opl.cr{margin-top:8px;padding-top:15px}#ochi .crn,#osfida .crn,.ochw .crn{display:inline-block;font-weight:700;font-size:13px;color:#241700;background:linear-gradient(#ffe08a,#c9973a);border-radius:9px;padding:4px 12px;margin:0 0 8px}.oroom .crs{display:block;color:#ffe08a}
.oinv{background:#150f30;border:1px solid #a68232;border-radius:14px;padding:12px;margin:12px 0 16px}.oinv b{display:block;color:#ffe08a;font-size:16px}.oinv span{display:block;font-size:13px;color:#d8ccaa;margin:2px 0 10px}.oinv .pbtns{margin:0}
.omazzo{background:#fff;border-radius:14px;padding:8px 12px 14px;margin:0 0 12px;text-align:center;border:2px solid #e9c46a}.omazzo img{display:block;width:100%;height:auto}.omazzo b{display:block;color:#2a1a52;font-size:19px;line-height:1.2;margin:6px 0 2px}.omazzo span{display:block;text-wrap:balance;color:#4a4060;font-size:14px;margin:0 0 10px}
body:not(.inmenu) #bImp{display:none}#bImp svg{margin:0}@media(max-width:379px){.inmenu header .ttl img{max-width:62px}.inmenu .hbtns{gap:3px!important}.inmenu .hbtns .ic{padding:5px 6px!important;min-width:36px}.inmenu #ora{display:none!important}}@media(max-width:345px){.inmenu header .ttl img{max-width:50px}.inmenu .hbtns .ic{padding:4px!important;min-width:33px;width:33px}}#oScrivi{position:relative}#modal .ims{display:grid;gap:8px;margin:16px 0 0;padding:0;max-width:none;width:100%}#modal .imr{display:flex;align-items:center;gap:13px;width:100%;text-align:left;padding:11px 13px;min-height:58px;border-radius:14px;border:1px solid #a68232;background:#150f30;color:#f1e3b8;font:inherit}.imr>svg{width:25px;height:25px;flex:none;margin:0;color:#ffe08a}.imr span{min-width:0}.imr b{display:block;color:#ffe08a;font-size:17px;line-height:1.25}.imr small{display:block;font-size:14px;line-height:1.35;color:#d8ccaa}#modal .imx{border-color:#a4483f;margin-top:8px}.imx b,.imx>svg{color:#ffb3a8!important}.osheet .elx{margin-top:10px;background:none;border:1px solid #c0564b;color:#ffb3a8;box-shadow:none;text-shadow:none}.ell{text-align:left;margin:6px 0 14px;padding-left:22px;line-height:1.5}
.ms{border-radius:14px;padding:9px 12px;margin:8px 0;font-size:15px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;color:#f1e3b8}.ms small{display:block;font-size:12px;color:#cbbf9d;margin-bottom:2px}.ms.mg{background:#40317c;margin-left:28px}.ms.mt{background:#17402f;border:1px solid #3cc47a;margin-right:28px}
#modal .mwait{border:1px dashed #a68232;border-radius:14px;padding:12px;font-size:15px;line-height:1.4;color:#d8ccaa}.mwait b{color:#ffe08a}
#msX{width:100%;box-sizing:border-box;font:16px/1.4 system-ui,sans-serif;border-radius:12px;border:1px solid #a68232;background:#0c0819;color:#fff;padding:12px;margin:10px 0 6px;resize:vertical;user-select:text;-webkit-user-select:text}
#oMz[hidden],#msW[hidden],.nbad[hidden]{display:none!important}
.ochw{text-align:center;margin:10px 0}.ochw b{display:block;margin-bottom:7px;color:#ffe08a;font-size:18px}
#netbar{position:fixed;left:0;right:0;top:0;z-index:60;background:#8a2f1c;color:#fff;text-align:center;padding:8px 12px;font-size:14px}
#nblock{position:fixed;inset:0;z-index:200;background:#0b0716;display:flex;align-items:center;justify-content:center;text-align:center;color:#f1e3b8;padding:24px}
#nblock .i{width:56px;height:56px;color:#ffe08a;margin:0}#nblock h2{color:#ffe08a;font-size:26px}
.ncode{display:block;text-align:center;font:700 34px/1.3 Cinzel,Georgia,serif;letter-spacing:.06em;color:#ffe08a;background:#120c2a;border:2px dashed #a68232;border-radius:14px;padding:12px;margin:8px 0 14px;user-select:all;-webkit-user-select:all}
.ncode.corto{white-space:nowrap;letter-spacing:.02em;flex:1;font-size:18px;margin:0;padding:8px}
#modal .nwait,.nwait{animation:pkglow2 1.2s ease-in-out infinite alternate;color:#ffe08a!important;font-size:16px!important}@keyframes pkglow2{to{opacity:.4}}
.oroom{display:flex;align-items:center;gap:12px;background:#150f30;border:1px solid #a68232;border-radius:14px;padding:10px 12px;margin:8px 0}.oroom .av,.oons .av{width:46px;height:46px;flex:none;font-size:18px}.oroom>div:nth-child(2){flex:1;min-width:0}.oroom b{display:block;color:#ffe08a;font-size:17px;overflow:hidden;text-overflow:ellipsis}.oroom small{color:#cbbf9d}.ovuoto{text-align:center;padding:14px;border:1px dashed #6b5a2a;border-radius:14px}
.oroom small .i{width:13px;height:13px;vertical-align:-2px}.okn{border-color:#ffe08a;box-shadow:0 0 16px rgba(255,214,110,.35);flex-wrap:wrap}.okn .cdb.si{background:#1f7a46;border-color:#3cc47a}
.opt{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#150f30;border:1px solid #a68232;border-radius:14px;padding:12px;color:#f1e3b8;margin:10px 0 14px}.opt .i{width:26px;height:26px;margin:0;color:#ffe08a;flex:none}.opt span{flex:1}.opt b,.opt small{display:block}.opt b{font-size:16px}.opt small{color:#cbbf9d;font-size:13px}
.opt>i{flex:none;width:50px;height:28px;border-radius:14px;background:#3a2d66;position:relative;transition:.2s}.opt>i::after{content:'';position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}.opt.on>i{background:#2f9d5d}.opt.on>i::after{left:25px}
#modal ul{margin:4px 0 14px;padding-left:20px;color:#d8ccaa;font-size:14px;line-height:1.45}#modal li{margin:0 0 6px}#modal li b{color:#ffe08a}.ohow{margin:12px 0}.ohow summary{color:#ffe08a;padding:10px 0;font-size:15px}#oRT{margin-top:14px}
.oons{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 8px}.oons div{flex:none}.oons>div{width:62px;text-align:center}.oons .av{margin:0 auto 4px}.oons span{display:block;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#oOpen:disabled,#oRe:disabled{opacity:.45}#modal .hint a{color:#ffe08a}`;document.head.appendChild(css);
if(ntfOk)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='messaggi'&&msNew()&&!R0&&!KN&&ui.menu){msgPop.t=0;msgPop();}});
if(PK)try{history.replaceState(null,'',location.pathname);}catch(_){}
/* torno in linea o riapro il gioco: se dopo 3 secondi non sono ricollegato, riprovo subito invece di aspettare */
let ricT=0;const ricollega=()=>{clearTimeout(ricT);ricT=setTimeout(()=>{if(!conn&&!document.hidden&&navigator.onLine!==false){db.goOffline();db.goOnline();}},3000);};
addEventListener('online',ricollega);document.addEventListener('visibilitychange',()=>{if(!document.hidden)ricollega();});
document.addEventListener('visibilitychange',()=>{onKey='';meOnline();if(!document.hidden){elT=0;}});
if($('[data-resume]')&&!loadSave())startMenu(); // partita rimasta ferma più di 5 minuti
// il menu può essere già sullo schermo quando questo file si carica
if($('#mAnch')&&!$('#oOpen'))startMenu();else if($('#pSave')&&(ui.pedit||!hasProfile()))profileScreen(ui.pedit);
})();
