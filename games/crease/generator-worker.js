importScripts('rushshot-original.js','world.js');
self.onmessage=({data})=>self.postMessage({token:data.token,chunk:Crease.generate(data.seed,data.x,data.y)});
