const app=document.querySelector('#app'),statusLine=document.querySelector('#status');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
async function api(url,data){
  const r=await fetch('/api/'+url,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await r.json();if(!r.ok) throw Error(result.error);return result;
}
function notice(message){statusLine.textContent=message;statusLine.className='message';}
function handle(form,fn){form.onsubmit=async e=>{e.preventDefault();notice('');const btn=e.submitter;if(btn) btn.disabled=true;try{await fn(new FormData(form));}catch(e){notice(e.message);}finally{if(btn) btn.disabled=false;}};}
async function desk(){
 const ports=await api('airports'), options='<option value="">All airports</option>'+ports.map(a=>'<option value="'+esc(a.code)+'">'+esc(a.city)+' ('+esc(a.code)+')</option>').join('');
 app.innerHTML='<form class="filters"><label>From<select name="origin">'+options+'</select></label><label>To<select name="destination">'+options+'</select></label><label>Departure date (UTC)<input type="date" name="date"></label><button>Search flights</button></form><h2>Departures</h2><div id="results"></div>';
 async function list(data){const results=document.querySelector('#results');results.textContent='Searching…';const flights=await api('flights?'+new URLSearchParams(data));
 results.innerHTML=flights.map(f=>'<article><div><small>'+esc(f.number)+' · '+esc(f.leaves_at)+' UTC</small><h3>'+esc(f.origin)+' → '+esc(f.destination)+'</h3><span>'+f.available+' seats available</span></div><div><b>'+money(f.fare_cents)+'</b> &nbsp; <a class="button" href="?flight='+f.id+'">Flight details</a></div></article>').join('')||'No flights match your search.';}
 handle(app.querySelector('form'),list);await list({});
}
async function seats(id){
 const f=await api('flights/'+id);
 app.innerHTML='<h2>'+esc(f.number)+' · '+esc(f.origin)+' → '+esc(f.destination)+'</h2><p>Departs '+esc(f.leaves_at)+' · Arrives '+esc(f.arrives_at)+' UTC</p><p>'+money(f.fare_cents)+' per passenger</p>';
 if(!f.available){app.insertAdjacentText('beforeend','This departure is full.');return;}
 app.insertAdjacentHTML('beforeend','<form><div id="party"></div><div class="actions"><button type="button" id="add">Add passenger</button><button>Confirm reservation</button></div><p id="total"></p></form>');
 const party=document.querySelector('#party');
 function add(){if(party.children.length>=f.available)return;
 const options=Array.from({length:f.capacity},(_,i)=>i+1).filter(n=>!f.taken.includes(n)).map(n=>'<option>'+n+'</option>').join('');
 party.insertAdjacentHTML('beforeend','<fieldset><legend>Passenger '+(party.children.length+1)+'</legend><div class="row"><label>Full name<input required maxlength="80" name="name"></label><label>Seat<select name="seat">'+options+'</select></label></div></fieldset>');
 const fields=[...party.querySelectorAll('select')],used=fields.slice(0,-1).map(s=>s.value);const next=[...fields.at(-1).options].find(o=>!used.includes(o.value));if(next) fields.at(-1).value=next.value;
 document.querySelector('#total').textContent='Total fare '+money(f.fare_cents*party.children.length);}
 add();document.querySelector('#add').onclick=add;
 handle(app.querySelector('form'),async data=>{const names=data.getAll('name'),numbers=data.getAll('seat');const b=await api('book',{departure:f.id,passengers:names.map((name,i)=>({name,seat:Number(numbers[i])}))});app.innerHTML='<h2>Reservation confirmed</h2><p>Booking reference <b>'+esc(b.ref)+'</b></p>';});
}
async function start(){const id=new URLSearchParams(location.search).get('flight');if(id) await seats(id);else await desk();}
start().catch(e=>notice(e.message));
