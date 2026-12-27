@echo off
cd /d "%~dp0"
echo MT Beyin Hastanesi Duzenleyici baslatiliyor...
start "" "http://localhost:8765/editor.html"
node -e "const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith(path.sep))p=path.join(p,'index.html');fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end('Not found');return;}const ext=path.extname(p).toLowerCase();const m={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.wav':'audio/wav','.json':'application/json','.tmj':'application/json'};r.writeHead(200,{'Content-Type':m[ext]||'application/octet-stream'});r.end(d);});}).listen(8765,()=>console.log('Hazir: http://localhost:8765/editor.html'));"
pause
