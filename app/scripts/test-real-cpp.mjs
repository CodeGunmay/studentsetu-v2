// REAL C++ server check: runs the real-mode API layer against YOUR running C++ server
// (not the fake one). Start server.bat with a fresh studentsetu.txt, then: npm run test:real
// Includes: the 42 core checks + Team Up switched off (no /api/teams calls in real mode).
process.env.VITE_USE_MOCK='false'; process.env.VITE_API_BASE=process.env.SETU_API_URL||'http://localhost:8080';
const mem={}; globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}};
const teamCalls=[]; const realFetch=globalThis.fetch; globalThis.fetch=(u,o)=>{ if(String(u).includes('/api/teams')||String(u).includes('/api/me/teams')) teamCalls.push(String(u)); return realFetch(u,o); };
const { default: api } = await import('../src/api/index.js');
let pass=0, fail=0;
const ok=(n,c,x)=>{ if(c){pass++;console.log('PASS ',n)} else {fail++;console.log('FAIL ',n, x===undefined?'':JSON.stringify(x).slice(0,400))} };
const tryit=async(f)=>{ try{ return {v:await f()} }catch(e){ return {e:e.message, status:e.status??e.details?.status} } };
const as=async(email)=>{ await api.logout().catch(()=>{}); return api.login({email,password:'123456'}); };

console.log('-- auth');
let r=await tryit(()=>api.login({email:'gunmay@geu.ac.in',password:'wrong12'})); ok('wrong password rejected with message', r.e && /wrong/i.test(r.e), r);
r=await tryit(()=>api.register({name:'Neha',email:'neha@geu.ac.in',branch:'IT',year:2,password:'secret1',teaches:['Java'],wants:['C++']})); ok('register', !r.e, r);
r=await tryit(()=>api.login({email:'neha@geu.ac.in',password:'secret1'})); ok('unverified login -> needs verify', r.e && (r.status===403), r);
r=await tryit(()=>api.verifyOtp({email:'neha@geu.ac.in',otp:'000000'})); ok('wrong OTP rejected', !!r.e, r);
r=await tryit(()=>as('gunmay@geu.ac.in')); ok('login gunmay', !r.e, r);
r=await tryit(()=>api.getMe()); ok('getMe name + verified true', r.v && r.v.name==='Gunmay' && r.v.verified===true, r.v);
console.log('   me:', JSON.stringify(r.v).slice(0,300));

console.log('-- items');
r=await tryit(()=>api.searchItems('calclator')); ok('typo search finds calculator', r.v && r.v.items?.length===1 && /calculator/i.test(r.v.items[0].title), r);
r=await tryit(()=>api.searchItems('','sell','price_asc')); 
r=await tryit(()=>api.getBrowse({mode:'sell',sort:'price_asc'})); ok('browse sell low->high', r.v && r.v.items?.map(i=>i.price).join(',')==='150,250', r.v?.items?.map(i=>[i.title,i.price]) ?? r);
r=await tryit(()=>api.getCategories()); ok('categories', r.v && (r.v.length||r.v.categories?.length), r);
r=await tryit(()=>api.getItem('1')); ok('item detail', r.v && /calculator/i.test(r.v.title||r.v.item?.title), r);
r=await tryit(()=>api.joinWaitlist('1')); ok('join free waitlist', !r.e, r); console.log('   join:', JSON.stringify(r.v||r).slice(0,200));
r=await tryit(()=>api.joinWaitlist('1')); ok('second join blocked', !!r.e, r);
const buy=await tryit(()=>api.requestItem('3')); ok('buy request on sell item', !buy.e, buy);
r=await tryit(()=>api.listItem({title:'Old notes',category:'Notes',mode:'barter',wants:['DSA notes'],wantsInReturn:'DSA notes'})); ok('list barter item', !r.e, r);
const myId=r.v?.id||r.v?.item?.id;
r=await tryit(()=>api.getMyItems()); ok('my items', r.v && JSON.stringify(r.v).includes('Old notes'), r);
r=await tryit(()=>api.requestItem('2', String(myId))); ok('barter offer with my item', !r.e, r);

console.log('-- skills');
r=await tryit(()=>api.findBarter('python')); ok('barter python -> circle Gunmay,Ishwar,Gaurav', r.v && JSON.stringify(r.v.circle||{}).includes('Ishwar') && JSON.stringify(r.v.circle||{}).includes('Gaurav'), r.v);
const circleRes=r.v; console.log('   barter:', JSON.stringify(r.v).slice(0,400));
const ids = circleRes?.circle?.memberIds || circleRes?.circle?.people?.map(p=>p.id).filter(x=>x!=='1');
r=await tryit(()=>api.sendCircleRequest(ids,'python')); ok('send circle request', !r.e, r);
r=await tryit(()=>api.searchTutors('maths',0,1000,'price_asc')); ok('tutors maths low->high', r.v && JSON.stringify(r.v).indexOf('120')<JSON.stringify(r.v).indexOf('150'), r);
const tut=r.v; const tutorId=(tut?.tutors||tut?.items||tut)[0]?.id;
r=await tryit(()=>api.requestTutor(tutorId)); ok('request tutor', !r.e, r);
r=await tryit(()=>api.addTeaching({subject:'DSA',description:'Trees and graphs',pricePerHour:90})); ok('add teaching', !r.e, r);
r=await tryit(()=>api.getMyTeaching()); ok('my teaching', r.v && JSON.stringify(r.v).includes('DSA'), r);
r=await tryit(()=>api.setFreeTime(['Mon 15:00-16:30','Wed 09:00-11:00'])); ok('set free time', !r.e, r);
r=await tryit(()=>api.getMeet('2')); ok('common time with Ishwar', r.v && JSON.stringify(r.v).includes('15:00'), r);
r=await tryit(()=>api.getTopTutors(3)); ok('top tutors', r.v && JSON.stringify(r.v).includes('Ishwar'), r);
r=await tryit(()=>api.getStudent('2')); ok('student profile, no email', r.v && r.v.name==='Ishwar' && !JSON.stringify(r.v).includes('@geu'), r);

