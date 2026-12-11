// سيرفر عين ستوديو: ينزل فيديو اليوتيوب بحاسبتك ويرسله للموقع
const http=require('http'),{spawn}=require('child_process'),PORT=process.env.PORT||8790;
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Private-Network':'true','Access-Control-Expose-Headers':'Content-Length'};
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end()}
  if(u.pathname==='/ping'){res.writeHead(200,{...cors,'Content-Type':'application/json'});return res.end('{"ok":true}')}
  if(u.pathname==='/yt'){
    const link=u.searchParams.get('url')||'';
    if(!/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(link)){res.writeHead(400,cors);return res.end('bad url')}
    const audio=u.searchParams.get('audio')==='1';
    const fmt=audio?'ba[ext=m4a]/ba':'b[ext=mp4][height<=720]/b[height<=720]/b';
    console.log((audio?'صوت':'فيديو')+': '+link);
    const p=spawn('yt-dlp',['-f',fmt,'--no-playlist','-o','-',link]);
    res.writeHead(200,{...cors,'Content-Type':audio?'audio/mp4':'video/mp4'});
    p.stdout.pipe(res);p.stderr.on('data',d=>process.stderr.write(d));
    p.on('error',()=>{console.log('yt-dlp مو منصب');res.end()});
    req.on('close',()=>p.kill());return;
  }
  res.writeHead(404,cors);res.end();
}).listen(PORT,()=>console.log('سيرفر عين ستوديو شغال على المنفذ '+PORT));
