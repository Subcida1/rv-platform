const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');const R=process.cwd();
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2','.jpg':'image/jpeg','.ico':'image/x-icon'};
http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);let f=path.join(R,p);if(!f.startsWith(R)){s.writeHead(403);return s.end()}
if(p.endsWith('/'))f+='index.html';else if(!path.extname(f))f+='.html';
fs.readFile(f,(e,b)=>{if(e){s.writeHead(404);return s.end('nf')}const h={'content-type':T[path.extname(f)]||'application/octet-stream'};if(/html|css|js/.test(path.extname(f))){b=zlib.gzipSync(b);h['content-encoding']='gzip'}h['content-length']=b.length;s.writeHead(200,h);s.end(b)})}).listen(8123,'127.0.0.1')
