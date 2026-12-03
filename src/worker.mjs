import {plan} from './planner.mjs';
self.onmessage=({data})=>{try{self.postMessage({id:data.id,result:plan(data.config)});}catch(error){self.postMessage({id:data.id,error:error.message});}};