console.log('-- activity');
r=await tryit(()=>api.getRequests()); ok('requests inbox', r.v && (r.v.received||r.v.inbox), r); 
r=await tryit(()=>api.getPendingCount()); ok('pending count = 2', r.v===2 || r.v?.count===2 || r.v?.pending===2, r);
const sent=(await api.getRequests()).sent; const tutorReq=sent.find(x=>/paid|tutor|session/i.test(JSON.stringify(x)));
r=await tryit(()=>api.cancelRequest(tutorReq?.id)); ok('cancel my own pending request', !r.e, r);

console.log('-- other users');
await tryit(()=>as('ishwar@geu.ac.in'));
r=await tryit(()=>api.getMyCircles()); ok('Ishwar sees circle waiting for him', r.v && JSON.stringify(r.v).includes('waiting'), r);
const cid=(r.v?.circles||r.v)?.[0]?.id;
r=await tryit(()=>api.answerCircle(cid,true)); ok('Ishwar says yes', !r.e, r);
const inbox=(await api.getRequests()).received; const buyReq=inbox.find(x=>JSON.stringify(x).includes('Let Us C++'));
r=await tryit(()=>api.acceptRequest(buyReq?.id)); ok('Ishwar accepts buy request', !r.e, r);
ok('accept reply: contact is the buyer (other participant), read from the real reply', r.v?.contact?.email==='gunmay@geu.ac.in' && r.v?.contact?.id===r.v?.request?.other?.id, r.v?.contact);
ok('accept reply: counts the real server does not send stay unknown', r.v?.declinedOthers===undefined && r.v?.declinedApplicants===undefined, r.v);
r=await tryit(()=>api.acceptRequest(buyReq?.id)); ok('second accept refused', !!r.e, r);
await tryit(()=>as('gaurav@geu.ac.in'));
r=await tryit(()=>api.answerCircle(cid,true)); ok('Gaurav says yes -> circle active', !r.e && JSON.stringify(r.v).includes('active'), r);
r=await tryit(()=>api.handOff('1')); ok('Gaurav hands off calculator', !r.e, r);
r=await tryit(()=>api.handOff('1')); ok('second hand-off refused', !!r.e, r);
await tryit(()=>as('gunmay@geu.ac.in'));
const acc=(await api.getRequests()).sent.find(x=>JSON.stringify(x).includes('Let Us C++'));
ok('Gunmay sees accepted with contact', acc && JSON.stringify(acc).includes('ishwar@geu.ac.in'), acc);
r=await tryit(()=>api.rateRequest(acc?.id,5)); ok('rate accepted', !r.e, r);
r=await tryit(()=>api.rateRequest(acc?.id,5)); ok('rate twice refused', !!r.e, r);
r=await tryit(()=>api.getMyCircles()); ok('circle active, emails shown', JSON.stringify(r.v).includes('active') && JSON.stringify(r.v).includes('gaurav@geu.ac.in'), r);
r=await tryit(()=>api.resetDemo()); ok('demo reset refused in real mode', !!r.e, r);
await tryit(()=>api.logout()); r=await tryit(()=>api.getMe()); ok('after logout, getMe fails', !!r.e, r);
console.log('-- Team Up switched off in real mode');
await tryit(()=>as('gunmay@geu.ac.in'));
for (const [n,f] of [['getTeams',()=>api.getTeams()],['getTeamSuggestions',()=>api.getTeamSuggestions()],['getTeam',()=>api.getTeam('1')],['getMyTeams',()=>api.getMyTeams()],['postTeam',()=>api.postTeam({type:'hackathon',title:'x',skills:['Python'],spots:1})],['applyToTeam',()=>api.applyToTeam('1')],['closeTeam',()=>api.closeTeam('1')],['updateTeamProfile',()=>api.updateTeamProfile({openToTeams:true})]]) {
  const r=await tryit(f); ok(n+' refused while switched off', !!r.e || r.v==null || (Array.isArray(r.v?.teams)&&r.v.teams.length===0), r);
}
ok('zero requests ever sent to /api/teams', teamCalls.length===0, teamCalls);
console.log(`\n${pass} passed, ${fail} failed`);
