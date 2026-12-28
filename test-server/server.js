import { createServer } from 'node:http';
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';

const server = createServer(async (req, res) => {
  console.log(req.url);
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fs.readFileSync(path.join(import.meta.dirname, "./index.html")));
  } else if (req.url === '/live' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fs.readFileSync(path.join(import.meta.dirname, "./live.html")));    
  } else if (req.url === '/hydra-synth.js' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    res.end(fs.readFileSync(path.join(import.meta.dirname, "../dist/hydra-synth.js")));
  } else if (req.url === '/tests.json' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    const tests = fs.globSync("**/*.json", {cwd: path.join(import.meta.dirname, 'tests')}).map((x) => x.replace(/\.json$/,''));
    res.end(JSON.stringify(tests));    
  } else {
    const match = req.url.match(/^\/tests\/([a-z0-9_-]+)\.(png|json)$/)
    if(match) {
      const filePath = path.join(import.meta.dirname, 'tests', `${match[1]}.${match[2]}`);
      if(req.method === 'GET') {
        if(fs.existsSync(filePath)) {
          if(match[2] === 'png') {
            res.writeHead(200, { 'Content-Type': 'image/png' });
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
          }
          res.end(fs.readFileSync(filePath));
          return;
        }
      } else if(req.method === "PUT") {
        // Stream the incoming binary request directly to disk
        const writeStream = fs.createWriteStream(filePath);
        await pipeline(req, writeStream);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'Upload complete' }));
        return;
      }
    }
    const fmatch = req.url.match(/^\/data\/([a-z0-9_-]+)\.(jpg)$/)
    if(fmatch) {
      const filePath = path.join(import.meta.dirname, 'data', `${fmatch[1]}.${fmatch[2]}`);
      if(req.method === 'GET') {    
        if(fmatch[2] === 'jpg') {
          res.writeHead(200, { 'Content-Type': 'image/jpg' });
        // } else {
        //   res.writeHead(200, { 'Content-Type': 'application/json' });
        }        
      }
      res.end(fs.readFileSync(filePath));
      return;      
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
});

server.listen(3000);