'use strict';
importScripts('rushshot-original.js','world.js');
self.onmessage=({data})=>{try{self.postMessage({request:data.request,recipes:CreaseWorld.prepare(data.seed,data.wave)});}catch(e){self.postMessage({request:data.request,error:String(e)});}};
