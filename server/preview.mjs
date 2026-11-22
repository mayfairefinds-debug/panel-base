import {pathToFileURL} from 'node:url';
export const isMain=url=>process.argv[1]&&pathToFileURL(process.argv[1]).href===url;
export function listenPreview(server,{port,name}){
 const checked=Number(port);if(!Number.isInteger(checked)||checked<1||checked>65535)throw new RangeError(`${name} port must be between 1 and 65535`);
 server.listen(checked,'127.0.0.1',()=>console.log(`${name}: http://127.0.0.1:${checked}`));return server;
}
