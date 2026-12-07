// Optional Vercel server API. Set DATA4LIBRARY_API_KEY in Vercel environment variables.
// For GitHub Pages frontend set ALLOWED_ORIGIN to its origin (e.g. https://username.github.io).
const allowed={libSrch:['region','pageNo','pageSize'],srchBooks:['title','keyword','isbn13','pageNo','pageSize'],bookExist:['libCode','isbn13'],srchDtlList:['isbn13','loaninfoYN']};
module.exports=async function handler(req,res){
 const origin=req.headers.origin, permitted=process.env.ALLOWED_ORIGIN;
 if(permitted&&origin===permitted){res.setHeader('Access-Control-Allow-Origin',permitted);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');}
 if(req.method==='OPTIONS')return res.status(204).end();
 if(req.method!=='GET')return res.status(405).json({error:'GET only'});
 if(permitted&&origin&&origin!==permitted)return res.status(403).json({error:'허용되지 않은 출처'});
 const op=String(req.query.op||'');if(!Object.hasOwn(allowed,op))return res.status(400).json({error:'지원하지 않는 조회'});
 const key=process.env.DATA4LIBRARY_API_KEY;if(!key)return res.status(503).json({error:'서버 API 키 설정 필요'});
 const u=new URL('https://data4library.kr/api/'+op);u.searchParams.set('authKey',key);u.searchParams.set('format','json');
 for(const k of allowed[op]){let v=req.query[k];if(v==null)continue;if(typeof v!=='string'||v.length>250)return res.status(400).json({error:'잘못된 요청값'});if(k==='pageSize'&&(!/^\d+$/.test(v)||+v<1||+v>100))return res.status(400).json({error:'pageSize 범위 오류'});if(k==='isbn13'&&!/^\d{13}$/.test(v))return res.status(400).json({error:'ISBN 오류'});u.searchParams.set(k,v);}
 try{const r=await fetch(u,{signal:AbortSignal.timeout(12000)});if(!r.ok)return res.status(502).json({error:'정보나루 응답 오류'});const j=await r.json();res.setHeader('Cache-Control','no-store');return res.status(200).json(j)}catch{return res.status(502).json({error:'정보나루 연결 오류'})}
};
