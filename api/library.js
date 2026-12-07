// V9: existing Vercel environment variables are unchanged.
const allowed={libSrch:['region','pageNo','pageSize'],srchBooks:['title','keyword','isbn13','pageNo','pageSize'],bookExist:['libCode','isbn13'],srchDtlList:['isbn13','loaninfoYN'],itemSrch:['type','libCode','isbn13','pageNo','pageSize']};
module.exports=async function handler(req,res){
 const origin=req.headers.origin, permitted=process.env.ALLOWED_ORIGIN;
 if(permitted&&origin===permitted){res.setHeader('Access-Control-Allow-Origin',permitted);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');}
 res.setHeader('Cache-Control','no-store');
 if(req.method==='OPTIONS')return res.status(204).end();
 if(req.method!=='GET')return res.status(405).json({error:'GET only'});
 if(permitted&&origin&&origin!==permitted)return res.status(403).json({error:'허용되지 않은 출처'});
 const op=String(req.query.op||'');if(!Object.hasOwn(allowed,op))return res.status(400).json({error:'지원하지 않는 조회'});
 const key=process.env.DATA4LIBRARY_API_KEY;if(!key)return res.status(503).json({error:'서버 API 키 설정 필요'});
 const u=new URL('https://data4library.kr/api/'+op);u.searchParams.set('authKey',key);u.searchParams.set('format','json');
 for(const k of allowed[op]){let v=req.query[k];if(v==null)continue;if(typeof v!=='string'||v.length>250)return res.status(400).json({error:'잘못된 요청값'});if(k==='pageSize'&&(!/^\d+$/.test(v)||+v<1||+v>100))return res.status(400).json({error:'pageSize 범위 오류'});if(k==='isbn13'&&!/^\d{13}$/.test(v))return res.status(400).json({error:'ISBN 오류'});u.searchParams.set(k,v);}
 if(['itemSrch','bookExist'].includes(op)&&(!/^\d{1,12}$/.test(u.searchParams.get('libCode')||'')||!/^\d{13}$/.test(u.searchParams.get('isbn13')||'')))return res.status(400).json({error:'도서관 코드와 ISBN 필요'});
 if(op==='itemSrch')u.searchParams.set('type','ALL');
 const deadline=Date.now()+12500;let last={status:502,error:'정보나루 연결 오류'};
 for(let attempt=0;attempt<2;attempt++){
  const remaining=deadline-Date.now();if(remaining<500)break;
  try{
   const r=await fetch(u,{signal:AbortSignal.timeout(Math.min(attempt===0?8000:remaining,remaining))});
   if(r.ok){try{const j=await r.json();return res.status(200).json(j)}catch{last={status:502,error:'정보나루 응답 형식 오류'};}}
   else if(r.status===429){return res.status(429).json({error:'정보나루 요청 한도 또는 호출 빈도 제한 · 잠시 후 재조회'});}
   else if([401,403].includes(r.status)){return res.status(502).json({error:'정보나루 인증 또는 조회 권한 오류 ('+r.status+')'});}
   else if(r.status>=500){last={status:502,error:'정보나루 서버 응답 오류 ('+r.status+') · 잠시 후 재조회'};}
   else{return res.status(502).json({error:'정보나루 조회 요청 거절 ('+r.status+')'});}
  }catch(e){last=e.name==='TimeoutError'||e.name==='AbortError'?{status:504,error:'정보나루 응답 시간 초과 · 잠시 후 재조회'}:{status:502,error:'정보나루 연결 오류 · 잠시 후 재조회'};}
  if(attempt===0&&deadline-Date.now()>800)await new Promise(r=>setTimeout(r,350));
 }
 console.warn('Data4Library lookup failed',op,last.status);return res.status(last.status).json({error:last.error});
};
