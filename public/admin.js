const $=s=>document.querySelector(s),ST=['Mới','Đang tư vấn','Đã báo giá','Chốt','Lưu trữ'];let D;
const api=(p,b)=>fetch('/api/'+p,b&&{method:'POST',body:JSON.stringify(b)});
const show=()=>$('#json').value=JSON.stringify(D[$('#key').value],null,2);
async function load(){const r=await api('admin/leads');if(!r.ok)return;const leads=await r.json();D={...await(await fetch('/seed.json')).json(),...await(await api('content')).json()};$('#login').hidden=true;$('#panel').hidden=false;
$('#stat').textContent=`${D.projects.length} dự án, ${D.plans.length} gói, ${D.posts.length} bài viết, ${leads.filter(l=>l.status===ST[0]).length} yêu cầu mới`;
$('#leads').replaceChildren(...leads.map(l=>{const tr=document.createElement('tr'),td=tr.insertCell();td.textContent=`${l.name} | ${l.contact} | ${l.pick} | ${l.note}`;const s=document.createElement('select');ST.forEach(x=>s.add(new Option(x,x,false,x===l.status)));const n=document.createElement('input');n.value=l.memo;n.placeholder='Ghi chú nội bộ';s.onchange=n.onchange=()=>api('admin/lead',{id:l.id,status:s.value,memo:n.value});tr.insertCell().append(s,n);return tr}));show()}
$('#login').onsubmit=async e=>{e.preventDefault();const r=await api('login',{password:$('#pw').value});$('#msg').textContent=r.ok?'':(await r.json()).error;load()};
$('#key').onchange=show;
$('#save').onclick=async()=>{try{const k=$('#key').value,v=JSON.parse($('#json').value),r=await api('admin/content',{key:k,value:v});if(r.ok)D[k]=v;$('#msg').textContent=r.ok?'Đã lưu':'Lưu thất bại'}catch{$('#msg').textContent='JSON sai cú pháp'}};
load();
