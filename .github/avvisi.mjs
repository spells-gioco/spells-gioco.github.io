// Controlla se nel gestionale di Spells ci sono messaggi nuovi e manda l'avviso al telefono del gestore.
// Non legge i messaggi: dal database vede solo quanti sono e a che ora.
import {webcrypto as wc} from 'node:crypto';
import webpush from 'web-push';
const DB=process.env.DB||'https://spells-gioco-default-rtdb.europe-west1.firebasedatabase.app/avvisi.json';
const un=s=>Buffer.from(s,'base64url'),EC={name:'ECDH',namedCurve:'P-256'};
const key=(process.env.CHIAVE||'').trim();
if(!key){console.log('Manca AVVISI_CHIAVE: avvisi non ancora attivi.');process.exit(0);}
const [pub,d]=key.split('.');
const r=await fetch(DB);if(!r.ok){console.log('Avvisi non ancora disponibili: '+r.status);process.exit(0);}
const v=await r.json();if(!v||!v.sub){console.log('Nessun telefono da avvisare.');process.exit(0);}
if(v.pub!==pub){console.log('::error::La chiave su GitHub non è quella del gestionale: rifalla.');process.exit(1);}
const da=Date.parse(process.env.ULTIMO||'')||Date.now()-15*60000; // ultima volta che ho controllato
const n=Math.max(0,(v.tot||0)-(v.letti||0)),nuovo=n>0&&(v.t||0)>=da,prova=process.env.PROVA==='true'||(v.prova||0)>=da;
console.log(JSON.stringify({da:new Date(da).toISOString(),n,nuovo,prova}));
const gio=Object.values(v.pg||{}).filter(p=>p&&p.s&&(p.r||0)>=da&&(p.r||0)>(p.l||0)).slice(0,200); // giocatori a cui il team ha risposto
console.log('Giocatori da avvisare: '+gio.length);
if(!nuovo&&!prova&&!gio.length)process.exit(0);
const msg=nuovo?{t:'Spells',b:n===1?'Hai un nuovo messaggio da un giocatore.':`Hai ${n} messaggi da leggere.`,n}:{t:'Spells',b:'Avviso di prova: funziona!',n:n||1};
const x=b=>b.toString('base64url'),P=un(pub),priv=await wc.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:x(P.subarray(1,33)),y:x(P.subarray(33)),d},EC,false,['deriveBits']);
webpush.setVapidDetails('https://spells-gioco.github.io/',pub,d);
const BUONI=/(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
let male=0;
async function manda(c,msg){
  try{
    const [e,iv,t]=c.split('.'),bits=await wc.subtle.deriveBits({name:'ECDH',public:await wc.subtle.importKey('raw',un(e),EC,false,[])},priv,256);
    const a=await wc.subtle.importKey('raw',await wc.subtle.digest('SHA-256',bits),'AES-GCM',false,['decrypt']);
    const s=JSON.parse(new TextDecoder().decode(await wc.subtle.decrypt({name:'AES-GCM',iv:un(iv)},a,un(t))));
    if(!process.env.DB&&!BUONI.test(new URL(s.endpoint).hostname))throw new Error('indirizzo non valido');
    const q=await webpush.sendNotification(s,JSON.stringify(msg),{TTL:86400,urgency:'high'});console.log('Avviso mandato a '+new URL(s.endpoint).host+': '+q.statusCode);
  }catch(e){male++;console.log('::warning::Avviso non riuscito: '+(e.statusCode||e.message));}
}
if(nuovo||prova)for(const c of Object.values(v.sub))await manda(c,msg);
const falliti=male;
for(const p of gio)await manda(p.s,{t:'Spells',b:'Il team di Spells ti ha risposto.',n:1,u:'gioco'});
process.exit(falliti&&falliti===Object.keys(v.sub).length?1:0);
