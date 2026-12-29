(function(root){
  'use strict';
  const C=root.DaylightCore||require('./diary-core.js');
  const old='daylight.notebook.v1', draft='daylight.draft.v1';
  const utf=new TextEncoder();
  function encode(bytes){
    let out='';
    for(let i=0;i<bytes.length;i+=16384) out+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(out);
  }
  const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const format='daylight-aes-gcm-v1';
  async function derive(password,salt=encode(random(16))){
    if(!globalThis.crypto?.subtle) throw Error('Encryption requires HTTPS and Web Crypto.');
    const secret=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:decode(salt)},secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    return {key,salt};
  }
  async function seal(text,session){
    const iv=random(12);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},session.key,utf.encode(text));
    return JSON.stringify({format,salt:session.salt,iv:encode(iv),body:encode(new Uint8Array(encrypted))});
  }
  async function open(envelope,session){
    if(envelope.format!==format)throw Error('Unknown file format.');
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv)},session.key,decode(envelope.body));
    return new TextDecoder().decode(bytes);
  }
  function unpack(obj){
    const data=C.readBackup(obj);
    const drafts={};
    if(obj.drafts!==undefined&&(!obj.drafts||typeof obj.drafts!=='object'||Array.isArray(obj.drafts)))throw Error('Invalid drafts.');
    for(const [date,x] of Object.entries(obj.drafts||{})){
      if(!C.validDate(date)||x?.entry?.date!==date||!Number.isFinite(Date.parse(x.savedAt)))throw Error('Invalid draft.');
      drafts[date]={entry:C.normalize(x.entry),savedAt:x.savedAt};
    }
    return {data,drafts};
  }
  class Notebook{
    constructor(storage){
      this.db=storage;
      this.raw=storage.getItem(C.STORE);
      this.legacy=storage.getItem(old);
      this.draft=storage.getItem(draft);
      this.session=null;
      this.queue=Promise.resolve();
    }
    read(){
      if(this.raw!==null){
        const obj=JSON.parse(this.raw);
        if(obj?.format===format)return null;
        return unpack(obj);
      }
      const obj=this.legacy===null?C.empty():JSON.parse(this.legacy);
      return unpack({...obj,drafts:JSON.parse(this.draft??'{}')});
    }
    async unlock(password){
      const obj=JSON.parse(this.raw);
      const session=await derive(password,obj.salt);
      const result=unpack(JSON.parse(await open(obj,session)));
      this.session=session;
      return result;
    }
    write(data,drafts,session=this.session){
      const plain=JSON.stringify({...data,drafts});
      const save=async()=>{
        const value=session?await seal(plain,session):plain;
        const store=this.db;
        if(store.getItem(C.STORE)!==this.raw||store.getItem(old)!==this.legacy||store.getItem(draft)!==this.draft)
          throw Error('This notebook changed in another tab. Reopen it to load those changes.');
        store.setItem(C.STORE,value);
        if(store.getItem(C.STORE)!==value)throw Error('Could not verify saved data.');
        this.raw=value;
        this.session=session;
        // Only retire v1 after its validated records and drafts were written together.
        if(this.legacy!==null){store.removeItem(old);this.legacy=null;}
        if(this.draft!==null){store.removeItem(draft);this.draft=null;}
      };
      const result=this.queue.then(save);
      this.queue=result.catch(()=>{});
      return result;
    }
  }
  const api={Notebook,derive,seal,open,format,unpack,old,draft};
  if(typeof module!=='undefined')module.exports=api;else root.Vault=api;
})(globalThis);
