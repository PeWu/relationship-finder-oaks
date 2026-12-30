"use strict";(()=>{var ne=class extends Error{code;retryable;constructor(t){super(t.message),this.name="OaksProtocolError",this.code=t.code,this.retryable=!!t.retryable}},xe=new Map;function Ge(e){return xe.get(e)}function He(e,t){let n=null,r=w=>{t?.syncDocumentLanguage!==!1&&typeof document<"u"&&document.documentElement&&(document.documentElement.lang=w)},s=!1,o=0,a=null,c=new Map,d=new Map,l=new Set,i=null,p=null,f=(w,h)=>{!n||s||(h&&h.length>0?n.postMessage(w,h):n.postMessage(w))},u=w=>f(w),g=(w,h,I)=>{if(s||!n)return Promise.reject(new ne({code:"CANCELLED",message:"Plugin session is not active"}));if(I?.aborted)return Promise.reject(new ne({code:"CANCELLED",message:"Request aborted"}));let $=`p_${++o}`;return new Promise((M,j)=>{let K;if(I){let y=()=>{c.get($)&&(c.delete($),u({kind:"notification",method:"cancelRequest",params:{requestId:$}}),j(new ne({code:"CANCELLED",message:"Request cancelled"})))};I.addEventListener("abort",y,{once:!0}),K=()=>I.removeEventListener("abort",y)}c.set($,{resolve:M,reject:j,cleanupAbort:K}),f({kind:"request",requestId:$,method:w,params:h})})},x=w=>({get init(){return a??w},getPeople:(h,I)=>g("getPeople",h,I?.signal),getAncestors:(h,I)=>g("getAncestors",h,I?.signal),getDescendants:(h,I)=>g("getDescendants",h,I?.signal),getAll:h=>g("getAll",{},h?.signal),getMedia:(h,I)=>g("getMedia",h,I?.signal),async getMediaObjectUrl(h,I){let $=await g("getMedia",{mediaId:h,maxWidth:I?.maxWidth,maxHeight:I?.maxHeight},I?.signal),M=new Blob([$.data],{type:$.mimeType||"application/octet-stream"}),j=URL.createObjectURL(M);return l.add(j),xe.set(j,M),j},revokeMediaObjectUrl(h){if(l.delete(h)){xe.delete(h);try{URL.revokeObjectURL(h)}catch{}}},openPersonLink:(h,I,$)=>g("openPersonLink",{personId:h,url:I},$?.signal),selectPerson:h=>u({kind:"notification",method:"selectPerson",params:{personId:h}}),setRootPerson:h=>u({kind:"notification",method:"requestRootPerson",params:{personId:h}}),setPluginState:h=>u({kind:"notification",method:"updatePluginState",params:{pluginState:h}}),setSettingsSchema:h=>u({kind:"notification",method:"updateSettingsSchema",params:{settingsSchema:h}}),reportFatalError:(h,I)=>u({kind:"notification",method:"fatalError",params:{message:h,stack:I}})}),m=null,v=!1,b=!1,S=[],z=Promise.resolve(),N=async w=>{if(!s)try{switch(w.method){case"setRootPerson":{a&&(a={...a,rootPersonId:w.params.personId}),m&&e.onRootPersonChange&&await e.onRootPersonChange(w.params.personId,m);break}case"setSelectedPerson":{a&&(a={...a,selectedPersonId:w.params.personId}),m&&e.onSelectedPersonChange&&await e.onSelectedPersonChange(w.params.personId,m);break}case"setSettings":{a&&(a={...a,settings:w.params.settings}),m&&e.onSettingsChange&&await e.onSettingsChange(w.params.settings,m);break}case"setLocale":{r(w.params.locale),a&&(a={...a,locale:w.params.locale}),m&&e.onLocaleChange&&await e.onLocaleChange(w.params.locale,m);break}case"setTheme":{a&&(a={...a,theme:w.params.theme}),m&&e.onThemeChange&&await e.onThemeChange(w.params.theme,m);break}}}catch(h){let I=h instanceof Error?h.message:String(h),$=h instanceof Error?h.stack:void 0;u({kind:"notification",method:"fatalError",params:{message:I,stack:$}})}},F=w=>{z=z.then(()=>N(w))},R=async w=>{if(s)return;let h=w.data;if(!(!h||typeof h!="object")){if(h.kind==="response"){let I=c.get(h.requestId);if(!I)return;c.delete(h.requestId),I.cleanupAbort?.();let $=h.payload;$.ok?I.resolve($.result):I.reject(new ne($.error));return}if(h.kind==="request"){if(h.method!=="export"){let $=h;typeof $.requestId=="string"&&f({kind:"response",requestId:$.requestId,payload:{ok:!1,error:{code:"UNSUPPORTED_METHOD",message:`Unknown RPC method: ${String($.method)}`}}});return}if(!b||!m){f({kind:"response",requestId:h.requestId,payload:{ok:!1,error:{code:"INTERNAL_ERROR",message:"Plugin is not initialized yet"}}});return}if(!e.onExport){f({kind:"response",requestId:h.requestId,payload:{ok:!1,error:{code:"UNSUPPORTED_FORMAT",message:`Export format "${h.params.format}" is not implemented`}}});return}let I=new AbortController;d.set(h.requestId,I);try{let $=I.signal;if(await new Promise(K=>{let y=()=>{$.removeEventListener("abort",y),K()};$.addEventListener("abort",y,{once:!0}),z.then(y)}),$.aborted)throw new DOMException("Export cancelled","AbortError");let M=await e.onExport(h.params.format,h.params.options,m,I.signal);if(I.signal.aborted){f({kind:"response",requestId:h.requestId,payload:{ok:!1,error:{code:"CANCELLED",message:"Export cancelled"}}});return}let j=M.data instanceof ArrayBuffer?[M.data]:[];f({kind:"response",requestId:h.requestId,payload:{ok:!0,result:M}},j)}catch($){if(I.signal.aborted||$ instanceof DOMException&&$.name==="AbortError"){f({kind:"response",requestId:h.requestId,payload:{ok:!1,error:{code:"CANCELLED",message:"Export cancelled"}}});return}let M=$ instanceof Error?$.message:String($),j=$ instanceof ne?{code:$.code,message:$.message,...$.retryable?{retryable:!0}:{}}:{code:"INTERNAL_ERROR",message:M};f({kind:"response",requestId:h.requestId,payload:{ok:!1,error:j}})}finally{d.get(h.requestId)===I&&d.delete(h.requestId)}return}if(h.kind==="notification"){if(h.method==="cancelRequest"){let I=d.get(h.params.requestId);I&&(I.abort(),d.delete(h.params.requestId));return}if(h.method==="init"){if(v)return;v=!0;try{r(h.params.locale),a=h.params,m=x(h.params);let I=await e.onInit(h.params,m);if(s)return;b=!0,u({kind:"notification",method:"ready",params:I});let $=S.splice(0);for(let M of $)F(M)}catch(I){let $=I instanceof Error?I.message:String(I),M=I instanceof Error?I.stack:void 0;u({kind:"notification",method:"fatalError",params:{message:$,stack:M}})}return}b?F(h):S.push(h)}}},H=w=>{n||s||(n=w,n.onmessage=h=>{R(h)},n.start(),u({kind:"notification",method:"booted"}))};if(t?.port)H(t.port);else if(typeof window<"u")if(window.__OAKS_PORT__)H(window.__OAKS_PORT__);else{window.__OAKS_PORT_CALLBACKS__=window.__OAKS_PORT_CALLBACKS__??[],window.__OAKS_PORT_CALLBACKS__.push(H),i=w=>{if(w.source!==window.parent)return;let h=w.data;!h||h.type!=="oaks:bootstrap"||h.protocolVersion!=="1"||!w.ports?.[0]||(i&&(window.removeEventListener("message",i),i=null),H(w.ports[0]))},window.addEventListener("message",i);try{window.parent&&window.parent!==window&&window.parent.postMessage({type:"oaks:dev-ready",protocolVersion:"1"},"*")}catch{}}return t?.forwardHostShortcuts!==!1&&typeof window<"u"&&typeof window.addEventListener=="function"&&(p=w=>{if(s||!n||w.defaultPrevented)return;let h=w.target;if(h){let K=h.tagName?.toUpperCase();if(K==="INPUT"||K==="TEXTAREA"||K==="SELECT"||h.isContentEditable||h.closest?.('[contenteditable=""], [contenteditable="true"]'))return}let I=w.key==="Escape"&&!w.ctrlKey&&!w.metaKey&&!w.altKey,$=w.key==="/"&&!w.ctrlKey&&!w.metaKey&&!w.altKey,M=(w.key==="k"||w.key==="K")&&(w.metaKey||w.ctrlKey)&&!w.altKey,j=w.altKey&&!w.ctrlKey&&!w.metaKey&&(w.key==="1"||w.key==="2"||w.key==="3"||w.code==="Digit1"||w.code==="Digit2"||w.code==="Digit3");!I&&!$&&!M&&!j||(w.preventDefault(),u({kind:"notification",method:"hostShortcut",params:{key:w.key,...w.code?{code:w.code}:{},...w.ctrlKey?{ctrlKey:!0}:{},...w.metaKey?{metaKey:!0}:{},...w.altKey?{altKey:!0}:{},...w.shiftKey?{shiftKey:!0}:{}}}))},window.addEventListener("keydown",p)),{destroy(){if(!s){if(s=!0,S.length=0,typeof window<"u"&&(i&&(window.removeEventListener("message",i),i=null),p&&(window.removeEventListener("keydown",p),p=null),Array.isArray(window.__OAKS_PORT_CALLBACKS__))){let w=window.__OAKS_PORT_CALLBACKS__.indexOf(H);w!==-1&&window.__OAKS_PORT_CALLBACKS__.splice(w,1)}for(let[,w]of d)w.abort();d.clear();for(let[,w]of c)w.cleanupAbort?.(),w.reject(new ne({code:"CANCELLED",message:"Plugin destroyed"}));c.clear();for(let w of l){xe.delete(w);try{URL.revokeObjectURL(w)}catch{}}if(l.clear(),n){try{n.close()}catch{}n=null}e.onDestroy?.()}}}}var Dt={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},Tt={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"},Ft=/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;function T(e){return e.replace(/[&<>"']/g,t=>Dt[t]??t)}function X(e){return e.replace(Ft,"").replace(/[&<>"']/g,t=>Tt[t]??t)}function fe(e,t){if(t){let r=document.getElementById(t);if(r&&r.tagName.toLowerCase()==="style")return r.textContent=e,r}let n=document.createElement("style");return t&&(n.id=t),n.textContent=e,(document.head??document.documentElement).appendChild(n),n}var Ve={bg:{about:"\u043E\u043A. ",before:"\u043F\u0440\u0435\u0434\u0438 ",after:"\u0441\u043B\u0435\u0434 ",calculated:"\u043F\u0440\u0438\u0431\u043B. ",estimated:"\u043E\u0446. ",betweenPrefix:"\u043C\u0435\u0436\u0434\u0443 ",betweenJoin:" \u0438 ",fromPrefix:"",fromJoin:"\u2013",born:"\u0440\u043E\u0434. ",died:"\u043F\u043E\u0447. "},cs:{about:"okolo ",before:"p\u0159ed ",after:"po ",calculated:"vypo\u010Dt. ",estimated:"odhadem ",betweenPrefix:"mezi ",betweenJoin:" a ",fromPrefix:"",fromJoin:"\u2013",born:"* ",died:"\u2020 "},de:{about:"ca. ",before:"vor ",after:"nach ",calculated:"ber. ",estimated:"gesch. ",betweenPrefix:"zw. ",betweenJoin:" u. ",fromPrefix:"",fromJoin:"\u2013",born:"* ",died:"\u2020 "},en:{about:"c. ",before:"bef. ",after:"aft. ",calculated:"calc. ",estimated:"est. ",betweenPrefix:"bet. ",betweenJoin:"\u2013",fromPrefix:"",fromJoin:"\u2013",born:"b. ",died:"d. "},es:{about:"aprox. ",before:"antes de ",after:"despu\xE9s de ",calculated:"calc. ",estimated:"est. ",betweenPrefix:"entre ",betweenJoin:" y ",fromPrefix:"",fromJoin:"\u2013",born:"n. ",died:"f. "},fi:{about:"n. ",before:"ennen ",after:{text:" j\xE4lkeen",suffix:!0},calculated:"lask. ",estimated:"arv. ",betweenPrefix:"",betweenJoin:"\u2013",betweenSuffix:" v\xE4lill\xE4",fromPrefix:"",fromJoin:"\u2013",born:"s. ",died:"k. "},fr:{about:"v. ",before:"av. ",after:"ap. ",calculated:"calc. ",estimated:"est. ",betweenPrefix:"entre ",betweenJoin:" et ",fromPrefix:"",fromJoin:"\u2013",born:"n. ",died:"d. "},hu:{about:"kb. ",before:{text:" el\u0151tt",suffix:!0},after:{text:" ut\xE1n",suffix:!0},calculated:"sz\xE1m. ",estimated:"becs. ",betweenPrefix:"",betweenJoin:" \xE9s ",betweenSuffix:" k\xF6z\xF6tt",fromPrefix:"",fromJoin:"\u2013",born:"sz\xFCl. ",died:"\u2020 "},it:{about:"circa ",before:"prima del ",after:"dopo il ",calculated:"calc. ",estimated:"stim. ",betweenPrefix:"tra ",betweenJoin:" e ",fromPrefix:"",fromJoin:"\u2013",born:"n. ",died:"m. "},nl:{about:"ca. ",before:"voor ",after:"na ",calculated:"ber. ",estimated:"gesch. ",betweenPrefix:"tussen ",betweenJoin:" en ",fromPrefix:"",fromJoin:"\u2013",born:"geb. ",died:"overl. "},pl:{about:"ok. ",before:"przed ",after:"po ",calculated:"obl. ",estimated:"szac. ",betweenPrefix:"mi\u0119dzy ",betweenJoin:" a ",fromPrefix:"",fromJoin:"\u2013",born:"ur. ",died:"zm. "},pt:{about:"aprox. ",before:"antes de ",after:"ap\xF3s ",calculated:"calc. ",estimated:"est. ",betweenPrefix:"entre ",betweenJoin:" e ",fromPrefix:"",fromJoin:"\u2013",born:"n. ",died:"f. "},ru:{about:"\u043E\u043A. ",before:"\u0434\u043E ",after:"\u043F\u043E\u0441\u043B\u0435 ",calculated:"\u0432\u044B\u0447. ",estimated:"\u043E\u0446\u0435\u043D. ",betweenPrefix:"\u043C\u0435\u0436\u0434\u0443 ",betweenJoin:" \u0438 ",fromPrefix:"",fromJoin:"\u2013",born:"\u0440\u043E\u0434. ",died:"\u0443\u043C. "},sv:{about:"ung. ",before:"f\xF6re ",after:"efter ",calculated:"ber. ",estimated:"uppsk. ",betweenPrefix:"mellan ",betweenJoin:" och ",fromPrefix:"",fromJoin:"\u2013",born:"f. ",died:"d. "},uk:{about:"\u0431\u043B. ",before:"\u0434\u043E ",after:"\u043F\u0456\u0441\u043B\u044F ",calculated:"\u043E\u0431\u0447\u0438\u0441\u043B. ",estimated:"\u043E\u0440\u0456\u0454\u043D\u0442. ",betweenPrefix:"\u043C\u0456\u0436 ",betweenJoin:" \u0456 ",fromPrefix:"",fromJoin:"\u2013",born:"\u043D\u0430\u0440. ",died:"\u043F\u043E\u043C. "}},Gt={about:"~",before:"<",after:">",calculated:"~",estimated:"~",betweenPrefix:"",betweenJoin:"\u2013",fromPrefix:"",fromJoin:"\u2013",born:"*",died:"\u2020"};function Ke(e,t=!1){if(t)return Gt;let n=e.toLowerCase().split(/[-_]/)[0]??"en";return Ve[n]??Ve.en}function ue(e,t){return typeof t=="string"?`${t}${e}`:t.suffix?`${e}${t.text}`:`${t.text}${e}`}function Ht(e,t,n,r){if(!t||t==="exact")return n?`${e}\u2013${n}`:e;switch(t){case"about":return ue(e,r.about);case"before":return ue(e,r.before);case"after":return ue(e,r.after);case"calculated":return ue(e,r.calculated);case"estimated":return ue(e,r.estimated);case"between":return n?`${r.betweenPrefix}${e}${r.betweenJoin}${n}${r.betweenSuffix??""}`:`${r.betweenPrefix}${e}${r.betweenSuffix??""}`;case"from_to":return n?`${r.fromPrefix}${e}${r.fromJoin}${n}`:e}}function Oe(e,t={}){if(!e)return"";if(e.year===void 0)return e.raw?.trim()??"";let n=t.locale??"en",r=t.includeQualifier??!0,s=String(e.year),o=e.end?.year!==void 0?String(e.end.year):"";return r?Ht(s,e.qualifier,o,Ke(n,t.compact)):o?`${s}\u2013${o}`:s}function je(e){if(e)return"date"in e||"place"in e||"type"in e||"description"in e?e.date:e}function ge(e,t,n={}){let r=Oe(je(e),n),s=Oe(je(t),n);if(r&&s)return`${r}\u2013${s}`;let o=Ke(n.locale??"en",n.compact);return r?`${o.born}${r}`:s?`${o.died}${s}`:""}function qe(e,t){let n=new Map;for(let s of e.individuals)n.set(s.id,s);for(let s of t.individuals){let o=n.get(s.id);o?n.set(s.id,{...o,...s,famc:[...new Set([...o.famc,...s.famc])],fams:[...new Set([...o.fams,...s.fams])],mediaIds:[...new Set([...o.mediaIds,...s.mediaIds])]}):n.set(s.id,s)}let r=new Map;for(let s of e.families)r.set(s.id,s);for(let s of t.families){let o=r.get(s.id);o?r.set(s.id,{...o,...s,husb:s.husb??o.husb,wife:s.wife??o.wife,children:[...new Set([...o.children,...s.children])]}):r.set(s.id,s)}return{individuals:[...n.values()],families:[...r.values()]}}function We(e,t={}){let n=new Map,r=new Map,s=0,o=(a,c)=>{let d=c?.maxWidth??t.maxWidth??"",l=c?.maxHeight??t.maxHeight??"";return`${a}@${d}x${l}`};return{peek(a,c){return n.get(o(a,c))},async get(a,c){let d=c?.signal;if(d?.aborted)return null;let l=o(a,c);if(n.has(l))return n.get(l)??null;let i=r.get(l),p=i??{controller:new AbortController,subscribers:new Set},{controller:f,subscribers:u}=p,g=new Promise(v=>{let b=z=>{d?.removeEventListener("abort",S),u.delete(b),v(z)},S=()=>{b(null),u.size||(r.delete(l),f.abort())};u.add(b),d?.addEventListener("abort",S,{once:!0})});if(i)return g;r.set(l,p);let x=s;return(async()=>{let v=null;try{let b=await e.getMediaObjectUrl(a,{maxWidth:c?.maxWidth??t.maxWidth,maxHeight:c?.maxHeight??t.maxHeight,signal:f.signal});x!==s||f.signal.aborted?e.revokeMediaObjectUrl(b):(n.set(l,b),v=b)}catch(b){x===s&&!f.signal.aborted&&!le(b)&&n.set(l,null)}finally{r.get(l)===p&&r.delete(l);for(let b of u)b(v)}})(),g},clear(){s+=1;for(let a of n.values())a&&e.revokeMediaObjectUrl(a);n.clear();for(let{controller:a,subscribers:c}of r.values()){for(let d of c)d(null);a.abort()}r.clear()}}}function le(e){return!!(e instanceof ne&&e.code==="CANCELLED"||e&&typeof e=="object"&&("code"in e&&e.code==="CANCELLED"||"name"in e&&e.name==="AbortError"))}function Xe(){let e=0,t=null,n=()=>{e+=1,t?.abort(),t=null},r=()=>{t?.abort();let s=++e,o=new AbortController;return t=o,{seq:s,signal:o.signal,isCurrent:()=>s===e&&!o.signal.aborted}};return{begin:r,cancel:n,async run(s){let o=r();try{let a=await s(o);return o.isCurrent()?a:void 0}catch(a){if(!o.isCurrent()||le(a))return;throw a}}}}function _e(e){return new Promise((t,n)=>{let r=new FileReader;r.onload=()=>{typeof r.result=="string"?t(r.result):n(new Error("Failed to encode blob as data URL"))},r.onerror=()=>n(r.error??new Error("FileReader error")),r.readAsDataURL(e)})}function Vt(e){return new Promise((t,n)=>{let r=new Image;r.onload=()=>{let s=r.naturalWidth||r.width,o=r.naturalHeight||r.height;if(s<=0||o<=0){n(new Error("Image has zero dimensions"));return}let a=document.createElement("canvas");a.width=s,a.height=o;let c=a.getContext("2d");if(!c){n(new Error("Could not obtain 2D canvas context"));return}c.drawImage(r,0,0);try{t(a.toDataURL("image/png"))}catch(d){n(d instanceof Error?d:new Error(String(d)))}},r.onerror=()=>n(new Error("Failed to load blob image")),r.src=e})}async function Ot(e){if(!e.startsWith("blob:"))throw new Error("blobUrlToDataUrl only accepts local blob: URLs");let t=Ge(e);if(t)return _e(t);if(typeof Image<"u"&&typeof document<"u")return Vt(e);let n=await fetch(e);if(!n.ok)throw new Error(`Failed to read blob URL (${n.status})`);return _e(await n.blob())}async function Ie(e){let t=e.cloneNode(!0),n=new Map,r=a=>{let c=n.get(a);return c||(c=Ot(a),n.set(a,c)),c},s=Array.from(t.querySelectorAll("image")),o=Array.from(t.querySelectorAll("foreignObject img, img"));return await Promise.all([...s.map(async a=>{let c=a.getAttribute("href")??a.getAttributeNS("http://www.w3.org/1999/xlink","href")??"";if(c.startsWith("blob:"))try{let d=await r(c);a.setAttribute("href",d),a.hasAttributeNS("http://www.w3.org/1999/xlink","href")&&a.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href",d)}catch{}}),...o.map(async a=>{let c=a.getAttribute("src")??"";if(c.startsWith("blob:"))try{let d=await r(c);a.setAttribute("src",d)}catch{}})]),t}var jt={"--oaks-bg":"#ffffff","--oaks-canvas":"#f8fafc","--oaks-surface":"rgba(255, 255, 255, 0.94)","--oaks-surface-solid":"#f8fafc","--oaks-surface-hover":"#f1f5f9","--oaks-text":"#0f172a","--oaks-text-secondary":"#334155","--oaks-text-muted":"#475569","--oaks-border":"#e2e8f0","--oaks-border-strong":"#cbd5e1","--oaks-accent":"#2563eb","--oaks-accent-soft":"rgba(37, 99, 235, 0.14)","--oaks-accent-text":"#1d4ed8","--oaks-selection":"#0f172a","--oaks-selection-soft":"rgba(15, 23, 42, 0.14)","--oaks-selection-shadow":"drop-shadow(0 0 4px rgba(15, 23, 42, 0.48))","--oaks-shadow":"0 2px 12px rgba(15, 23, 42, 0.1)","--oaks-warn-bg":"#fffbeb","--oaks-warn-border":"#f59e0b","--oaks-warn-text":"#92400e","--oaks-error-bg":"#fef2f2","--oaks-error-border":"#fca5a5","--oaks-error-text":"#991b1b","--oaks-info-bg":"#eff6ff","--oaks-info-border":"#bfdbfe","--oaks-info-text":"#1e40af","--oaks-radius":"8px"},_t={"--oaks-bg":"#0f172a","--oaks-canvas":"#0f172a","--oaks-surface":"rgba(30, 41, 59, 0.94)","--oaks-surface-solid":"#1e293b","--oaks-surface-hover":"#334155","--oaks-text":"#f1f5f9","--oaks-text-secondary":"#cbd5e1","--oaks-text-muted":"#94a3b8","--oaks-border":"#334155","--oaks-border-strong":"#475569","--oaks-accent":"#60a5fa","--oaks-accent-soft":"rgba(96, 165, 250, 0.2)","--oaks-accent-text":"#93c5fd","--oaks-selection":"#f8fafc","--oaks-selection-soft":"rgba(248, 250, 252, 0.22)","--oaks-selection-shadow":"drop-shadow(0 0 5px rgba(248, 250, 252, 0.55))","--oaks-shadow":"0 2px 14px rgba(0, 0, 0, 0.45)","--oaks-warn-bg":"#292014","--oaks-warn-border":"#d97706","--oaks-warn-text":"#fcd34d","--oaks-error-bg":"#450a0a","--oaks-error-border":"#dc2626","--oaks-error-text":"#fecaca","--oaks-info-bg":"#172554","--oaks-info-border":"#1d4ed8","--oaks-info-text":"#bfdbfe","--oaks-radius":"8px"};function Pe(e){let t=typeof document<"u"&&document.documentElement?.dataset?.theme==="dark"?"dark":"light",r=(e??t)==="dark"?_t:jt,s=!e&&typeof window<"u"&&typeof window.getComputedStyle=="function"?window.getComputedStyle(document.documentElement):null,o=[];for(let[a,c]of Object.entries(r)){let d=s?.getPropertyValue(a).trim();o.push(`${a}: ${d||c};`)}return`:root, svg {
  ${o.join(`
  `)}
}`}async function ve(e,t={}){let r=t.inlineBlobImages??!0?await Ie(e):e.cloneNode(!0);for(let o of t.stripSelectors??[])r.querySelectorAll(o).forEach(a=>a.remove());let s=[];if(t.resolveCssVariables&&s.push(Pe(t.theme)),t.css&&s.push(t.css),s.length>0){let o=document.createElementNS("http://www.w3.org/2000/svg","style");o.textContent=s.join(`
`),r.insertBefore(o,r.firstChild)}return t.width!==void 0&&Number.isFinite(t.width)&&t.width>0&&r.setAttribute("width",String(Math.round(t.width))),t.height!==void 0&&Number.isFinite(t.height)&&t.height>0&&r.setAttribute("height",String(Math.round(t.height))),r.getAttribute("xmlns")||r.setAttribute("xmlns","http://www.w3.org/2000/svg"),r.getAttribute("xmlns:xlink")||r.setAttribute("xmlns:xlink","http://www.w3.org/1999/xlink"),new XMLSerializer().serializeToString(r)}function Ue(e){if(!e)return;let t=e.trim();if(!t||t.endsWith("%"))return;let n=/^([0-9]+(?:\.[0-9]+)?)(?:px)?$/i.exec(t);if(!n)return;let r=Number(n[1]);return Number.isFinite(r)&&r>0?r:void 0}function Ut(e){let t=e.viewBox?.baseVal;if(t&&t.width>0&&t.height>0)return{width:t.width,height:t.height};let n=Ue(e.getAttribute("width")),r=Ue(e.getAttribute("height"));if(n!==void 0&&r!==void 0)return{width:n,height:r};let s=e.getBoundingClientRect();return{width:Math.max(1,Math.round(s.width||800)),height:Math.max(1,Math.round(s.height||600))}}async function Kt(e,t={}){let n=Ut(e),r=t.width??n.width,s=t.height??n.height,o=t.scale??2;if(!Number.isFinite(r)||!Number.isFinite(s)||r<=0||s<=0)throw new Error("SVG dimensions must be positive finite numbers");if(!Number.isFinite(o)||o<=0)throw new Error("SVG rasterization scale must be a positive finite number");let a=Math.max(1,Math.round(r)),c=Math.max(1,Math.round(s)),d=Math.max(.25,o),l=t.maxCanvasPixels??64e6;a*d*(c*d)>l&&(d=Math.sqrt(l/(a*c)));let p=await ve(e,{inlineBlobImages:t.inlineBlobImages??!0,css:t.css,resolveCssVariables:t.resolveCssVariables??!0,theme:t.theme,stripSelectors:t.stripSelectors,width:a,height:c}),f=new Blob([p],{type:"image/svg+xml;charset=utf-8"}),u=URL.createObjectURL(f);try{let g=await new Promise((v,b)=>{let S=new Image;S.onload=()=>v(S),S.onerror=()=>b(new Error("Failed to load serialized SVG into Image")),S.src=u}),x=document.createElement("canvas");x.width=Math.max(1,Math.round(a*d)),x.height=Math.max(1,Math.round(c*d));let m=x.getContext("2d");if(!m)throw new Error("Could not obtain 2D canvas context");return t.backgroundColor&&(m.fillStyle=t.backgroundColor,m.fillRect(0,0,x.width,x.height)),m.scale(d,d),m.drawImage(g,0,0,a,c),x}finally{URL.revokeObjectURL(u)}}async function Ye(e,t={}){let n=await Kt(e,t);return(await new Promise((s,o)=>{n.toBlob(a=>a?s(a):o(new Error("Canvas PNG encoding failed")),"image/png")})).arrayBuffer()}function Je(e,t){let n=t.locale?` lang="${T(t.locale)}"`:"",r=t.orientation==="landscape"?"landscape":"portrait",s=T(t.title),o=t.css?`
${t.css}`:"";return`<!DOCTYPE html>
<html${n}>
<head>
<meta charset="utf-8">
<title>${s}</title>
<style>
@page { size: ${r}; margin: 12mm; }
html, body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; font-family: system-ui, -apple-system, sans-serif; }${o}
</style>
</head>
<body>
${e}
</body>
</html>`}var qt=`:root {
  color-scheme: light;
  --oaks-bg: #ffffff;
  --oaks-canvas: #f8fafc;
  --oaks-surface: rgba(255, 255, 255, 0.94);
  --oaks-surface-solid: #f8fafc;
  --oaks-surface-hover: #f1f5f9;
  --oaks-text: #0f172a;
  --oaks-text-secondary: #334155;
  --oaks-text-muted: #475569;
  --oaks-border: #e2e8f0;
  --oaks-border-strong: #cbd5e1;
  --oaks-accent: #2563eb;
  --oaks-accent-soft: rgba(37, 99, 235, 0.14);
  --oaks-accent-text: #1d4ed8;
  --oaks-selection: #0f172a;
  --oaks-selection-soft: rgba(15, 23, 42, 0.14);
  --oaks-selection-shadow: drop-shadow(0 0 4px rgba(15, 23, 42, 0.48));
  --oaks-shadow: 0 2px 12px rgba(15, 23, 42, 0.1);
  --oaks-warn-bg: #fffbeb;
  --oaks-warn-border: #f59e0b;
  --oaks-warn-text: #92400e;
  --oaks-error-bg: #fef2f2;
  --oaks-error-border: #fca5a5;
  --oaks-error-text: #991b1b;
  --oaks-info-bg: #eff6ff;
  --oaks-info-border: #bfdbfe;
  --oaks-info-text: #1e40af;
  --oaks-radius: 8px;
}
[data-theme="dark"] {
  color-scheme: dark;
  --oaks-bg: #0f172a;
  --oaks-canvas: #0f172a;
  --oaks-surface: rgba(30, 41, 59, 0.94);
  --oaks-surface-solid: #1e293b;
  --oaks-surface-hover: #334155;
  --oaks-text: #f1f5f9;
  --oaks-text-secondary: #cbd5e1;
  --oaks-text-muted: #94a3b8;
  --oaks-border: #334155;
  --oaks-border-strong: #475569;
  --oaks-accent: #60a5fa;
  --oaks-accent-soft: rgba(96, 165, 250, 0.2);
  --oaks-accent-text: #93c5fd;
  --oaks-selection: #f8fafc;
  --oaks-selection-soft: rgba(248, 250, 252, 0.22);
  --oaks-selection-shadow: drop-shadow(0 0 5px rgba(248, 250, 252, 0.55));
  --oaks-shadow: 0 2px 14px rgba(0, 0, 0, 0.45);
  --oaks-warn-bg: #292014;
  --oaks-warn-border: #d97706;
  --oaks-warn-text: #fcd34d;
  --oaks-error-bg: #450a0a;
  --oaks-error-border: #dc2626;
  --oaks-error-text: #fecaca;
  --oaks-info-bg: #172554;
  --oaks-info-border: #1d4ed8;
  --oaks-info-text: #bfdbfe;
}
:focus:not(:focus-visible) {
  outline: none;
}
.oaks-toolbar {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: var(--oaks-radius);
  background: var(--oaks-surface);
  border: 1px solid var(--oaks-border-strong);
  box-shadow: var(--oaks-shadow);
}
.oaks-toolbar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--oaks-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.oaks-toolbar-btn:hover {
  background: var(--oaks-surface-hover);
}
@media (pointer: coarse) {
  .oaks-toolbar-btn {
    min-width: 44px;
    height: 44px;
  }
}
.oaks-toolbar-btn:focus-visible,
.oaks-pill-btn:focus-visible,
.oaks-notice-close:focus-visible {
  outline: 2px solid var(--oaks-accent);
  outline-offset: 1px;
}
.oaks-selection-pill {
  position: absolute;
  left: 14px;
  bottom: 14px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  max-width: min(360px, calc(100% - 240px));
  flex-wrap: wrap;
  overflow: hidden;
  padding: 6px 10px;
  border-radius: var(--oaks-radius);
  background: var(--oaks-surface);
  border: 1px solid var(--oaks-border-strong);
  box-shadow: var(--oaks-shadow);
  color: var(--oaks-text);
  font-size: 12.5px;
}
.oaks-selection-pill[hidden],
.oaks-notice[hidden],
.oaks-empty[hidden] {
  display: none !important;
}
.oaks-pill-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.oaks-pill-meta {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--oaks-text-muted);
}
.oaks-pill-btn {
  flex: 0 1 auto;
  max-width: 100%;
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid var(--oaks-accent);
  background: var(--oaks-accent-soft);
  color: var(--oaks-accent-text);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.oaks-pill-btn:hover {
  background: var(--oaks-accent);
  color: #ffffff;
}
[data-theme="dark"] .oaks-pill-btn:hover {
  color: #0f172a;
}
@media (max-width: 600px) {
  .oaks-selection-pill {
    bottom: 76px;
    max-width: calc(100% - 28px);
  }
  .oaks-pill-btn {
    white-space: normal;
    text-align: center;
  }
}
.oaks-notice {
  position: absolute;
  top: 12px;
  left: 14px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(520px, calc(100% - 28px));
  padding: 6px 10px 6px 12px;
  border-radius: var(--oaks-radius);
  background: var(--oaks-info-bg);
  border: 1px solid var(--oaks-info-border);
  color: var(--oaks-info-text);
  font-size: 12px;
  line-height: 1.35;
  box-shadow: var(--oaks-shadow);
  user-select: text;
}
.oaks-notice.oaks-notice-warn {
  background: var(--oaks-warn-bg);
  border-color: var(--oaks-warn-border);
  color: var(--oaks-warn-text);
}
.oaks-notice.oaks-notice-error {
  background: var(--oaks-error-bg);
  border-color: var(--oaks-error-border);
  color: var(--oaks-error-text);
}
.oaks-notice.oaks-notice-inline {
  position: static;
  display: flex;
  justify-content: space-between;
  width: 100%;
  max-width: none;
  box-sizing: border-box;
  box-shadow: none;
}
.oaks-notice-close {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 16px;
  line-height: 1;
  padding: 2px 4px;
  border-radius: 4px;
  cursor: pointer;
  flex-shrink: 0;
}
.oaks-notice-close:hover {
  background: rgba(128, 128, 128, 0.18);
}
.oaks-empty {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  text-align: center;
  font-size: 14px;
  color: var(--oaks-text-muted);
  pointer-events: none;
  user-select: text;
}
`;function he(e){let t=e==="dark"?"dark":"light";fe(qt,"oaks-theme-tokens"),document.documentElement.dataset.theme=t,document.documentElement.style.colorScheme=t}function Wt(e){let t=document.createElement("div");t.className="oaks-toolbar",t.setAttribute("role","toolbar");let n=document.createElement("button");n.type="button",n.className="oaks-toolbar-btn",n.textContent="\u2212",n.addEventListener("click",e.onZoomOut);let r=document.createElement("button");r.type="button",r.className="oaks-toolbar-btn",r.textContent="\u2922",r.addEventListener("click",e.onFit);let s=document.createElement("button");s.type="button",s.className="oaks-toolbar-btn",s.textContent="+",s.addEventListener("click",e.onZoomIn);let o=null;e.onCenter&&(o=document.createElement("button"),o.type="button",o.className="oaks-toolbar-btn",o.textContent="\u2316",o.addEventListener("click",e.onCenter));let a=c=>{if(t.setAttribute("aria-label",c.toolbar??e.ariaLabel??"Canvas controls"),n.title=c.zoomOut,n.setAttribute("aria-label",c.zoomOut),r.title=c.zoomFit,r.setAttribute("aria-label",c.zoomFit),s.title=c.zoomIn,s.setAttribute("aria-label",c.zoomIn),o){let d=c.center??e.centerLabel??"Center";o.title=d,o.setAttribute("aria-label",d)}};return a(e.labels),o?t.append(n,r,s,o):t.append(n,r,s),{element:t,setLabels:a}}function Xt(){let e=document.createElement("div");e.className="oaks-selection-pill",e.hidden=!0;let t=document.createElement("span");t.className="oaks-pill-label";let n=document.createElement("span");n.className="oaks-pill-meta";let r=document.createElement("button");r.type="button",r.className="oaks-pill-btn";let s=null;return r.addEventListener("click",()=>{s?.()}),{element:e,update(o){if(!o){s=null,e.hidden=!0;return}t.textContent=o.label,t.parentNode!==e&&e.insertBefore(t,e.firstChild),o.meta?(n.textContent=o.meta,n.parentNode!==e&&e.insertBefore(n,t.nextSibling)):n.parentNode===e&&n.remove(),o.actionLabel&&o.onAction?(s=o.onAction,r.textContent=o.actionLabel,r.parentNode!==e&&e.append(r)):(s=null,r.parentNode===e&&r.remove()),e.hidden=!1}}}function $e(e){let t=document.createElement("div"),n=e?.variant==="inline"?"oaks-notice oaks-notice-inline":"oaks-notice",r=e?.tone??"info";t.hidden=!0;let s=!1,o=document.createElement("span"),a=document.createElement("button");a.type="button",a.className="oaks-notice-close",a.textContent="\xD7",a.addEventListener("click",()=>{s=!0,t.hidden=!0}),t.append(o,a);let c=d=>{t.className=d==="error"?`${n} oaks-notice-error`:d==="warn"?`${n} oaks-notice-warn`:n,t.setAttribute("role",d==="error"?"alert":"status")};return c(r),{element:t,show(d,l,i){let p=i?.tone??r;if(c(p),s){t.hidden=!0;return}o.textContent=d,a.title=l,a.setAttribute("aria-label",l),t.hidden=!1},hide(){t.hidden=!0},isDismissed(){return s},resetDismissed(){s=!1}}}function Le(){let e=document.createElement("div");return e.className="oaks-empty",e.setAttribute("role","status"),e.setAttribute("aria-live","polite"),e.hidden=!0,{element:e,show(t){e.textContent=t,e.hidden=!1},hide(){e.hidden=!0}}}function Ze(e,t){let n={...e};if(t)for(let[r,s]of Object.entries(t))s!==void 0&&(n[r]=s);return n}function Qe(e,t){return e.scope?.truncated===!0?!0:e.scope?.truncated===!1?!1:!!(t&&t.isEager===!1&&e.complete===!1)}var Yt=`#app,
.oaks-viewport-host {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--oaks-canvas);
  color: var(--oaks-text);
  user-select: none;
}
.oaks-svg-viewport {
  width: 100%;
  height: 100%;
  cursor: grab;
  overflow: hidden;
  position: relative;
  touch-action: none;
}
.oaks-svg-viewport:focus-visible {
  outline: 2px solid var(--oaks-accent);
  outline-offset: -2px;
}
.oaks-svg-viewport.is-dragging {
  cursor: grabbing;
}
.oaks-svg-viewport > svg {
  transform-origin: 0 0;
  display: block;
  overflow: visible;
}
`;function Jt(){return typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches}function et(e){let t=e.minZoom??.15,n=e.maxZoom??3,r=e.padding??24,s=e.fitMode??"contain",o=e.animationTransition??"transform 350ms ease-in-out",a=e.dragIgnoreSelector??"button,.oaks-no-drag",c=e.dragThresholdPx??3,d=null,l=null,i=null,p=null,f=null,u=null,g=null,x=null,m="light",v=1,b=r,S=r,z=[800,600],N=!1,F=!1,R,H,w=!1,h=null,I=new Map,$=null,M=!1,j=!1,K=null,y=0,P=0,A=0,E=0,D=()=>{K!==null&&(clearTimeout(K),K=null)},C=()=>{if(I.size<2)return null;let k=Array.from(I.values()),G=k[0],B=k[1];return{dist:Math.hypot(B.x-G.x,B.y-G.y),midX:(G.x+B.x)/2,midY:(G.y+B.y)/2}},V=k=>{if(I.has(k.pointerId)&&I.set(k.pointerId,{x:k.clientX,y:k.clientY}),I.size>=2&&i){let G=C();if(G&&G.dist>0){if($!==null&&$>0){let B=i.getBoundingClientRect(),O=Math.min(2,Math.max(.5,G.dist/$));te(O,G.midX-B.left,G.midY-B.top)}$=G.dist}return}if(!(!w||k.pointerId!==h)){if(!M){if(Math.hypot(k.clientX-y,k.clientY-P)<c)return;M=!0,F=!0,i?.classList.add("is-dragging");try{i?.setPointerCapture?.(k.pointerId)}catch{}}b=k.clientX-A,S=k.clientY-E,W()}},_=k=>{I.delete(k.pointerId),I.size<2&&($=null);try{i?.hasPointerCapture?.(k.pointerId)&&i.releasePointerCapture(k.pointerId)}catch{}!w||k.pointerId!==h||(M&&(j=!0,D(),K=setTimeout(()=>{j=!1,K=null},0)),w=!1,h=null,M=!1,i?.classList.remove("is-dragging"))},q=k=>{j&&(D(),j=!1,k.preventDefault(),k.stopPropagation())},Q=k=>{if(k.defaultPrevented||k.ctrlKey||k.metaKey||k.altKey)return;let G=k.target,B=G?.tagName?.toUpperCase();if(!(B==="INPUT"||B==="TEXTAREA"||B==="SELECT"||B==="BUTTON")){if(k.key==="+"||k.key==="=")k.preventDefault(),Y(1.18);else if(k.key==="-"||k.key==="_")k.preventDefault(),Y(.85);else if(k.key==="0")k.preventDefault(),F=!1,ce({animate:!0});else if((G===i||G===l)&&(k.key==="ArrowUp"||k.key==="ArrowDown"||k.key==="ArrowLeft"||k.key==="ArrowRight")){k.preventDefault();let O=k.shiftKey?120:48;k.key==="ArrowUp"?S+=O:k.key==="ArrowDown"?S-=O:k.key==="ArrowLeft"?b+=O:k.key==="ArrowRight"&&(b-=O),F=!0,W()}}};function W(k){l&&(l.style.transition=k?.animate&&!Jt()?o:"none",l.style.transform=`translate(${b}px, ${S}px) scale(${v})`)}function te(k,G,B){let O=Math.min(n,Math.max(t,v*k));b=G-(G-b)/v*O,S=B-(B-S)/v*O,v=O,F=!0,W()}function Y(k){let G=i?.clientWidth||800,B=i?.clientHeight||600;te(k,G/2,B/2)}function ye(k){m=k==="dark"?"dark":"light",he(m)}function Pt(){let k=e.container??document.getElementById("app");if(!k||i)return;d=k,k.classList.add("oaks-viewport-host"),he(m),fe(Yt,"oaks-svg-viewport-styles"),e.extraCss&&fe(e.extraCss,e.styleId),k.replaceChildren(),u=e.withNoticeBanner?$e():null,g=Le(),f=Xt(),p=Wt({labels:e.defaultToolbarLabels,onZoomOut:()=>Y(.85),onFit:()=>{F=!1,ce({animate:!0})},onZoomIn:()=>Y(1.18),...e.onCenter?{onCenter:e.onCenter}:{}}),i=document.createElement("div"),i.className=e.viewportClass?`oaks-svg-viewport ${e.viewportClass}`:"oaks-svg-viewport",i.tabIndex=0,l=document.createElementNS("http://www.w3.org/2000/svg","svg"),l.id=e.svgId,l.setAttribute("role",e.svgRole??"region"),e.ariaLabel&&l.setAttribute("aria-label",e.ariaLabel),i.appendChild(l);let G=[i,g.element];u&&G.push(u.element),G.push(f.element,p.element),k.append(...G),i.addEventListener("pointerdown",B=>{if(!(B.button!==0&&B.pointerType==="mouse")&&!(a&&B.target?.closest(a))){if(I.set(B.pointerId,{x:B.clientX,y:B.clientY}),I.size>=2){for(let O of I.keys())try{i?.setPointerCapture?.(O)}catch{}w=!1,h=null,M=!1,i?.classList.remove("is-dragging"),$=C()?.dist??null;return}h===null&&(D(),w=!0,h=B.pointerId,M=!1,j=!1,y=B.clientX,P=B.clientY,A=B.clientX-b,E=B.clientY-S)}}),i.addEventListener("click",q,!0),i.addEventListener("keydown",Q),window.addEventListener("pointermove",V),window.addEventListener("pointerup",_),window.addEventListener("pointercancel",_),i.addEventListener("wheel",B=>{B.preventDefault();let O=B.deltaY;B.deltaMode===1?O*=16:B.deltaMode===2&&(O*=i?.clientHeight||600);let re=B.ctrlKey?.01:.002,pe=Math.min(2,Math.max(.5,Math.exp(-O*re))),oe=i.getBoundingClientRect();te(pe,B.clientX-oe.left,B.clientY-oe.top)},{passive:!1}),typeof ResizeObserver<"u"&&(x=new ResizeObserver(()=>{!F&&N&&ce({animate:!1,origin:R,focus:H})}),x.observe(i))}function ce(k){if(!i)return;let G=i.clientWidth||800,B=i.clientHeight||600,[O,re]=z;if(O<=0||re<=0)return;k?.origin&&(R=k.origin);let pe=k?.focus??k?.origin;if(pe){H=pe;let[oe,Rt]=pe,zt=Math.min(1,Math.min((G-r*2)/O,(B-r*2)/re));v=Math.max(zt,Math.min(v,1.5)),b=O*v<=G-32?(G-O*v)/2:G/2-oe*v,S=re*v<=B-32?(B-re*v)/2:B/2-Rt*v}else{H=void 0;let oe=Math.min((G-r*2)/O,(B-r*2)/re);s==="clamped"?(v=Math.max(Math.max(.2,t),Math.min(1,oe)),b=Math.max(r,(G-O*v)/2),S=Math.max(r,(B-re*v)/2)):(v=Math.min(n,Math.max(t,oe)),b=(G-O*v)/2,S=(B-re*v)/2)}W({animate:k?.animate})}function $t(k,G){if(!R){R=k,G?.focus&&(H=G.focus);return}let B=R[0]-k[0],O=R[1]-k[1];R=k,G?.focus?H=G.focus:H&&(B!==0||O!==0)&&(H=[H[0]-B,H[1]-O]),!(B===0&&O===0)&&(b+=B*v,S+=O*v,W({animate:G?.animate}))}function Lt(k){let G=H??R;G&&ce({animate:k?.animate,origin:R,focus:G})}function At(k,G="Dismiss",B){if(u){if(!k||u.isDismissed()){u.hide();return}u.show(k,G,B)}}function Et(){u?.resetDismissed()}function Mt(k){N=!1,l?.replaceChildren(),g?.show(k)}function Ct(){N=!0,g?.hide()}function Bt(){D(),x?.disconnect(),x=null,window.removeEventListener("pointermove",V),window.removeEventListener("pointerup",_),window.removeEventListener("pointercancel",_),i?.removeEventListener("click",q,!0),i?.removeEventListener("keydown",Q),d?.classList.remove("oaks-viewport-host"),d?.replaceChildren(),d=null,i=null,l=null,p=null,f=null,u=null,g=null,w=!1,h=null,I.clear(),$=null,M=!1,j=!1}return{ensureMounted:Pt,setTheme:ye,getSvg:()=>l,getViewport:()=>i,setChartSize:k=>{z=k},getChartSize:()=>z,resetZoomFlag:()=>{F=!1},fitToViewport:ce,compensateOriginShift:$t,recenter:Lt,setNotice:At,resetNoticeDismissed:Et,showEmpty:Mt,hideEmpty:Ct,setAriaLabel:k=>{l?.setAttribute("aria-label",k)},setToolbarLabels:k=>{p?.setLabels(k)},setSelectionPill:k=>{f?.update(k)},destroy:Bt}}function tt(e){let t=globalThis;return typeof window>"u"||t.__vitest_worker__||t.process?.env?.VITEST?null:He(e())}function J(e,t="N.N."){let n=e?.name?.full?.trim();if(n)return n;let r=[e?.name?.given?.trim(),e?.name?.surname?.trim()].filter(Boolean);return r.length>0?r.join(" "):t}function Zt(e,t){return typeof e=="string"?t.get(e):e}function nt(e){if(e)return{type:e.type,date:e.date,place:e.place?.name??e.place?.title,description:e.description}}function Qt(e,t){let n,r;for(let s of e.events??[]){let o=Zt(s,t);if(!o)continue;let a=o.type.toUpperCase();!n&&(a==="BIRT"||a==="BIRTH")?n=nt(o):!r&&(a==="DEAT"||a==="DEATH")&&(r=nt(o))}return{birth:n,death:r}}function en(e){let t=new Map;for(let o of e.events??[])t.set(o.id,o);let n=new Map,r=e.people.map(o=>{let{birth:a,death:c}=Qt(o,t);for(let d of o.parentFamilyLinks??[]){let l=d.pedigree?.trim().toLowerCase();l&&l!=="birth"&&l!=="biological"&&n.set(`${o.id}|${d.familyId}`,l)}return{id:o.id,name:{given:o.primaryName.given,surname:o.primaryName.surname,prefix:o.primaryName.prefix,suffix:o.primaryName.suffix,full:o.primaryName.full},sex:o.sex,birth:a,death:c,famc:[...o.parentFamilyIds],fams:[...o.spouseFamilyIds],mediaIds:[...o.mediaIds],primaryMediaId:o.primaryMediaId}}),s=e.families.map(o=>({id:o.id,husb:o.partner1Id,wife:o.partner2Id,children:[...o.childIds]}));return{simple:{individuals:r,families:s},pedigrees:n}}function Ae(e,t){return e==="hub"?en(t):{simple:t,pedigrees:new Map}}function rt(e,t){let n=new Map(e.pedigrees);for(let[r,s]of t.pedigrees.entries())n.set(r,s);return{simple:qe(e.simple,t.simple),pedigrees:n}}var tn=["bg","cs","de","en","es","fi","fr","hu","it","nl","pl","pt","ru","sv","uk"],st={title:"Relationship Finder",personALabel:"From (Me)",personBLabel:"To",personAPlaceholder:"Search starting person\u2026",personBPlaceholder:"Search target person\u2026",swapTooltip:"Swap people",useRootTooltip:"Set to root person",followSelectedLabel:"Follow selected",followSelectedTooltip:"Automatically update the second person when you click someone in another pane",viewGraph:"Graph",viewTrail:"Steps",copyTextTooltip:"Copy relationship summary",copied:"Copied",loading:"Finding relationships\u2026",loadError:"Unable to load family data for relationship search.",retry:"Retry",noPeople:"No people found in this dataset.",pickTwoPeople:"Select two people above to find their relationship.",noRelationshipFound:"No relationship found between these people.",noBloodRelationshipFound:"No blood relationship found between these people.",tryIncludingMarriages:"Include marriages",partialDatasetNotice:"This source provides a partial family tree; distant relationships outside the loaded profiles may not appear.",dismissNotice:"Dismiss",unknownName:"Unknown",badgeMe:"A",badgeTarget:"B",badgeCommonAncestor:"Common ancestor",badgeHalf:"Half",badgeAlsoSpouses:"Also spouses",badgeNonBio:"Includes adoptive/non-biological link",degrees:e=>e===1?"1 step":`${e} steps`,marriages:e=>e===1?"1 marriage":`${e} marriages`,sharedDnaEst:e=>`~${e} shared DNA (est.)`,commonAncestorLabel:"Common ancestor",pathTab:(e,t)=>`Path ${e}/${t}`,moreBloodPaths:e=>e===1?"Show +1 other blood path":`Show +${e} other blood paths`,showShortestOnly:"Shortest only",genLabel:e=>e===0?"Gen 0":e>0?`Gen +${e}`:`Gen ${e}`,showChartForPerson:"Show chart for this person",zoomIn:"Zoom in",zoomOut:"Zoom out",fitView:"Fit to view",searchNoMatches:"No matching people",secSearch:"Relationship search",secDisplay:"Display",settingMode:"Relationship scope",settingModeClosest:"Blood + marriage",settingModeBlood:"Blood only",settingModeAny:"Any connection",settingViewLayout:"Layout",settingViewAuto:"Automatic",settingViewGraph:"Graph",settingViewTrail:"Steps",settingSiblingStyle:"Siblings",settingSiblingViaParents:"Via parents",settingSiblingDirect:"Direct link",settingShowDates:"Show dates",settingShowPortraits:"Show portraits",settingShowEdgeLabels:"Show step labels",settingShowGenGrid:"Generation guides",settingMaxPaths:"Maximum paths",stepFather:"father",stepMother:"mother",stepParent:"parent",stepParents:"parents",stepSon:"son",stepDaughter:"daughter",stepChild:"child",stepHusband:"husband",stepWife:"wife",stepSpouse:"spouse",sentenceIs:(e,t,n)=>`${t} is ${e}'s ${n}.`,sentenceSamePerson:e=>`${e} is the same person.`},nn={title:"Wyszukiwarka pokrewie\u0144stwa",personALabel:"Od (Ja)",personBLabel:"Do",personAPlaceholder:"Szukaj osoby pocz\u0105tkowej\u2026",personBPlaceholder:"Szukaj drugiej osoby\u2026",swapTooltip:"Zamie\u0144 osoby",useRootTooltip:"Ustaw osob\u0119 g\u0142\xF3wn\u0105",followSelectedLabel:"\u015Aled\u017A wybran\u0105",followSelectedTooltip:"Automatycznie aktualizuj drug\u0105 osob\u0119 po klikni\u0119ciu w innym panelu",viewGraph:"Wykres",viewTrail:"Kroki",copyTextTooltip:"Kopiuj opis pokrewie\u0144stwa",copied:"Skopiowano",loading:"Szukanie pokrewie\u0144stwa\u2026",loadError:"Nie uda\u0142o si\u0119 wczyta\u0107 danych do wyszukania pokrewie\u0144stwa.",retry:"Pon\xF3w",noPeople:"Brak os\xF3b w tym zbiorze danych.",pickTwoPeople:"Wybierz powy\u017Cej dwie osoby, aby znale\u017A\u0107 ich pokrewie\u0144stwo.",noRelationshipFound:"Nie znaleziono po\u0142\u0105czenia mi\u0119dzy tymi osobami.",noBloodRelationshipFound:"Nie znaleziono pokrewie\u0144stwa mi\u0119dzy tymi osobami.",tryIncludingMarriages:"Uwzgl\u0119dnij ma\u0142\u017Ce\u0144stwa",partialDatasetNotice:"To \u017Ar\xF3d\u0142o udost\u0119pnia cz\u0119\u015Bciowe drzewo; dalsze po\u0142\u0105czenia spoza wczytanych profili mog\u0105 by\u0107 niewidoczne.",dismissNotice:"Zamknij",unknownName:"N.N.",badgeMe:"A",badgeTarget:"B",badgeCommonAncestor:"Wsp\xF3lny przodek",badgeHalf:"Przyrodnie",badgeAlsoSpouses:"R\xF3wnie\u017C ma\u0142\u017Conkowie",badgeNonBio:"Zawiera wi\u0119\u017A niebiologiczn\u0105 (np. adopcj\u0119)",degrees:e=>e===1?"1 krok":e>=2&&e<=4?`${e} kroki`:`${e} krok\xF3w`,marriages:e=>e===1?"1 ma\u0142\u017Ce\u0144stwo":e>=2&&e<=4?`${e} ma\u0142\u017Ce\u0144stwa`:`${e} ma\u0142\u017Ce\u0144stw`,sharedDnaEst:e=>`~${e} wsp\xF3lnego DNA (szac.)`,commonAncestorLabel:"Wsp\xF3lny przodek",pathTab:(e,t)=>`\u015Acie\u017Cka ${e}/${t}`,moreBloodPaths:e=>e===1?"Poka\u017C +1 inn\u0105 lini\u0119 pokrewie\u0144stwa":e>=2&&e<=4?`Poka\u017C +${e} inne linie pokrewie\u0144stwa`:`Poka\u017C +${e} innych linii pokrewie\u0144stwa`,showShortestOnly:"Tylko najkr\xF3tsza",genLabel:e=>e===0?"Pok. 0":e>0?`Pok. +${e}`:`Pok. ${e}`,showChartForPerson:"Ustaw jako osob\u0119 g\u0142\xF3wn\u0105",zoomIn:"Powi\u0119ksz",zoomOut:"Pomniejsz",fitView:"Dopasuj widok",searchNoMatches:"Brak pasuj\u0105cych os\xF3b",secSearch:"Wyszukiwanie pokrewie\u0144stwa",secDisplay:"Wy\u015Bwietlanie",settingMode:"Zakres szukania",settingModeClosest:"Krewni i ma\u0142\u017Ce\u0144stwa",settingModeBlood:"Tylko krewni",settingModeAny:"Dowolna \u015Bcie\u017Cka",settingViewLayout:"Uk\u0142ad",settingViewAuto:"Automatyczny",settingViewGraph:"Wykres",settingViewTrail:"Kroki",settingSiblingStyle:"Rodze\u0144stwo",settingSiblingViaParents:"Przez rodzic\xF3w",settingSiblingDirect:"Bezpo\u015Brednio",settingShowDates:"Poka\u017C daty",settingShowPortraits:"Poka\u017C portrety",settingShowEdgeLabels:"Etykiety krok\xF3w",settingShowGenGrid:"Linie pokole\u0144",settingMaxPaths:"Maks. liczba \u015Bcie\u017Cek",stepFather:"ojciec",stepMother:"matka",stepParent:"rodzic",stepParents:"rodzice",stepSon:"syn",stepDaughter:"c\xF3rka",stepChild:"dziecko",stepHusband:"m\u0105\u017C",stepWife:"\u017Cona",stepSpouse:"ma\u0142\u017Conek",sentenceIs:(e,t,n)=>`${t} \u2014 ${n} (dla: ${e}).`,sentenceSamePerson:e=>`${e} \u2014 ta sama osoba.`};function Z(e){return{...st,...e}}var rn={en:st,pl:nn,de:Z({title:"Verwandtschaftsfinder",personALabel:"Von (Ich)",personBLabel:"Zu",personAPlaceholder:"Startperson suchen\u2026",personBPlaceholder:"Zielperson suchen\u2026",swapTooltip:"Personen tauschen",useRootTooltip:"Auf Hauptperson setzen",followSelectedLabel:"Auswahl folgen",viewGraph:"Grafik",viewTrail:"Schritte",copied:"Kopiert",loading:"Verwandtschaft wird gesucht\u2026",noRelationshipFound:"Keine Verwandtschaft gefunden.",noBloodRelationshipFound:"Keine Blutsverwandtschaft gefunden.",tryIncludingMarriages:"Ehen einbeziehen",unknownName:"Unbekannt",badgeCommonAncestor:"Gemeinsamer Vorfahr",commonAncestorLabel:"Gemeinsamer Vorfahr",degrees:e=>e===1?"1 Schritt":`${e} Schritte`,marriages:e=>e===1?"1 Ehe":`${e} Ehen`,sharedDnaEst:e=>`~${e} geteilte DNA (gesch.)`,pathTab:(e,t)=>`Pfad ${e}/${t}`,showChartForPerson:"Diagramm f\xFCr diese Person anzeigen",zoomIn:"Vergr\xF6\xDFern",zoomOut:"Verkleinern",fitView:"Einpassen",searchNoMatches:"Keine Treffer",secSearch:"Verwandtschaftssuche",secDisplay:"Anzeige",settingMode:"Suchbereich",settingModeClosest:"Verwandte + Ehe",settingModeBlood:"Nur Blutsverwandte",settingModeAny:"Alle Wege",settingViewLayout:"Ansicht",settingViewAuto:"Automatisch",settingViewGraph:"Grafik",settingViewTrail:"Schritte",settingSiblingStyle:"Geschwister",settingSiblingViaParents:"\xDCber Eltern",settingSiblingDirect:"Direkt",settingShowDates:"Daten anzeigen",settingShowPortraits:"Portr\xE4ts anzeigen",settingShowEdgeLabels:"Schrittbeschriftungen",settingShowGenGrid:"Generationslinien",settingMaxPaths:"Max. Pfade",stepFather:"Vater",stepMother:"Mutter",stepParent:"Elternteil",stepSon:"Sohn",stepDaughter:"Tochter",stepChild:"Kind",stepHusband:"Ehemann",stepWife:"Ehefrau",stepSpouse:"Ehepartner",sentenceIs:(e,t,n)=>`${t} ist ${n} von ${e}.`,sentenceSamePerson:e=>`${e} ist dieselbe Person.`}),fr:Z({title:"Calculateur de parent\xE9",personALabel:"De (Moi)",personBLabel:"\xC0",personAPlaceholder:"Rechercher la 1re personne\u2026",personBPlaceholder:"Rechercher la 2e personne\u2026",swapTooltip:"Inverser les personnes",useRootTooltip:"D\xE9finir la personne racine",followSelectedLabel:"Suivre la s\xE9lection",viewGraph:"Graphe",viewTrail:"\xC9tapes",copied:"Copi\xE9",loading:"Recherche des liens de parent\xE9\u2026",noRelationshipFound:"Aucun lien de parent\xE9 trouv\xE9.",noBloodRelationshipFound:"Aucun lien par le sang trouv\xE9.",tryIncludingMarriages:"Inclure les mariages",unknownName:"Inconnu",badgeCommonAncestor:"Anc\xEAtre commun",commonAncestorLabel:"Anc\xEAtre commun",degrees:e=>e===1?"1 \xE9tape":`${e} \xE9tapes`,marriages:e=>e===1?"1 mariage":`${e} mariages`,sharedDnaEst:e=>`~${e} d'ADN partag\xE9 (est.)`,pathTab:(e,t)=>`Chemin ${e}/${t}`,showChartForPerson:"Centrer sur cette personne",zoomIn:"Zoom avant",zoomOut:"Zoom arri\xE8re",fitView:"Ajuster",searchNoMatches:"Aucun r\xE9sultat",secSearch:"Recherche de parent\xE9",secDisplay:"Affichage",settingMode:"Port\xE9e",settingModeClosest:"Sang + alliance",settingModeBlood:"Sang uniquement",settingModeAny:"Tout lien",settingViewLayout:"Disposition",settingViewAuto:"Automatique",settingViewGraph:"Graphe",settingViewTrail:"\xC9tapes",settingSiblingStyle:"Fratrie",settingSiblingViaParents:"Via les parents",settingSiblingDirect:"Lien direct",settingShowDates:"Afficher les dates",settingShowPortraits:"Afficher les portraits",settingShowEdgeLabels:"Libell\xE9s des \xE9tapes",settingShowGenGrid:"Rep\xE8res de g\xE9n\xE9ration",settingMaxPaths:"Chemins max.",stepFather:"p\xE8re",stepMother:"m\xE8re",stepParent:"parent",stepSon:"fils",stepDaughter:"fille",stepChild:"enfant",stepHusband:"\xE9poux",stepWife:"\xE9pouse",stepSpouse:"conjoint",sentenceIs:(e,t,n)=>`${t} : ${n} de ${e}.`,sentenceSamePerson:e=>`${e} est la m\xEAme personne.`}),es:Z({title:"Buscador de parentesco",personALabel:"De (Yo)",personBLabel:"A",personAPlaceholder:"Buscar persona inicial\u2026",personBPlaceholder:"Buscar segunda persona\u2026",swapTooltip:"Intercambiar personas",useRootTooltip:"Usar persona principal",followSelectedLabel:"Seguir selecci\xF3n",viewGraph:"Gr\xE1fico",viewTrail:"Pasos",copied:"Copiado",loading:"Buscando parentesco\u2026",noRelationshipFound:"No se encontr\xF3 parentesco.",noBloodRelationshipFound:"No se encontr\xF3 parentesco de sangre.",tryIncludingMarriages:"Incluir matrimonios",unknownName:"Desconocido",badgeCommonAncestor:"Ancestro com\xFAn",commonAncestorLabel:"Ancestro com\xFAn",degrees:e=>e===1?"1 paso":`${e} pasos`,marriages:e=>e===1?"1 matrimonio":`${e} matrimonios`,sharedDnaEst:e=>`~${e} ADN compartido (est.)`,pathTab:(e,t)=>`Ruta ${e}/${t}`,showChartForPerson:"Mostrar gr\xE1fico de esta persona",secSearch:"B\xFAsqueda de parentesco",secDisplay:"Visualizaci\xF3n",settingMode:"Alcance",settingModeClosest:"Sangre + alianza",settingModeBlood:"Solo sangre",settingModeAny:"Cualquier v\xEDnculo",settingViewLayout:"Dise\xF1o",settingViewAuto:"Autom\xE1tico",settingViewGraph:"Gr\xE1fico",settingViewTrail:"Pasos",settingSiblingStyle:"Hermanos",settingSiblingViaParents:"V\xEDa padres",settingSiblingDirect:"Enlace directo",settingShowDates:"Mostrar fechas",settingShowPortraits:"Mostrar retratos",settingShowEdgeLabels:"Etiquetas de pasos",settingShowGenGrid:"Gu\xEDas de generaci\xF3n",settingMaxPaths:"M\xE1x. rutas",stepFather:"padre",stepMother:"madre",stepParent:"progenitor",stepSon:"hijo",stepDaughter:"hija",stepChild:"hijo/a",stepHusband:"esposo",stepWife:"esposa",stepSpouse:"c\xF3nyuge",sentenceIs:(e,t,n)=>`${t} es ${n} de ${e}.`,sentenceSamePerson:e=>`${e} es la misma persona.`}),cs:Z({title:"Vyhled\xE1va\u010D p\u0159\xEDbuzenstv\xED",personALabel:"Od (J\xE1)",personBLabel:"K",followSelectedLabel:"Sledovat v\xFDb\u011Br",viewGraph:"Graf",viewTrail:"Kroky",copied:"Zkop\xEDrov\xE1no",loading:"Hled\xE1n\xED p\u0159\xEDbuzenstv\xED\u2026",noRelationshipFound:"Nebyl nalezen \u017E\xE1dn\xFD vztah.",noBloodRelationshipFound:"Nebylo nalezeno pokrevn\xED p\u0159\xEDbuzenstv\xED.",tryIncludingMarriages:"Zahrnout s\u0148atky",unknownName:"N.N.",badgeCommonAncestor:"Spole\u010Dn\xFD p\u0159edek",commonAncestorLabel:"Spole\u010Dn\xFD p\u0159edek",degrees:e=>e===1?"1 krok":e<=4?`${e} kroky`:`${e} krok\u016F`,pathTab:(e,t)=>`Cesta ${e}/${t}`,showChartForPerson:"Zobrazit strom pro tuto osobu",secSearch:"Hled\xE1n\xED p\u0159\xEDbuzenstv\xED",secDisplay:"Zobrazen\xED",settingMode:"Rozsah",settingModeClosest:"Pokrevn\xED a s\u0148atky",settingModeBlood:"Jen pokrevn\xED",settingModeAny:"Jak\xE1koli cesta",settingViewLayout:"Rozvr\u017Een\xED",settingViewAuto:"Automatick\xE9",settingViewGraph:"Graf",settingViewTrail:"Kroky",settingShowDates:"Zobrazit data",settingShowPortraits:"Zobrazit portr\xE9ty",settingShowEdgeLabels:"Popisky krok\u016F",settingShowGenGrid:"Linky generac\xED",settingMaxPaths:"Max. cest",stepFather:"otec",stepMother:"matka",stepParent:"rodi\u010D",stepSon:"syn",stepDaughter:"dcera",stepChild:"d\xEDt\u011B",stepHusband:"man\u017Eel",stepWife:"man\u017Eelka",stepSpouse:"partner",sentenceIs:(e,t,n)=>`${t} \u2014 ${n} (pro: ${e}).`,sentenceSamePerson:e=>`${e} je t\xE1\u017E osoba.`}),bg:Z({title:"\u0422\u044A\u0440\u0441\u0435\u043D\u0435 \u043D\u0430 \u0440\u043E\u0434\u0441\u0442\u0432\u043E",personALabel:"\u041E\u0442 (\u0410\u0437)",personBLabel:"\u0414\u043E",followSelectedLabel:"\u0421\u043B\u0435\u0434\u0432\u0430\u0439 \u0438\u0437\u0431\u043E\u0440\u0430",viewGraph:"\u0413\u0440\u0430\u0444\u0438\u043A\u0430",viewTrail:"\u0421\u0442\u044A\u043F\u043A\u0438",copied:"\u041A\u043E\u043F\u0438\u0440\u0430\u043D\u043E",loading:"\u0422\u044A\u0440\u0441\u0435\u043D\u0435 \u043D\u0430 \u0440\u043E\u0434\u0441\u0442\u0432\u043E\u2026",noRelationshipFound:"\u041D\u0435 \u0435 \u043D\u0430\u043C\u0435\u0440\u0435\u043D\u0430 \u0432\u0440\u044A\u0437\u043A\u0430.",noBloodRelationshipFound:"\u041D\u0435 \u0435 \u043D\u0430\u043C\u0435\u0440\u0435\u043D\u043E \u043A\u0440\u044A\u0432\u043D\u043E \u0440\u043E\u0434\u0441\u0442\u0432\u043E.",tryIncludingMarriages:"\u0412\u043A\u043B\u044E\u0447\u0438 \u0431\u0440\u0430\u043A\u043E\u0432\u0435",unknownName:"\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u0435\u043D",badgeCommonAncestor:"\u041E\u0431\u0449 \u043F\u0440\u0435\u0434\u044A\u043A",commonAncestorLabel:"\u041E\u0431\u0449 \u043F\u0440\u0435\u0434\u044A\u043A",pathTab:(e,t)=>`\u041F\u044A\u0442 ${e}/${t}`,secSearch:"\u0422\u044A\u0440\u0441\u0435\u043D\u0435 \u043D\u0430 \u0440\u043E\u0434\u0441\u0442\u0432\u043E",secDisplay:"\u0418\u0437\u0433\u043B\u0435\u0434",settingMode:"\u041E\u0431\u0445\u0432\u0430\u0442",settingModeClosest:"\u041A\u0440\u044A\u0432 + \u0431\u0440\u0430\u043A",settingModeBlood:"\u0421\u0430\u043C\u043E \u043A\u0440\u044A\u0432\u043D\u043E",settingModeAny:"\u0412\u0441\u044F\u043A\u0430 \u0432\u0440\u044A\u0437\u043A\u0430",settingViewLayout:"\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u0435",settingViewAuto:"\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E",settingViewGraph:"\u0413\u0440\u0430\u0444\u0438\u043A\u0430",settingViewTrail:"\u0421\u0442\u044A\u043F\u043A\u0438",settingShowDates:"\u041F\u043E\u043A\u0430\u0436\u0438 \u0434\u0430\u0442\u0438",settingShowPortraits:"\u041F\u043E\u043A\u0430\u0436\u0438 \u043F\u043E\u0440\u0442\u0440\u0435\u0442\u0438",settingShowEdgeLabels:"\u0415\u0442\u0438\u043A\u0435\u0442\u0438 \u043D\u0430 \u0441\u0442\u044A\u043F\u043A\u0438",settingShowGenGrid:"\u041B\u0438\u043D\u0438\u0438 \u043D\u0430 \u043F\u043E\u043A\u043E\u043B\u0435\u043D\u0438\u044F",settingMaxPaths:"\u041C\u0430\u043A\u0441. \u043F\u044A\u0442\u0438\u0449\u0430",stepFather:"\u0431\u0430\u0449\u0430",stepMother:"\u043C\u0430\u0439\u043A\u0430",stepParent:"\u0440\u043E\u0434\u0438\u0442\u0435\u043B",stepSon:"\u0441\u0438\u043D",stepDaughter:"\u0434\u044A\u0449\u0435\u0440\u044F",stepChild:"\u0434\u0435\u0442\u0435",stepHusband:"\u0441\u044A\u043F\u0440\u0443\u0433",stepWife:"\u0441\u044A\u043F\u0440\u0443\u0433\u0430",stepSpouse:"\u0441\u044A\u043F\u0440\u0443\u0433/\u0430",sentenceIs:(e,t,n)=>`${t} \u0435 ${n} \u043D\u0430 ${e}.`,sentenceSamePerson:e=>`${e} \u0435 \u0441\u044A\u0449\u043E\u0442\u043E \u043B\u0438\u0446\u0435.`}),fi:Z({title:"Sukulaisuushaku",personALabel:"Henkil\xF6st\xE4 (Min\xE4)",personBLabel:"Henkil\xF6\xF6n",followSelectedLabel:"Seuraa valittua",viewGraph:"Kaavio",viewTrail:"Askeleet",copied:"Kopioitu",loading:"Etsit\xE4\xE4n sukulaisuutta\u2026",noRelationshipFound:"Sukulaisuussuhdetta ei l\xF6ytynyt.",noBloodRelationshipFound:"Verisukulaisuutta ei l\xF6ytynyt.",tryIncludingMarriages:"Sis\xE4llyt\xE4 avioliitot",unknownName:"Tuntematon",badgeCommonAncestor:"Yhteinen esivanhempi",commonAncestorLabel:"Yhteinen esivanhempi",pathTab:(e,t)=>`Polku ${e}/${t}`,secSearch:"Sukulaisuushaku",secDisplay:"N\xE4ytt\xF6",settingMode:"Hakualue",settingModeClosest:"Veri + avioliitto",settingModeBlood:"Vain verisukulaiset",settingModeAny:"Mik\xE4 tahansa yhteys",settingViewLayout:"Asettelu",settingViewAuto:"Automaattinen",settingViewGraph:"Kaavio",settingViewTrail:"Askeleet",settingShowDates:"N\xE4yt\xE4 p\xE4iv\xE4m\xE4\xE4r\xE4t",settingShowPortraits:"N\xE4yt\xE4 muotokuvat",settingShowEdgeLabels:"N\xE4yt\xE4 askelselitteet",settingShowGenGrid:"Sukupolviviivat",settingMaxPaths:"Polkujen enimm\xE4ism\xE4\xE4r\xE4",stepFather:"is\xE4",stepMother:"\xE4iti",stepParent:"vanhempi",stepSon:"poika",stepDaughter:"tyt\xE4r",stepChild:"lapsi",stepHusband:"aviomies",stepWife:"vaimo",stepSpouse:"puoliso",sentenceIs:(e,t,n)=>`${t} \u2014 ${n} (${e}).`,sentenceSamePerson:e=>`${e} on sama henkil\xF6.`}),hu:Z({title:"Rokons\xE1gkeres\u0151",personALabel:"Kit\u0151l (\xC9n)",personBLabel:"Kihez",followSelectedLabel:"Kijel\xF6lt k\xF6vet\xE9se",viewGraph:"Grafikon",viewTrail:"L\xE9p\xE9sek",copied:"M\xE1solva",loading:"Rokons\xE1g keres\xE9se\u2026",noRelationshipFound:"Nem tal\xE1lhat\xF3 kapcsolat.",noBloodRelationshipFound:"Nem tal\xE1lhat\xF3 v\xE9r szerinti rokons\xE1g.",tryIncludingMarriages:"H\xE1zass\xE1gok bevon\xE1sa",unknownName:"Ismeretlen",badgeCommonAncestor:"K\xF6z\xF6s \u0151s",commonAncestorLabel:"K\xF6z\xF6s \u0151s",pathTab:(e,t)=>`\xDAtvonal ${e}/${t}`,secSearch:"Rokons\xE1g keres\xE9se",secDisplay:"Megjelen\xEDt\xE9s",settingMode:"Keres\xE9si k\xF6r",settingModeClosest:"V\xE9r + h\xE1zass\xE1g",settingModeBlood:"Csak v\xE9r szerinti",settingModeAny:"B\xE1rmilyen kapcsolat",settingViewLayout:"Elrendez\xE9s",settingViewAuto:"Automatikus",settingViewGraph:"Grafikon",settingViewTrail:"L\xE9p\xE9sek",settingShowDates:"D\xE1tumok megjelen\xEDt\xE9se",settingShowPortraits:"Portr\xE9k megjelen\xEDt\xE9se",settingShowEdgeLabels:"L\xE9p\xE9sc\xEDmk\xE9k",settingShowGenGrid:"Gener\xE1ci\xF3s vonalak",settingMaxPaths:"Max. \xFAtvonal",stepFather:"apa",stepMother:"anya",stepParent:"sz\xFCl\u0151",stepSon:"fia",stepDaughter:"l\xE1nya",stepChild:"gyermeke",stepHusband:"f\xE9rj",stepWife:"feles\xE9g",stepSpouse:"h\xE1zast\xE1rs",sentenceIs:(e,t,n)=>`${t} \u2014 ${n} (${e}).`,sentenceSamePerson:e=>`${e} ugyanaz a szem\xE9ly.`}),it:Z({title:"Calcolatore di parentela",personALabel:"Da (Io)",personBLabel:"A",followSelectedLabel:"Segui selezione",viewGraph:"Grafico",viewTrail:"Passaggi",copied:"Copiato",loading:"Ricerca parentela\u2026",noRelationshipFound:"Nessuna parentela trovata.",noBloodRelationshipFound:"Nessuna parentela di sangue trovata.",tryIncludingMarriages:"Includi matrimoni",unknownName:"Sconosciuto",badgeCommonAncestor:"Antenato comune",commonAncestorLabel:"Antenato comune",pathTab:(e,t)=>`Percorso ${e}/${t}`,secSearch:"Ricerca parentela",secDisplay:"Visualizzazione",settingMode:"Ambito",settingModeClosest:"Sangue + affinit\xE0",settingModeBlood:"Solo sangue",settingModeAny:"Qualsiasi legame",settingViewLayout:"Layout",settingViewAuto:"Automatico",settingViewGraph:"Grafico",settingViewTrail:"Passaggi",settingShowDates:"Mostra date",settingShowPortraits:"Mostra ritratti",settingShowEdgeLabels:"Etichette passaggi",settingShowGenGrid:"Guide generazioni",settingMaxPaths:"Percorsi max.",stepFather:"padre",stepMother:"madre",stepParent:"genitore",stepSon:"figlio",stepDaughter:"figlia",stepChild:"figlio/a",stepHusband:"marito",stepWife:"moglie",stepSpouse:"coniuge",sentenceIs:(e,t,n)=>`${t} \xE8 ${n} di ${e}.`,sentenceSamePerson:e=>`${e} \xE8 la stessa persona.`}),nl:Z({title:"Verwantschapszoeker",personALabel:"Van (Ik)",personBLabel:"Naar",followSelectedLabel:"Volg selectie",viewGraph:"Grafiek",viewTrail:"Stappen",copied:"Gekopieerd",loading:"Verwantschap zoeken\u2026",noRelationshipFound:"Geen verwantschap gevonden.",noBloodRelationshipFound:"Geen bloedverwantschap gevonden.",tryIncludingMarriages:"Huwelijken meenemen",unknownName:"Onbekend",badgeCommonAncestor:"Gemeenschappelijke voorouder",commonAncestorLabel:"Gemeenschappelijke voorouder",pathTab:(e,t)=>`Pad ${e}/${t}`,secSearch:"Verwantschap zoeken",secDisplay:"Weergave",settingMode:"Bereik",settingModeClosest:"Bloed + huwelijk",settingModeBlood:"Alleen bloed",settingModeAny:"Elke verbinding",settingViewLayout:"Indeling",settingViewAuto:"Automatisch",settingViewGraph:"Grafiek",settingViewTrail:"Stappen",settingShowDates:"Datums tonen",settingShowPortraits:"Portretten tonen",settingShowEdgeLabels:"Staplabels tonen",settingShowGenGrid:"Generatielijnen",settingMaxPaths:"Max. paden",stepFather:"vader",stepMother:"moeder",stepParent:"ouder",stepSon:"zoon",stepDaughter:"dochter",stepChild:"kind",stepHusband:"echtgenoot",stepWife:"echtgenote",stepSpouse:"partner",sentenceIs:(e,t,n)=>`${t} is ${n} van ${e}.`,sentenceSamePerson:e=>`${e} is dezelfde persoon.`}),pt:Z({title:"Localizador de parentesco",personALabel:"De (Eu)",personBLabel:"Para",followSelectedLabel:"Seguir sele\xE7\xE3o",viewGraph:"Gr\xE1fico",viewTrail:"Passos",copied:"Copiado",loading:"Calculando parentesco\u2026",noRelationshipFound:"Nenhum parentesco encontrado.",noBloodRelationshipFound:"Nenhum parentesco de sangue encontrado.",tryIncludingMarriages:"Incluir casamentos",unknownName:"Desconhecido",badgeCommonAncestor:"Ancestral comum",commonAncestorLabel:"Ancestral comum",pathTab:(e,t)=>`Caminho ${e}/${t}`,secSearch:"Busca de parentesco",secDisplay:"Exibi\xE7\xE3o",settingMode:"Escopo",settingModeClosest:"Sangue + afinidade",settingModeBlood:"Somente sangue",settingModeAny:"Qualquer conex\xE3o",settingViewLayout:"Layout",settingViewAuto:"Autom\xE1tico",settingViewGraph:"Gr\xE1fico",settingViewTrail:"Passos",settingShowDates:"Mostrar datas",settingShowPortraits:"Mostrar retratos",settingShowEdgeLabels:"R\xF3tulos dos passos",settingShowGenGrid:"Guias de gera\xE7\xE3o",settingMaxPaths:"M\xE1x. caminhos",stepFather:"pai",stepMother:"m\xE3e",stepParent:"genitor",stepSon:"filho",stepDaughter:"filha",stepChild:"filho(a)",stepHusband:"marido",stepWife:"esposa",stepSpouse:"c\xF4njuge",sentenceIs:(e,t,n)=>`${t} \xE9 ${n} de ${e}.`,sentenceSamePerson:e=>`${e} \xE9 a mesma pessoa.`}),ru:Z({title:"\u041F\u043E\u0438\u0441\u043A \u0440\u043E\u0434\u0441\u0442\u0432\u0430",personALabel:"\u041E\u0442 (\u042F)",personBLabel:"\u041A",followSelectedLabel:"\u0421\u043B\u0435\u0434\u0438\u0442\u044C \u0437\u0430 \u0432\u044B\u0431\u043E\u0440\u043E\u043C",viewGraph:"\u0413\u0440\u0430\u0444",viewTrail:"\u0428\u0430\u0433\u0438",copied:"\u0421\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D\u043E",loading:"\u041F\u043E\u0438\u0441\u043A \u0440\u043E\u0434\u0441\u0442\u0432\u0430\u2026",noRelationshipFound:"\u0421\u0432\u044F\u0437\u044C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430.",noBloodRelationshipFound:"\u041A\u0440\u043E\u0432\u043D\u043E\u0435 \u0440\u043E\u0434\u0441\u0442\u0432\u043E \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E.",tryIncludingMarriages:"\u0423\u0447\u0438\u0442\u044B\u0432\u0430\u0442\u044C \u0431\u0440\u0430\u043A\u0438",unknownName:"\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E",badgeCommonAncestor:"\u041E\u0431\u0449\u0438\u0439 \u043F\u0440\u0435\u0434\u043E\u043A",commonAncestorLabel:"\u041E\u0431\u0449\u0438\u0439 \u043F\u0440\u0435\u0434\u043E\u043A",pathTab:(e,t)=>`\u041F\u0443\u0442\u044C ${e}/${t}`,secSearch:"\u041F\u043E\u0438\u0441\u043A \u0440\u043E\u0434\u0441\u0442\u0432\u0430",secDisplay:"\u041E\u0442\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435",settingMode:"\u041E\u0431\u043B\u0430\u0441\u0442\u044C \u043F\u043E\u0438\u0441\u043A\u0430",settingModeClosest:"\u0420\u043E\u0434\u0441\u0442\u0432\u043E \u0438 \u0431\u0440\u0430\u043A\u0438",settingModeBlood:"\u0422\u043E\u043B\u044C\u043A\u043E \u043A\u0440\u043E\u0432\u043D\u043E\u0435",settingModeAny:"\u041B\u044E\u0431\u0430\u044F \u0441\u0432\u044F\u0437\u044C",settingViewLayout:"\u0412\u0438\u0434",settingViewAuto:"\u0410\u0432\u0442\u043E",settingViewGraph:"\u0413\u0440\u0430\u0444",settingViewTrail:"\u0428\u0430\u0433\u0438",settingShowDates:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0434\u0430\u0442\u044B",settingShowPortraits:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u043F\u043E\u0440\u0442\u0440\u0435\u0442\u044B",settingShowEdgeLabels:"\u041F\u043E\u0434\u043F\u0438\u0441\u0438 \u0448\u0430\u0433\u043E\u0432",settingShowGenGrid:"\u041B\u0438\u043D\u0438\u0438 \u043F\u043E\u043A\u043E\u043B\u0435\u043D\u0438\u0439",settingMaxPaths:"\u041C\u0430\u043A\u0441. \u043F\u0443\u0442\u0435\u0439",stepFather:"\u043E\u0442\u0435\u0446",stepMother:"\u043C\u0430\u0442\u044C",stepParent:"\u0440\u043E\u0434\u0438\u0442\u0435\u043B\u044C",stepSon:"\u0441\u044B\u043D",stepDaughter:"\u0434\u043E\u0447\u044C",stepChild:"\u0440\u0435\u0431\u0451\u043D\u043E\u043A",stepHusband:"\u043C\u0443\u0436",stepWife:"\u0436\u0435\u043D\u0430",stepSpouse:"\u0441\u0443\u043F\u0440\u0443\u0433(\u0430)",sentenceIs:(e,t,n)=>`${t} \u2014 ${n} (\u0434\u043B\u044F: ${e}).`,sentenceSamePerson:e=>`${e} \u2014 \u0442\u043E\u0442 \u0436\u0435 \u0447\u0435\u043B\u043E\u0432\u0435\u043A.`}),sv:Z({title:"Sl\xE4ktskapss\xF6kare",personALabel:"Fr\xE5n (Jag)",personBLabel:"Till",followSelectedLabel:"F\xF6lj vald",viewGraph:"Graf",viewTrail:"Steg",copied:"Kopierat",loading:"S\xF6ker sl\xE4ktskap\u2026",noRelationshipFound:"Inget sl\xE4ktskap hittades.",noBloodRelationshipFound:"Inget blodsband hittades.",tryIncludingMarriages:"Inkludera gifterm\xE5l",unknownName:"Ok\xE4nd",badgeCommonAncestor:"Gemensam ana",commonAncestorLabel:"Gemensam ana",pathTab:(e,t)=>`V\xE4g ${e}/${t}`,secSearch:"Sl\xE4ktskapss\xF6kning",secDisplay:"Visning",settingMode:"Omfattning",settingModeClosest:"Blod- & ingifta",settingModeBlood:"Endast blodsband",settingModeAny:"Valfri koppling",settingViewLayout:"Layout",settingViewAuto:"Automatisk",settingViewGraph:"Graf",settingViewTrail:"Steg",settingShowDates:"Visa datum",settingShowPortraits:"Visa portr\xE4tt",settingShowEdgeLabels:"Visa stegm\xE4rken",settingShowGenGrid:"Generationslinjer",settingMaxPaths:"Max antal v\xE4gar",stepFather:"far",stepMother:"mor",stepParent:"f\xF6r\xE4lder",stepSon:"son",stepDaughter:"dotter",stepChild:"barn",stepHusband:"make",stepWife:"maka",stepSpouse:"partner",sentenceIs:(e,t,n)=>`${t} \xE4r ${n} till ${e}.`,sentenceSamePerson:e=>`${e} \xE4r samma person.`}),uk:Z({title:"\u041F\u043E\u0448\u0443\u043A \u0441\u043F\u043E\u0440\u0456\u0434\u043D\u0435\u043D\u043E\u0441\u0442\u0456",personALabel:"\u0412\u0456\u0434 (\u042F)",personBLabel:"\u0414\u043E",followSelectedLabel:"\u0421\u0442\u0435\u0436\u0438\u0442\u0438 \u0437\u0430 \u0432\u0438\u0431\u043E\u0440\u043E\u043C",viewGraph:"\u0413\u0440\u0430\u0444",viewTrail:"\u041A\u0440\u043E\u043A\u0438",copied:"\u0421\u043A\u043E\u043F\u0456\u0439\u043E\u0432\u0430\u043D\u043E",loading:"\u041F\u043E\u0448\u0443\u043A \u0441\u043F\u043E\u0440\u0456\u0434\u043D\u0435\u043D\u043E\u0441\u0442\u0456\u2026",noRelationshipFound:"\u0417\u0432\u02BC\u044F\u0437\u043E\u043A \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E.",noBloodRelationshipFound:"\u041A\u0440\u043E\u0432\u043D\u043E\u0457 \u0441\u043F\u043E\u0440\u0456\u0434\u043D\u0435\u043D\u043E\u0441\u0442\u0456 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E.",tryIncludingMarriages:"\u0412\u0440\u0430\u0445\u0443\u0432\u0430\u0442\u0438 \u0448\u043B\u044E\u0431\u0438",unknownName:"\u041D\u0435\u0432\u0456\u0434\u043E\u043C\u043E",badgeCommonAncestor:"\u0421\u043F\u0456\u043B\u044C\u043D\u0438\u0439 \u043F\u0440\u0435\u0434\u043E\u043A",commonAncestorLabel:"\u0421\u043F\u0456\u043B\u044C\u043D\u0438\u0439 \u043F\u0440\u0435\u0434\u043E\u043A",pathTab:(e,t)=>`\u0428\u043B\u044F\u0445 ${e}/${t}`,secSearch:"\u041F\u043E\u0448\u0443\u043A \u0441\u043F\u043E\u0440\u0456\u0434\u043D\u0435\u043D\u043E\u0441\u0442\u0456",secDisplay:"\u0412\u0456\u0434\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F",settingMode:"\u041E\u0431\u0441\u044F\u0433 \u043F\u043E\u0448\u0443\u043A\u0443",settingModeClosest:"\u0421\u043F\u043E\u0440\u0456\u0434\u043D\u0435\u043D\u0456\u0441\u0442\u044C \u0456 \u0448\u043B\u044E\u0431\u0438",settingModeBlood:"\u041B\u0438\u0448\u0435 \u043A\u0440\u043E\u0432\u043D\u0430",settingModeAny:"\u0411\u0443\u0434\u044C-\u044F\u043A\u0438\u0439 \u0437\u0432\u02BC\u044F\u0437\u043E\u043A",settingViewLayout:"\u041C\u0430\u043A\u0435\u0442",settingViewAuto:"\u0410\u0432\u0442\u043E",settingViewGraph:"\u0413\u0440\u0430\u0444",settingViewTrail:"\u041A\u0440\u043E\u043A\u0438",settingShowDates:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0434\u0430\u0442\u0438",settingShowPortraits:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u043F\u043E\u0440\u0442\u0440\u0435\u0442\u0438",settingShowEdgeLabels:"\u041F\u0456\u0434\u043F\u0438\u0441\u0438 \u043A\u0440\u043E\u043A\u0456\u0432",settingShowGenGrid:"\u041B\u0456\u043D\u0456\u0457 \u043F\u043E\u043A\u043E\u043B\u0456\u043D\u044C",settingMaxPaths:"\u041C\u0430\u043A\u0441. \u0448\u043B\u044F\u0445\u0456\u0432",stepFather:"\u0431\u0430\u0442\u044C\u043A\u043E",stepMother:"\u043C\u0430\u0442\u0438",stepParent:"\u0431\u0430\u0442\u044C\u043A\u043E/\u043C\u0430\u0442\u0438",stepSon:"\u0441\u0438\u043D",stepDaughter:"\u0434\u043E\u0447\u043A\u0430",stepChild:"\u0434\u0438\u0442\u0438\u043D\u0430",stepHusband:"\u0447\u043E\u043B\u043E\u0432\u0456\u043A",stepWife:"\u0434\u0440\u0443\u0436\u0438\u043D\u0430",stepSpouse:"\u043F\u043E\u0434\u0440\u0443\u0436\u0436\u044F",sentenceIs:(e,t,n)=>`${t} \u2014 ${n} (\u0434\u043B\u044F: ${e}).`,sentenceSamePerson:e=>`${e} \u2014 \u0442\u0430 \u0441\u0430\u043C\u0430 \u043E\u0441\u043E\u0431\u0430.`})};function Ee(e){let t=(e??"en").trim().toLowerCase().split(/[-_.@]/)[0]??"en";return tn.includes(t)?t:"en"}function U(e){return rn[Ee(e)]}var ee={mode:"closest",viewLayout:"auto",siblingStyle:"via-parents",showDates:!0,showPortraits:!0,showEdgeLabels:!0,showGenGrid:!0,maxPaths:5};function Me(e){let t=U(e);return{sections:[{id:"search",title:t.secSearch,fields:[{key:"mode",type:"select",label:t.settingMode,default:ee.mode,options:[{value:"closest",label:t.settingModeClosest},{value:"blood",label:t.settingModeBlood},{value:"any",label:t.settingModeAny}]},{key:"viewLayout",type:"select",label:t.settingViewLayout,default:ee.viewLayout,options:[{value:"auto",label:t.settingViewAuto},{value:"graph",label:t.settingViewGraph},{value:"trail",label:t.settingViewTrail}]},{key:"siblingStyle",type:"select",label:t.settingSiblingStyle,default:ee.siblingStyle,options:[{value:"via-parents",label:t.settingSiblingViaParents},{value:"direct",label:t.settingSiblingDirect}]},{key:"showDates",type:"boolean",label:t.settingShowDates,default:ee.showDates}]},{id:"display",title:t.secDisplay,fields:[{key:"showPortraits",type:"boolean",label:t.settingShowPortraits,default:ee.showPortraits},{key:"showEdgeLabels",type:"boolean",label:t.settingShowEdgeLabels,default:ee.showEdgeLabels},{key:"showGenGrid",type:"boolean",label:t.settingShowGenGrid,default:ee.showGenGrid},{key:"maxPaths",type:"number",label:t.settingMaxPaths,default:ee.maxPaths,min:1,max:10,step:1}]}]}}function L(e,t,n,r){return e==="M"?t:e==="F"?n:r}function Ce(e){let t=e%100;if(t>=11&&t<=13)return`${e}th`;let n=e%10;return n===1?`${e}st`:n===2?`${e}nd`:n===3?`${e}rd`:`${e}th`}function sn(e){return e<=0?"":e===1?"once removed":e===2?"twice removed":e===3?"3 times removed":`${e} times removed`}function me(e){return e<=0?"":e===1?"great-":`${Ce(e)} great-`}function Be(e){switch(e.kind){case"self":return"same person";case"direct-ancestor":{if(e.generations===1)return L(e.targetSex,"father","mother","parent");let t=L(e.targetSex,"grandfather","grandmother","grandparent");return`${me(e.generations-2)}${t}`}case"direct-descendant":{if(e.generations===1)return L(e.targetSex,"son","daughter","child");let t=L(e.targetSex,"grandson","granddaughter","grandchild");return`${me(e.generations-2)}${t}`}case"sibling":return`${e.isHalf?"half-":""}${L(e.targetSex,"brother","sister","sibling")}`;case"aunt-uncle":{let t=e.isHalf?"half-":"",n=L(e.targetSex,"uncle","aunt","aunt/uncle");return e.generationsUp===2?`${t}${n}`:`${t}${me(e.generationsUp-2)}${n}`}case"niece-nephew":{let t=e.isHalf?"half-":"",n=L(e.targetSex,"nephew","niece","niece/nephew");return e.generationsDown===2?`${t}${n}`:e.generationsDown===3?`${t}grand-${n}`:`${t}${me(e.generationsDown-3)}grand-${n}`}case"cousin":{let t=e.isHalf?"half ":"",n=`${Ce(e.degree)} cousin`,r=sn(e.removed);return r?`${t}${n} ${r}`:`${t}${n}`}case"spouse":return L(e.targetSex,"husband","wife","spouse");case"parent-in-law":{if(e.generations===1)return L(e.targetSex,"father-in-law","mother-in-law","parent-in-law");let t=L(e.targetSex,"grandfather-in-law","grandmother-in-law","grandparent-in-law");return`${me(e.generations-2)}${t}`}case"child-in-law":return L(e.targetSex,"son-in-law","daughter-in-law","child-in-law");case"sibling-in-law":return L(e.targetSex,"brother-in-law","sister-in-law","sibling-in-law");case"step-parent":return L(e.targetSex,"stepfather","stepmother","stepparent");case"step-child":return L(e.targetSex,"stepson","stepdaughter","stepchild");case"step-sibling":return L(e.targetSex,"stepbrother","stepsister","stepsibling");case"composed-in-law":{let t=L(e.spouseSex,"husband","wife","spouse"),n=Be(e.blood);return e.order==="spouse-then-blood"?`${t}'s ${n}`:`${n}'s ${t}`}case"connection":return`${e.degrees===1?"1st-degree":`${Ce(e.degrees)}-degree`} connection`}}function se(e){return e<=0?"":e<=3?"pra".repeat(e):`${e}\xD7 pra-`}function on(e){switch(e.kind){case"spouse":return L(e.targetSex,"m\u0119\u017Ca","\u017Cony","ma\u0142\u017Conka");case"direct-ancestor":return e.generations===1?L(e.targetSex,"ojca","matki","rodzica"):`${se(e.generations-2)}${L(e.targetSex,"dziadka","babci","dziadka/babci")}`;case"direct-descendant":return e.generations===1?L(e.targetSex,"syna","c\xF3rki","dziecka"):`${se(e.generations-2)}${L(e.targetSex,"wnuka","wnuczki","wnuka/wnuczki")}`;case"sibling":return`${e.isHalf?e.targetSex==="F"?"przyrodniej ":"przyrodniego ":""}${L(e.targetSex,"brata","siostry","rodze\u0144stwa")}`;case"aunt-uncle":{let t=se(e.generationsUp-2);if(e.targetSex==="M"){let n=e.lineage==="paternal"?"stryja":"wuja";return`${t}${n}`}return e.targetSex==="F"?`${t}ciotki`:`${t}wuja/ciotki`}case"niece-nephew":return`${se(e.generationsDown-2)}${L(e.targetSex,"siostrze\u0144ca/bratanka","siostrzenicy/bratanicy","siostrze\u0144ca/siostrzenicy")}`;case"cousin":{let t=L(e.targetSex,"kuzyna","kuzynki","kuzyna/kuzynki");return e.degree===1&&e.removed===0?t:`${t} (${e.degree}. st.${e.removed>0?`, \xB1${e.removed} pok.`:""})`}default:return Re(e)}}function Re(e){switch(e.kind){case"self":return"ta sama osoba";case"direct-ancestor":{if(e.generations===1)return L(e.targetSex,"ojciec","matka","rodzic");let t=L(e.targetSex,"dziadek","babcia","dziadek/babcia");return`${se(e.generations-2)}${t}`}case"direct-descendant":{if(e.generations===1)return L(e.targetSex,"syn","c\xF3rka","dziecko");let t=L(e.targetSex,"wnuk","wnuczka","wnuk/wnuczka");return`${se(e.generations-2)}${t}`}case"sibling":return e.isHalf?L(e.targetSex,"brat przyrodni","siostra przyrodnia","rodze\u0144stwo przyrodnie"):L(e.targetSex,"brat","siostra","rodze\u0144stwo");case"aunt-uncle":{let t=se(e.generationsUp-2),n=e.isHalf?" (przyrodnie)":"";if(e.targetSex==="M"){let r=e.lineage==="paternal"?"stryj":"wuj";return`${t}${r}${n}`}return e.targetSex==="F"?`${t}ciotka${n}`:`${t}wuj/ciotka${n}`}case"niece-nephew":{let t=se(e.generationsDown-2),n=e.isHalf?" (przyrodnie)":"";return`${t}${L(e.targetSex,"bratanek / siostrzeniec","bratanica / siostrzenica","dziecko rodze\u0144stwa")}${n}`}case"cousin":{let t=e.isHalf?" (przyrodnie)":"",n=L(e.targetSex,"kuzyn","kuzynka","kuzyn/kuzynka");if(e.removed===0)return e.degree===1?`${n}${t}`:`${n} ${e.degree}. stopnia${t}`;if(e.degree===1&&e.removed===1)return e.removedDirection==="up"?`${n} rodzica${t}`:`${L(e.targetSex,"syn","c\xF3rka","dziecko")} kuzyna/kuzynki${t}`;let r=e.removedDirection==="up"?`+${e.removed}`:`-${e.removed}`;return`${n} ${e.degree}. stopnia (${r} pok.)${t}`}case"spouse":return L(e.targetSex,"m\u0105\u017C","\u017Cona","ma\u0142\u017Conek");case"parent-in-law":return L(e.targetSex,"te\u015B\u0107","te\u015Bciowa","te\u015B\u0107/te\u015Bciowa");case"child-in-law":return L(e.targetSex,"zi\u0119\u0107","synowa","zi\u0119\u0107/synowa");case"sibling-in-law":return L(e.targetSex,"szwagier","szwagierka","szwagier/szwagierka");case"step-parent":return L(e.targetSex,"ojczym","macocha","ojczym/macocha");case"step-child":return L(e.targetSex,"pasierb","pasierbica","pasierb/pasierbica");case"step-sibling":return L(e.targetSex,"brat przybrany","siostra przybrana","rodze\u0144stwo przybrane");case"composed-in-law":{if(e.order==="spouse-then-blood"){let n=L(e.spouseSex,"m\u0119\u017Ca","\u017Cony","ma\u0142\u017Conka");return`${Re(e.blood)} ${n}`}return`${L(e.targetSex,"m\u0105\u017C","\u017Cona","ma\u0142\u017Conek")} ${on(e.blood)}`}case"connection":return`po\u0142\u0105czenie ${e.degrees}. stopnia`}}var an={de:{self:"dieselbe Person",father:"Vater",mother:"Mutter",parent:"Elternteil",grandfather:"Gro\xDFvater",grandmother:"Gro\xDFmutter",grandparent:"Gro\xDFelternteil",greatPrefix:e=>e===1?"Ur":`${e}\xD7 Ur-`,son:"Sohn",daughter:"Tochter",child:"Kind",grandson:"Enkel",granddaughter:"Enkelin",grandchild:"Enkelkind",brother:"Bruder",sister:"Schwester",sibling:"Geschwister",halfPrefix:"Halb",uncle:"Onkel",aunt:"Tante",auntUncle:"Onkel/Tante",nephew:"Neffe",niece:"Nichte",nieceNephew:"Neffe/Nichte",cousinM:"Cousin",cousinF:"Cousine",cousinN:"Cousin/Cousine",husband:"Ehemann",wife:"Ehefrau",spouse:"Ehepartner",fatherInLaw:"Schwiegervater",motherInLaw:"Schwiegermutter",parentInLaw:"Schwiegerelternteil",sonInLaw:"Schwiegersohn",daughterInLaw:"Schwiegertochter",childInLaw:"Schwiegerkind",brotherInLaw:"Schwager",sisterInLaw:"Schw\xE4gerin",siblingInLaw:"Schwager/Schw\xE4gerin",stepfather:"Stiefvater",stepmother:"Stiefmutter",stepparent:"Stiefelternteil",stepson:"Stiefsohn",stepdaughter:"Stieftochter",stepchild:"Stiefkind",stepbrother:"Stiefbruder",stepsister:"Stiefschwester",stepsibling:"Stiefgeschwister",compose:(e,t)=>`${e} (${t})`,connection:e=>`Verbindung (${e}. Grad)`},fr:{self:"m\xEAme personne",father:"p\xE8re",mother:"m\xE8re",parent:"parent",grandfather:"grand-p\xE8re",grandmother:"grand-m\xE8re",grandparent:"grand-parent",greatPrefix:e=>e===1?"arri\xE8re-":`${e}\xD7 arri\xE8re-`,son:"fils",daughter:"fille",child:"enfant",grandson:"petit-fils",granddaughter:"petite-fille",grandchild:"petit-enfant",brother:"fr\xE8re",sister:"s\u0153ur",sibling:"fr\xE8re/s\u0153ur",halfPrefix:"demi-",uncle:"oncle",aunt:"tante",auntUncle:"oncle/tante",nephew:"neveu",niece:"ni\xE8ce",nieceNephew:"neveu/ni\xE8ce",cousinM:"cousin",cousinF:"cousine",cousinN:"cousin(e)",husband:"\xE9poux",wife:"\xE9pouse",spouse:"conjoint",fatherInLaw:"beau-p\xE8re",motherInLaw:"belle-m\xE8re",parentInLaw:"beau-parent",sonInLaw:"gendre",daughterInLaw:"belle-fille",childInLaw:"beau-fils/belle-fille",brotherInLaw:"beau-fr\xE8re",sisterInLaw:"belle-s\u0153ur",siblingInLaw:"beau-fr\xE8re/belle-s\u0153ur",stepfather:"beau-p\xE8re",stepmother:"belle-m\xE8re",stepparent:"beau-parent",stepson:"beau-fils",stepdaughter:"belle-fille",stepchild:"bel-enfant",stepbrother:"demi-fr\xE8re par alliance",stepsister:"demi-s\u0153ur par alliance",stepsibling:"fr\xE8re/s\u0153ur par alliance",compose:(e,t)=>`${e} de ${t}`,connection:e=>`lien au ${e}e degr\xE9`},es:{self:"la misma persona",father:"padre",mother:"madre",parent:"progenitor",grandfather:"abuelo",grandmother:"abuela",grandparent:"abuelo/a",greatPrefix:e=>e===1?"bis":e===2?"tatar":`${e}\xD7 bis`,son:"hijo",daughter:"hija",child:"hijo/a",grandson:"nieto",granddaughter:"nieta",grandchild:"nieto/a",brother:"hermano",sister:"hermana",sibling:"hermano/a",halfPrefix:"medio ",uncle:"t\xEDo",aunt:"t\xEDa",auntUncle:"t\xEDo/a",nephew:"sobrino",niece:"sobrina",nieceNephew:"sobrino/a",cousinM:"primo",cousinF:"prima",cousinN:"primo/a",husband:"esposo",wife:"esposa",spouse:"c\xF3nyuge",fatherInLaw:"suegro",motherInLaw:"suegra",parentInLaw:"suegro/a",sonInLaw:"yerno",daughterInLaw:"nuera",childInLaw:"yerno/nuera",brotherInLaw:"cu\xF1ado",sisterInLaw:"cu\xF1ada",siblingInLaw:"cu\xF1ado/a",stepfather:"padrastro",stepmother:"madrastra",stepparent:"padrastro/madrastra",stepson:"hijastro",stepdaughter:"hijastra",stepchild:"hijastro/a",stepbrother:"hermanastro",stepsister:"hermanastra",stepsibling:"hermanastro/a",compose:(e,t)=>`${e} de ${t}`,connection:e=>`conexi\xF3n de ${e}.\xBA grado`},cs:{self:"t\xE1\u017E osoba",father:"otec",mother:"matka",parent:"rodi\u010D",grandfather:"d\u011Bde\u010Dek",grandmother:"babi\u010Dka",grandparent:"prarodi\u010D",greatPrefix:e=>e<=3?"pra".repeat(e):`${e}\xD7 pra-`,son:"syn",daughter:"dcera",child:"d\xEDt\u011B",grandson:"vnuk",granddaughter:"vnu\u010Dka",grandchild:"vnou\u010De",brother:"bratr",sister:"sestra",sibling:"sourozenec",halfPrefix:"nevlastn\xED ",uncle:"str\xFDc",aunt:"teta",auntUncle:"str\xFDc/teta",nephew:"synovec",niece:"nete\u0159",nieceNephew:"synovec/nete\u0159",cousinM:"bratranec",cousinF:"sest\u0159enice",cousinN:"bratranec/sest\u0159enice",husband:"man\u017Eel",wife:"man\u017Eelka",spouse:"partner",fatherInLaw:"tch\xE1n",motherInLaw:"tchyn\u011B",parentInLaw:"tch\xE1n/tchyn\u011B",sonInLaw:"ze\u0165",daughterInLaw:"snacha",childInLaw:"ze\u0165/snacha",brotherInLaw:"\u0161vagr",sisterInLaw:"\u0161vagrov\xE1",siblingInLaw:"\u0161vagr/\u0161vagrov\xE1",stepfather:"ot\u010D\xEDm",stepmother:"macecha",stepparent:"nevlastn\xED rodi\u010D",stepson:"nevlastn\xED syn",stepdaughter:"nevlastn\xED dcera",stepchild:"nevlastn\xED d\xEDt\u011B",stepbrother:"nevlastn\xED bratr",stepsister:"nevlastn\xED sestra",stepsibling:"nevlastn\xED sourozenec",compose:(e,t)=>`${e} (${t})`,connection:e=>`spojen\xED ${e}. stupn\u011B`},it:{self:"stessa persona",father:"padre",mother:"madre",parent:"genitore",grandfather:"nonno",grandmother:"nonna",grandparent:"nonno/a",greatPrefix:e=>e===1?"bis":`${e}\xD7 bis`,son:"figlio",daughter:"figlia",child:"figlio/a",grandson:"nipote",granddaughter:"nipote",grandchild:"nipote",brother:"fratello",sister:"sorella",sibling:"fratello/sorella",halfPrefix:"fratellastro/sorellastra \xB7 ",uncle:"zio",aunt:"zia",auntUncle:"zio/a",nephew:"nipote",niece:"nipote",nieceNephew:"nipote",cousinM:"cugino",cousinF:"cugina",cousinN:"cugino/a",husband:"marito",wife:"moglie",spouse:"coniuge",fatherInLaw:"suocero",motherInLaw:"suocera",parentInLaw:"suocero/a",sonInLaw:"genero",daughterInLaw:"nuora",childInLaw:"genero/nuora",brotherInLaw:"cognato",sisterInLaw:"cognata",siblingInLaw:"cognato/a",stepfather:"patrigno",stepmother:"matrigna",stepparent:"genitore acquisito",stepson:"figliastro",stepdaughter:"figliastra",stepchild:"figliastro/a",stepbrother:"fratellastro",stepsister:"sorellastra",stepsibling:"fratellastro/sorellastra",compose:(e,t)=>`${e} di ${t}`,connection:e=>`legame di ${e}\xB0 grado`},nl:{self:"dezelfde persoon",father:"vader",mother:"moeder",parent:"ouder",grandfather:"grootvader",grandmother:"grootmoeder",grandparent:"grootouder",greatPrefix:e=>e===1?"over":`${e}\xD7 over-`,son:"zoon",daughter:"dochter",child:"kind",grandson:"kleinzoon",granddaughter:"kleindochter",grandchild:"kleinkind",brother:"broer",sister:"zus",sibling:"broer/zus",halfPrefix:"half",uncle:"oom",aunt:"tante",auntUncle:"oom/tante",nephew:"neef",niece:"nicht",nieceNephew:"neef/nicht",cousinM:"neef",cousinF:"nicht",cousinN:"neef/nicht",husband:"echtgenoot",wife:"echtgenote",spouse:"partner",fatherInLaw:"schoonvader",motherInLaw:"schoonmoeder",parentInLaw:"schoonouder",sonInLaw:"schoonzoon",daughterInLaw:"schoondochter",childInLaw:"schoonkind",brotherInLaw:"zwager",sisterInLaw:"schoonzus",siblingInLaw:"zwager/schoonzus",stepfather:"stiefvader",stepmother:"stiefmoeder",stepparent:"stiefouder",stepson:"stiefzoon",stepdaughter:"stiefdochter",stepchild:"stiefkind",stepbrother:"stiefbroer",stepsister:"stiefzus",stepsibling:"stiefbroer/stiefzus",compose:(e,t)=>`${e} van ${t}`,connection:e=>`verbinding (${e}e graad)`},pt:{self:"mesma pessoa",father:"pai",mother:"m\xE3e",parent:"genitor",grandfather:"av\xF4",grandmother:"av\xF3",grandparent:"av\xF4/av\xF3",greatPrefix:e=>e===1?"bis":e===2?"tris":`${e}\xD7 bis`,son:"filho",daughter:"filha",child:"filho(a)",grandson:"neto",granddaughter:"neta",grandchild:"neto(a)",brother:"irm\xE3o",sister:"irm\xE3",sibling:"irm\xE3o/irm\xE3",halfPrefix:"meio-",uncle:"tio",aunt:"tia",auntUncle:"tio/tia",nephew:"sobrinho",niece:"sobrinha",nieceNephew:"sobrinho(a)",cousinM:"primo",cousinF:"prima",cousinN:"primo(a)",husband:"marido",wife:"esposa",spouse:"c\xF4njuge",fatherInLaw:"sogro",motherInLaw:"sogra",parentInLaw:"sogro(a)",sonInLaw:"genro",daughterInLaw:"nora",childInLaw:"genro/nora",brotherInLaw:"cunhado",sisterInLaw:"cunhada",siblingInLaw:"cunhado(a)",stepfather:"padrasto",stepmother:"madrasta",stepparent:"padrasto/madrasta",stepson:"enteado",stepdaughter:"enteada",stepchild:"enteado(a)",stepbrother:"meio-irm\xE3o",stepsister:"meia-irm\xE3",stepsibling:"meio-irm\xE3o(\xE3)",compose:(e,t)=>`${e} de ${t}`,connection:e=>`conex\xE3o de ${e}\xBA grau`},sv:{self:"samma person",father:"far",mother:"mor",parent:"f\xF6r\xE4lder",grandfather:"farfar/morfar",grandmother:"farmor/mormor",grandparent:"far-/morf\xF6r\xE4lder",greatPrefix:e=>e===1?"gammel":`${e}\xD7 gammel-`,son:"son",daughter:"dotter",child:"barn",grandson:"barnbarn (son)",granddaughter:"barnbarn (dotter)",grandchild:"barnbarn",brother:"bror",sister:"syster",sibling:"syskon",halfPrefix:"halv",uncle:"farbror/morbror",aunt:"faster/moster",auntUncle:"far-/morbror eller faster/moster",nephew:"brorson/systerson",niece:"brorsdotter/systerdotter",nieceNephew:"syskonbarn",cousinM:"kusin",cousinF:"kusin",cousinN:"kusin",husband:"make",wife:"maka",spouse:"partner",fatherInLaw:"sv\xE4rfar",motherInLaw:"sv\xE4rmor",parentInLaw:"sv\xE4rf\xF6r\xE4lder",sonInLaw:"sv\xE4rson",daughterInLaw:"sv\xE4rdotter",childInLaw:"sv\xE4rbarn",brotherInLaw:"sv\xE5ger",sisterInLaw:"sv\xE4gerska",siblingInLaw:"sv\xE5ger/sv\xE4gerska",stepfather:"styvfar",stepmother:"styvmor",stepparent:"styvf\xF6r\xE4lder",stepson:"styvson",stepdaughter:"styvdotter",stepchild:"styvbarn",stepbrother:"styvbror",stepsister:"styvsyster",stepsibling:"styvsyskon",compose:(e,t)=>`${t}s ${e}`,connection:e=>`koppling (${e} steg)`},ru:{self:"\u0442\u043E\u0442 \u0436\u0435 \u0447\u0435\u043B\u043E\u0432\u0435\u043A",father:"\u043E\u0442\u0435\u0446",mother:"\u043C\u0430\u0442\u044C",parent:"\u0440\u043E\u0434\u0438\u0442\u0435\u043B\u044C",grandfather:"\u0434\u0435\u0434\u0443\u0448\u043A\u0430",grandmother:"\u0431\u0430\u0431\u0443\u0448\u043A\u0430",grandparent:"\u0434\u0435\u0434\u0443\u0448\u043A\u0430/\u0431\u0430\u0431\u0443\u0448\u043A\u0430",greatPrefix:e=>e<=3?"\u043F\u0440\u0430".repeat(e):`${e}\xD7 \u043F\u0440\u0430-`,son:"\u0441\u044B\u043D",daughter:"\u0434\u043E\u0447\u044C",child:"\u0440\u0435\u0431\u0451\u043D\u043E\u043A",grandson:"\u0432\u043D\u0443\u043A",granddaughter:"\u0432\u043D\u0443\u0447\u043A\u0430",grandchild:"\u0432\u043D\u0443\u043A/\u0432\u043D\u0443\u0447\u043A\u0430",brother:"\u0431\u0440\u0430\u0442",sister:"\u0441\u0435\u0441\u0442\u0440\u0430",sibling:"\u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",halfPrefix:"\u0441\u0432\u043E\u0434\u043D\u044B\u0439/\u0435\u0434\u0438\u043D\u043E\u043A\u0440\u043E\u0432\u043D\u044B\u0439 ",uncle:"\u0434\u044F\u0434\u044F",aunt:"\u0442\u0451\u0442\u044F",auntUncle:"\u0434\u044F\u0434\u044F/\u0442\u0451\u0442\u044F",nephew:"\u043F\u043B\u0435\u043C\u044F\u043D\u043D\u0438\u043A",niece:"\u043F\u043B\u0435\u043C\u044F\u043D\u043D\u0438\u0446\u0430",nieceNephew:"\u043F\u043B\u0435\u043C\u044F\u043D\u043D\u0438\u043A/\u043F\u043B\u0435\u043C\u044F\u043D\u043D\u0438\u0446\u0430",cousinM:"\u0434\u0432\u043E\u044E\u0440\u043E\u0434\u043D\u044B\u0439 \u0431\u0440\u0430\u0442",cousinF:"\u0434\u0432\u043E\u044E\u0440\u043E\u0434\u043D\u0430\u044F \u0441\u0435\u0441\u0442\u0440\u0430",cousinN:"\u0434\u0432\u043E\u044E\u0440\u043E\u0434\u043D\u044B\u0439 \u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",husband:"\u043C\u0443\u0436",wife:"\u0436\u0435\u043D\u0430",spouse:"\u0441\u0443\u043F\u0440\u0443\u0433(\u0430)",fatherInLaw:"\u0442\u0435\u0441\u0442\u044C/\u0441\u0432\u0451\u043A\u043E\u0440",motherInLaw:"\u0442\u0451\u0449\u0430/\u0441\u0432\u0435\u043A\u0440\u043E\u0432\u044C",parentInLaw:"\u0440\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0441\u0443\u043F\u0440\u0443\u0433\u0430",sonInLaw:"\u0437\u044F\u0442\u044C",daughterInLaw:"\u043D\u0435\u0432\u0435\u0441\u0442\u043A\u0430",childInLaw:"\u0437\u044F\u0442\u044C/\u043D\u0435\u0432\u0435\u0441\u0442\u043A\u0430",brotherInLaw:"\u0448\u0443\u0440\u0438\u043D/\u0434\u0435\u0432\u0435\u0440\u044C/\u0437\u044F\u0442\u044C",sisterInLaw:"\u0437\u043E\u043B\u043E\u0432\u043A\u0430/\u0441\u0432\u043E\u044F\u0447\u0435\u043D\u0438\u0446\u0430/\u043D\u0435\u0432\u0435\u0441\u0442\u043A\u0430",siblingInLaw:"\u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0435\u043D\u043D\u0438\u043A",stepfather:"\u043E\u0442\u0447\u0438\u043C",stepmother:"\u043C\u0430\u0447\u0435\u0445\u0430",stepparent:"\u043E\u0442\u0447\u0438\u043C/\u043C\u0430\u0447\u0435\u0445\u0430",stepson:"\u043F\u0430\u0441\u044B\u043D\u043E\u043A",stepdaughter:"\u043F\u0430\u0434\u0447\u0435\u0440\u0438\u0446\u0430",stepchild:"\u043F\u0430\u0441\u044B\u043D\u043E\u043A/\u043F\u0430\u0434\u0447\u0435\u0440\u0438\u0446\u0430",stepbrother:"\u0441\u0432\u043E\u0434\u043D\u044B\u0439 \u0431\u0440\u0430\u0442",stepsister:"\u0441\u0432\u043E\u0434\u043D\u0430\u044F \u0441\u0435\u0441\u0442\u0440\u0430",stepsibling:"\u0441\u0432\u043E\u0434\u043D\u044B\u0439 \u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",compose:(e,t)=>`${e} (${t})`,connection:e=>`\u0441\u0432\u044F\u0437\u044C (${e} \u0448\u0430\u0433\u043E\u0432)`},uk:{self:"\u0442\u0430 \u0441\u0430\u043C\u0430 \u043E\u0441\u043E\u0431\u0430",father:"\u0431\u0430\u0442\u044C\u043A\u043E",mother:"\u043C\u0430\u0442\u0438",parent:"\u0431\u0430\u0442\u044C\u043A\u043E/\u043C\u0430\u0442\u0438",grandfather:"\u0434\u0456\u0434\u0443\u0441\u044C",grandmother:"\u0431\u0430\u0431\u0443\u0441\u044F",grandparent:"\u0434\u0456\u0434\u0443\u0441\u044C/\u0431\u0430\u0431\u0443\u0441\u044F",greatPrefix:e=>e<=3?"\u043F\u0440\u0430".repeat(e):`${e}\xD7 \u043F\u0440\u0430-`,son:"\u0441\u0438\u043D",daughter:"\u0434\u043E\u0447\u043A\u0430",child:"\u0434\u0438\u0442\u0438\u043D\u0430",grandson:"\u043E\u043D\u0443\u043A",granddaughter:"\u043E\u043D\u0443\u043A\u0430",grandchild:"\u043E\u043D\u0443\u043A/\u043E\u043D\u0443\u043A\u0430",brother:"\u0431\u0440\u0430\u0442",sister:"\u0441\u0435\u0441\u0442\u0440\u0430",sibling:"\u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",halfPrefix:"\u0437\u0432\u0435\u0434\u0435\u043D\u0438\u0439 ",uncle:"\u0434\u044F\u0434\u044C\u043A\u043E",aunt:"\u0442\u0456\u0442\u043A\u0430",auntUncle:"\u0434\u044F\u0434\u044C\u043A\u043E/\u0442\u0456\u0442\u043A\u0430",nephew:"\u043F\u043B\u0435\u043C\u0456\u043D\u043D\u0438\u043A",niece:"\u043F\u043B\u0435\u043C\u0456\u043D\u043D\u0438\u0446\u044F",nieceNephew:"\u043F\u043B\u0435\u043C\u0456\u043D\u043D\u0438\u043A/\u043F\u043B\u0435\u043C\u0456\u043D\u043D\u0438\u0446\u044F",cousinM:"\u0434\u0432\u043E\u044E\u0440\u0456\u0434\u043D\u0438\u0439 \u0431\u0440\u0430\u0442",cousinF:"\u0434\u0432\u043E\u044E\u0440\u0456\u0434\u043D\u0430 \u0441\u0435\u0441\u0442\u0440\u0430",cousinN:"\u0434\u0432\u043E\u044E\u0440\u0456\u0434\u043D\u0438\u0439 \u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",husband:"\u0447\u043E\u043B\u043E\u0432\u0456\u043A",wife:"\u0434\u0440\u0443\u0436\u0438\u043D\u0430",spouse:"\u043F\u043E\u0434\u0440\u0443\u0436\u0436\u044F",fatherInLaw:"\u0442\u0435\u0441\u0442\u044C/\u0441\u0432\u0435\u043A\u043E\u0440",motherInLaw:"\u0442\u0435\u0449\u0430/\u0441\u0432\u0435\u043A\u0440\u0443\u0445\u0430",parentInLaw:"\u0431\u0430\u0442\u044C\u043A\u043E/\u043C\u0430\u0442\u0438 \u043F\u043E\u0434\u0440\u0443\u0436\u0436\u044F",sonInLaw:"\u0437\u044F\u0442\u044C",daughterInLaw:"\u043D\u0435\u0432\u0456\u0441\u0442\u043A\u0430",childInLaw:"\u0437\u044F\u0442\u044C/\u043D\u0435\u0432\u0456\u0441\u0442\u043A\u0430",brotherInLaw:"\u0448\u0443\u0440\u0438\u043D/\u0434\u0456\u0432\u0435\u0440/\u0437\u044F\u0442\u044C",sisterInLaw:"\u0437\u043E\u0432\u0438\u0446\u044F/\u0441\u0432\u043E\u044F\u0447\u043A\u0430/\u043D\u0435\u0432\u0456\u0441\u0442\u043A\u0430",siblingInLaw:"\u0441\u0432\u043E\u044F\u043A/\u0441\u0432\u043E\u044F\u0447\u043A\u0430",stepfather:"\u0432\u0456\u0442\u0447\u0438\u043C",stepmother:"\u043C\u0430\u0447\u0443\u0445\u0430",stepparent:"\u0432\u0456\u0442\u0447\u0438\u043C/\u043C\u0430\u0447\u0443\u0445\u0430",stepson:"\u043F\u0430\u0441\u0438\u043D\u043E\u043A",stepdaughter:"\u043F\u0430\u0434\u0447\u0435\u0440\u043A\u0430",stepchild:"\u043F\u0430\u0441\u0438\u043D\u043E\u043A/\u043F\u0430\u0434\u0447\u0435\u0440\u043A\u0430",stepbrother:"\u0437\u0432\u0435\u0434\u0435\u043D\u0438\u0439 \u0431\u0440\u0430\u0442",stepsister:"\u0437\u0432\u0435\u0434\u0435\u043D\u0430 \u0441\u0435\u0441\u0442\u0440\u0430",stepsibling:"\u0437\u0432\u0435\u0434\u0435\u043D\u0438\u0439 \u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",compose:(e,t)=>`${e} (${t})`,connection:e=>`\u0437\u0432\u02BC\u044F\u0437\u043E\u043A (${e} \u043A\u0440\u043E\u043A\u0456\u0432)`},bg:{self:"\u0441\u044A\u0449\u043E\u0442\u043E \u043B\u0438\u0446\u0435",father:"\u0431\u0430\u0449\u0430",mother:"\u043C\u0430\u0439\u043A\u0430",parent:"\u0440\u043E\u0434\u0438\u0442\u0435\u043B",grandfather:"\u0434\u044F\u0434\u043E",grandmother:"\u0431\u0430\u0431\u0430",grandparent:"\u0434\u044F\u0434\u043E/\u0431\u0430\u0431\u0430",greatPrefix:e=>e<=3?"\u043F\u0440\u0430".repeat(e):`${e}\xD7 \u043F\u0440\u0430-`,son:"\u0441\u0438\u043D",daughter:"\u0434\u044A\u0449\u0435\u0440\u044F",child:"\u0434\u0435\u0442\u0435",grandson:"\u0432\u043D\u0443\u043A",granddaughter:"\u0432\u043D\u0443\u0447\u043A\u0430",grandchild:"\u0432\u043D\u0443\u043A/\u0432\u043D\u0443\u0447\u043A\u0430",brother:"\u0431\u0440\u0430\u0442",sister:"\u0441\u0435\u0441\u0442\u0440\u0430",sibling:"\u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",halfPrefix:"\u043F\u043E\u043B\u0443",uncle:"\u0447\u0438\u0447\u043E/\u0432\u0443\u0439\u0447\u043E",aunt:"\u043B\u0435\u043B\u044F",auntUncle:"\u0447\u0438\u0447\u043E/\u043B\u0435\u043B\u044F",nephew:"\u043F\u043B\u0435\u043C\u0435\u043D\u043D\u0438\u043A",niece:"\u043F\u043B\u0435\u043C\u0435\u043D\u043D\u0438\u0446\u0430",nieceNephew:"\u043F\u043B\u0435\u043C\u0435\u043D\u043D\u0438\u043A/\u043F\u043B\u0435\u043C\u0435\u043D\u043D\u0438\u0446\u0430",cousinM:"\u0431\u0440\u0430\u0442\u043E\u0432\u0447\u0435\u0434",cousinF:"\u0431\u0440\u0430\u0442\u043E\u0432\u0447\u0435\u0434\u043A\u0430",cousinN:"\u0431\u0440\u0430\u0442\u043E\u0432\u0447\u0435\u0434/\u043A\u0430",husband:"\u0441\u044A\u043F\u0440\u0443\u0433",wife:"\u0441\u044A\u043F\u0440\u0443\u0433\u0430",spouse:"\u0441\u044A\u043F\u0440\u0443\u0433/\u0430",fatherInLaw:"\u0442\u044A\u0441\u0442/\u0441\u0432\u0435\u043A\u044A\u0440",motherInLaw:"\u0442\u044A\u0449\u0430/\u0441\u0432\u0435\u043A\u044A\u0440\u0432\u0430",parentInLaw:"\u0442\u044A\u0441\u0442/\u0442\u044A\u0449\u0430",sonInLaw:"\u0437\u0435\u0442",daughterInLaw:"\u0441\u043D\u0430\u0445\u0430",childInLaw:"\u0437\u0435\u0442/\u0441\u043D\u0430\u0445\u0430",brotherInLaw:"\u0448\u0443\u0440\u0435\u0439/\u0434\u0435\u0432\u0435\u0440/\u0437\u0435\u0442",sisterInLaw:"\u0437\u044A\u043B\u0432\u0430/\u0431\u0430\u043B\u0434\u0430\u0437\u0430/\u0441\u043D\u0430\u0445\u0430",siblingInLaw:"\u0441\u0432\u0430\u0442/\u0441\u0432\u0430\u0442\u044F",stepfather:"\u043F\u0430\u0441\u0442\u0440\u043E\u043A",stepmother:"\u043C\u0430\u0449\u0435\u0445\u0430",stepparent:"\u043F\u0430\u0441\u0442\u0440\u043E\u043A/\u043C\u0430\u0449\u0435\u0445\u0430",stepson:"\u0434\u043E\u0432\u0435\u0434\u0435\u043D \u0441\u0438\u043D",stepdaughter:"\u0434\u043E\u0432\u0435\u0434\u0435\u043D\u0430 \u0434\u044A\u0449\u0435\u0440\u044F",stepchild:"\u0434\u043E\u0432\u0435\u0434\u0435\u043D\u043E \u0434\u0435\u0442\u0435",stepbrother:"\u0434\u043E\u0432\u0435\u0434\u0435\u043D \u0431\u0440\u0430\u0442",stepsister:"\u0434\u043E\u0432\u0435\u0434\u0435\u043D\u0430 \u0441\u0435\u0441\u0442\u0440\u0430",stepsibling:"\u0434\u043E\u0432\u0435\u0434\u0435\u043D \u0431\u0440\u0430\u0442/\u0441\u0435\u0441\u0442\u0440\u0430",compose:(e,t)=>`${e} (${t})`,connection:e=>`\u0432\u0440\u044A\u0437\u043A\u0430 (${e} \u0441\u0442\u044A\u043F\u043A\u0438)`},fi:{self:"sama henkil\xF6",father:"is\xE4",mother:"\xE4iti",parent:"vanhempi",grandfather:"isois\xE4",grandmother:"iso\xE4iti",grandparent:"isovanhempi",greatPrefix:e=>`${e}\xD7 iso-`,son:"poika",daughter:"tyt\xE4r",child:"lapsi",grandson:"pojanpoika/tytt\xE4renpoika",granddaughter:"pojantyt\xE4r/tytt\xE4rentyt\xE4r",grandchild:"lapsenlapsi",brother:"veli",sister:"sisar",sibling:"sisarus",halfPrefix:"puoli",uncle:"set\xE4/eno",aunt:"t\xE4ti",auntUncle:"set\xE4/eno/t\xE4ti",nephew:"veljen-/sisarenpoika",niece:"veljen-/sisarentyt\xE4r",nieceNephew:"sisaruksen lapsi",cousinM:"serkku",cousinF:"serkku",cousinN:"serkku",husband:"aviomies",wife:"vaimo",spouse:"puoliso",fatherInLaw:"appi",motherInLaw:"anoppi",parentInLaw:"appivanhempi",sonInLaw:"v\xE4vy",daughterInLaw:"mini\xE4",childInLaw:"v\xE4vy/mini\xE4",brotherInLaw:"lanko",sisterInLaw:"k\xE4ly",siblingInLaw:"lanko/k\xE4ly",stepfather:"is\xE4puoli",stepmother:"\xE4itipuoli",stepparent:"vanhempipuoli",stepson:"poikapuoli",stepdaughter:"tyt\xE4rpuoli",stepchild:"lapsipuoli",stepbrother:"velipuoli",stepsister:"sisarpuoli",stepsibling:"sisaruspuoli",compose:(e,t)=>`${e} (${t})`,connection:e=>`yhteys (${e} askelta)`},hu:{self:"ugyanaz a szem\xE9ly",father:"apa",mother:"anya",parent:"sz\xFCl\u0151",grandfather:"nagyapa",grandmother:"nagyanya",grandparent:"nagysz\xFCl\u0151",greatPrefix:e=>e===1?"d\xE9d":e===2?"\xFCk":`${e}\xD7 d\xE9d-`,son:"fi\xFA",daughter:"l\xE1ny",child:"gyermek",grandson:"unoka",granddaughter:"unoka",grandchild:"unoka",brother:"fiv\xE9r",sister:"n\u0151v\xE9r/h\xFAg",sibling:"testv\xE9r",halfPrefix:"f\xE9l",uncle:"nagyb\xE1csi",aunt:"nagyn\xE9ni",auntUncle:"nagyb\xE1csi/nagyn\xE9ni",nephew:"unoka\xF6cs",niece:"unokah\xFAg",nieceNephew:"unoka\xF6cs/unokah\xFAg",cousinM:"unokatestv\xE9r",cousinF:"unokatestv\xE9r",cousinN:"unokatestv\xE9r",husband:"f\xE9rj",wife:"feles\xE9g",spouse:"h\xE1zast\xE1rs",fatherInLaw:"ap\xF3s",motherInLaw:"any\xF3s",parentInLaw:"ap\xF3s/any\xF3s",sonInLaw:"v\u0151",daughterInLaw:"meny",childInLaw:"v\u0151/meny",brotherInLaw:"s\xF3gor",sisterInLaw:"s\xF3gorn\u0151",siblingInLaw:"s\xF3gor/s\xF3gorn\u0151",stepfather:"mostohaapa",stepmother:"mostohaanya",stepparent:"mostohasz\xFCl\u0151",stepson:"mostohafi\xFA",stepdaughter:"mostohal\xE1ny",stepchild:"mostohagyermek",stepbrother:"mostohafiv\xE9r",stepsister:"mostohan\u0151v\xE9r",stepsibling:"mostohatestv\xE9r",compose:(e,t)=>`${t} \u2013 ${e}`,connection:e=>`kapcsolat (${e} l\xE9p\xE9s)`}};function ot(e,t,n){switch(e.kind){case"self":return t.self;case"direct-ancestor":{if(e.generations===1)return L(e.targetSex,t.father,t.mother,t.parent);if(n==="sv"&&e.generations===2&&e.lineage)return e.lineage==="paternal"?L(e.targetSex,"farfar","farmor",t.grandparent):L(e.targetSex,"morfar","mormor",t.grandparent);let r=L(e.targetSex,t.grandfather,t.grandmother,t.grandparent);return`${e.generations>2?t.greatPrefix(e.generations-2):""}${r}`}case"direct-descendant":{if(e.generations===1)return L(e.targetSex,t.son,t.daughter,t.child);let r=L(e.targetSex,t.grandson,t.granddaughter,t.grandchild);return`${e.generations>2?t.greatPrefix(e.generations-2):""}${r}`}case"sibling":return`${e.isHalf?t.halfPrefix:""}${L(e.targetSex,t.brother,t.sister,t.sibling)}`;case"aunt-uncle":{if(n==="sv"&&e.generationsUp===2&&e.lineage)return e.lineage==="paternal"?L(e.targetSex,"farbror","faster",t.auntUncle):L(e.targetSex,"morbror","moster",t.auntUncle);let r=L(e.targetSex,t.uncle,t.aunt,t.auntUncle),s=e.generationsUp>2?t.greatPrefix(e.generationsUp-2):"";return`${e.isHalf?t.halfPrefix:""}${s}${r}`}case"niece-nephew":{let r=L(e.targetSex,t.nephew,t.niece,t.nieceNephew),s=e.generationsDown>2?t.greatPrefix(e.generationsDown-2):"";return`${e.isHalf?t.halfPrefix:""}${s}${r}`}case"cousin":{let r=L(e.targetSex,t.cousinM,t.cousinF,t.cousinN),s=e.isHalf?t.halfPrefix:"";if(e.degree===1&&e.removed===0)return`${s}${r}`;let o=[];return e.degree>1&&o.push(`${e.degree}.`),e.removed>0&&o.push(`${e.removedDirection==="up"?"+":"-"}${e.removed}`),`${s}${r} (${o.join(", ")})`}case"spouse":return L(e.targetSex,t.husband,t.wife,t.spouse);case"parent-in-law":return L(e.targetSex,t.fatherInLaw,t.motherInLaw,t.parentInLaw);case"child-in-law":return L(e.targetSex,t.sonInLaw,t.daughterInLaw,t.childInLaw);case"sibling-in-law":return L(e.targetSex,t.brotherInLaw,t.sisterInLaw,t.siblingInLaw);case"step-parent":return L(e.targetSex,t.stepfather,t.stepmother,t.stepparent);case"step-child":return L(e.targetSex,t.stepson,t.stepdaughter,t.stepchild);case"step-sibling":return L(e.targetSex,t.stepbrother,t.stepsister,t.stepsibling);case"composed-in-law":{let r=L(e.spouseSex,t.husband,t.wife,t.spouse),s=ot(e.blood,t,n);return e.order==="spouse-then-blood"?t.compose(s,r):t.compose(r,s)}case"connection":return t.connection(e.degrees)}}function be(e){return e&&e.charAt(0).toLocaleUpperCase()+e.slice(1)}function ie(e,t){let n=Ee(t);if(n==="en")return Be(e);if(n==="pl")return Re(e);let r=an[n];return r?ot(e,r,n):Be(e)}function ke(e,t,n,r){let s=U(r);return n.kind==="self"?s.sentenceSamePerson(e):s.sentenceIs(e,t,ie(n,r))}function de(e,t,n,r){let s=U(n);return e==="parent"?L(t,s.stepFather,s.stepMother,s.stepParent):e==="child"?L(t,s.stepSon,s.stepDaughter,s.stepChild):e==="sibling"?ie({kind:"sibling",isHalf:!!r?.isHalf,targetSex:t},n):L(t,s.stepHusband,s.stepWife,s.stepSpouse)}function it(e){let t=e*100;return t>=10?`${t.toFixed(1).replace(/\.0$/,"")}%`:t>=1?`${t.toFixed(2).replace(/0$/,"").replace(/\.0$/,"")}%`:t>=.1?`${t.toFixed(2)}%`:`${t.toFixed(3)}%`}function we(e,t="via-parents"){if(t!=="direct"||e.steps.length<2)return e;let n=[],r=[e.nodeIds[0]],s=!1;for(let o=0;o<e.steps.length;o++){let a=e.steps[o],c=e.steps[o+1];if(a.edge==="parent"&&c&&c.edge==="child"){let d=e.isBlood&&o===e.upSteps-1?e.isHalf:!a.coupleSpouseId&&a.familyId!==c.familyId,l=a.pedigree??c.pedigree;n.push({fromId:a.fromId,toId:c.toId,edge:"sibling",familyId:a.familyId,isHalfSibling:d,...l?{pedigree:l}:{}}),r.push(c.toId),s=!0,o++;continue}n.push(a),r.push(a.toId)}return s?{...e,steps:n,nodeIds:r,isCoupleMrca:!1}:e}function ln(e,t,n,r){if(n==="spouse"||n==="sibling"){let u=(e.x+t.x)/2,g=(e.y+t.y)/2;return{svgPath:`M ${e.x} ${e.y} L ${t.x} ${t.y}`,labelPoint:{x:u,y:g-12}}}if(Math.abs(e.x-t.x)<1)return{svgPath:`M ${e.x} ${e.y} L ${t.x} ${t.y}`,labelPoint:{x:e.x,y:(e.y+t.y)/2}};let s=r??(e.y+t.y)/2,o=t.x-e.x,a=s-e.y,c=t.y-s,d=Math.min(10,Math.abs(o)/2,Math.abs(a)/2,Math.abs(c)/2);if(d<2)return{svgPath:`M ${e.x} ${e.y} L ${e.x} ${s} L ${t.x} ${s} L ${t.x} ${t.y}`,labelPoint:{x:(e.x+t.x)/2,y:s}};let l=o>0?1:-1,i=a>=0?1:-1,p=c>=0?1:-1;return{svgPath:[`M ${e.x} ${e.y}`,`L ${e.x} ${s-i*d}`,`Q ${e.x} ${s} ${e.x+l*d} ${s}`,`L ${t.x-l*d} ${s}`,`Q ${t.x} ${s} ${t.x} ${s+p*d}`,`L ${t.x} ${t.y}`].join(" "),labelPoint:{x:(e.x+t.x)/2,y:s}}}function at(e,t,n={}){let r=we(t,n.siblingStyle??"via-parents"),o=36+(n.showGenGrid!==!1?74:0),a=r.steps.some(y=>y.edge==="sibling"),c=a?316:256,d=[0];for(let y=0;y<r.steps.length;y++){let P=d[y],A=r.steps[y].edge;A==="parent"?d.push(P+1):A==="child"?d.push(P-1):d.push(P)}let l=Math.min(...d),i=Math.max(...d),p=[],f=new Map,u=[],g=new Set(r.mrcaIds),x=r.isBlood&&!a&&r.upSteps>=1&&r.downSteps>=1&&r.nodeIds.length>=3,m=r.isBlood&&!a&&(r.upSteps===0||r.downSteps===0),v=(y,P)=>P===0?"start":P===r.nodeIds.length-1?"end":r.isBlood&&!a&&g.has(y)?"mrca":"intermediate";if(r.nodeIds.length===1){let y=r.nodeIds[0],P={id:y,gen:0,row:0,col:0,role:"start",orderIndex:0};p.push(P),f.set(y,P)}else if(m)for(let y=0;y<r.nodeIds.length;y++){let P=r.nodeIds[y],A=d[y],E={id:P,gen:A,row:i-A,col:0,role:v(P,y),orderIndex:y};p.push(E),f.set(P,E)}else if(x){let y=r.upSteps;for(let P=0;P<r.nodeIds.length;P++){let A=r.nodeIds[P],E=d[P],D;P<y?D=0:P>y?D=1:D=r.isCoupleMrca&&r.mrcaIds.length===2?0:.5;let C={id:A,gen:E,row:i-E,col:D,role:v(A,P),orderIndex:P};p.push(C),f.set(A,C)}if(r.isCoupleMrca&&r.mrcaIds.length===2){let P=r.mrcaIds[0],A=r.mrcaIds[1];if(!f.has(A)&&e.peopleById.has(A)){let E=d[y],D={id:A,gen:E,row:i-E,col:1,role:"mrca-spouse",orderIndex:-1};p.push(D),f.set(A,D),u.push({upStepIndex:y-1,downStepIndex:y,leftId:P,rightId:A})}}}else{let y=new Map,P=(C,V)=>y.set(`${C}:${V}`,!0),A=(C,V)=>!y.has(`${C}:${V}`),E=0,D=null;for(let C=0;C<r.nodeIds.length;C++){let V=r.nodeIds[C],_=d[C],q=i-_;if(C>0){let Y=r.steps[C-1].edge;Y==="spouse"||Y==="sibling"?(E+=1,D=null):Y==="child"&&D==="parent"?(E+=1,D="child"):Y==="parent"&&D==="child"?(E+=1,D="parent"):D=Y}for(;!A(q,E);)E+=1;P(q,E);let Q={id:V,gen:_,row:q,col:E,role:v(V,C),orderIndex:C};p.push(Q),f.set(V,Q);let W=C>0?r.steps[C-1]:void 0,te=r.steps[C];if(W?.edge==="parent"&&te?.edge==="child"&&W.coupleSpouseId&&!f.has(W.coupleSpouseId)&&e.peopleById.has(W.coupleSpouseId)&&A(q,E+1)){let Y=W.coupleSpouseId;P(q,E+1);let ye={id:Y,gen:_,row:q,col:E+1,role:r.isBlood?"mrca-spouse":"intermediate",orderIndex:-1};p.push(ye),f.set(Y,ye),u.push({upStepIndex:C-1,downStepIndex:C,leftId:V,rightId:Y})}}}let b=Math.min(...p.map(y=>y.col)),S=Math.max(...p.map(y=>y.col)),z=i-l+1,N=[],F=new Map;for(let y of p){let P=e.peopleById.get(y.id);if(!P)continue;let A=y.col-b,E=o+A*c,D=32+y.row*116,C={id:y.id,person:P,gen:y.gen,row:y.row,col:A,x:E,y:D,width:196,height:68,role:y.role,orderIndex:y.orderIndex};N.push(C),F.set(C.id,C)}let R=[],H=new Map,w=new Map;for(let y of u){let P=F.get(y.leftId),A=F.get(y.rightId);if(!P||!A)continue;let E=P.x<=A.x?P:A,D=P.x<=A.x?A:P,C={x:E.x+E.width,y:E.y+E.height/2},V={x:D.x,y:D.y+D.height/2},_={x:(C.x+V.x)/2,y:C.y},q=Math.max(E.y+E.height,D.y+D.height);R.push({id:`couple:${E.id}:${D.id}`,fromId:E.id,toId:D.id,edge:"spouse",isCoupleBar:!0,fromPoint:C,toPoint:V,svgPath:`M ${C.x} ${C.y} L ${V.x} ${V.y}`,labelPoint:{x:_.x,y:_.y-12},targetSex:D.person.sex});let Q={midPoint:_,bottomY:q};H.set(y.upStepIndex,Q),w.set(y.downStepIndex,Q)}let h=[];for(let y=0;y<r.steps.length;y++){let P=r.steps[y],A=F.get(P.fromId),E=F.get(P.toId);if(!A||!E)continue;let D,C,V,_,q,Q=!1,W=H.get(y),te=w.get(y);P.edge==="spouse"||P.edge==="sibling"?A.x<=E.x?(D={x:A.x+A.width,y:A.y+A.height/2},C={x:E.x,y:E.y+E.height/2},V="right",_="left"):(D={x:A.x,y:A.y+A.height/2},C={x:E.x+E.width,y:E.y+E.height/2},V="left",_="right"):W?(D={x:A.x+A.width/2,y:A.y},C={x:W.midPoint.x-5,y:W.midPoint.y+4},V="top",_="couple",q=(W.bottomY+A.y)/2,Q=!0):te?(D={x:te.midPoint.x+5,y:te.midPoint.y+4},C={x:E.x+E.width/2,y:E.y},V="couple",_="top",q=(te.bottomY+E.y)/2):P.edge==="parent"?(D={x:A.x+A.width/2,y:A.y},C={x:E.x+E.width/2,y:E.y+E.height},V="top",_="bottom"):(D={x:A.x+A.width/2,y:A.y+A.height},C={x:E.x+E.width/2,y:E.y},V="bottom",_="top"),h.push({id:`step:${y}:${P.fromId}:${P.toId}`,fromId:P.fromId,toId:P.toId,edge:P.edge,toCoupleApex:Q,isHalfSibling:P.isHalfSibling,fromPoint:D,toPoint:C,fromSide:V,toSide:_,forcedMidY:q,targetSex:E.person.sex,pedigree:P.pedigree})}let I=new Map,$=(y,P,A,E)=>{if(P!=="top"&&P!=="bottom")return;let D=F.get(y);if(!D)return;let C=`${y}:${P}`,V=I.get(C);V||(V={node:D,refs:[]},I.set(C,V)),V.refs.push({point:A,otherX:E})};for(let y of h)$(y.fromId,y.fromSide,y.fromPoint,y.toPoint.x),$(y.toId,y.toSide,y.toPoint,y.fromPoint.x);for(let{node:y,refs:P}of I.values()){if(P.length<2)continue;P.sort((C,V)=>C.otherX-V.otherX);let A=y.x+y.width/2,E=y.x+26,D=y.x+y.width-26;if(P.length===2){let[C,V]=P,_=Math.abs(C.otherX-A)<=10,q=Math.abs(V.otherX-A)<=10;_&&V.otherX>A+10?(C.point.x=A,V.point.x=D):q&&C.otherX<A-10?(C.point.x=E,V.point.x=A):(C.point.x=A-24,V.point.x=A+24)}else{let C=D-E;P.forEach((V,_)=>{V.point.x=E+C*_/(P.length-1)})}}for(let y of h){let P=ln(y.fromPoint,y.toPoint,y.edge,y.forcedMidY);R.push({id:y.id,fromId:y.fromId,toId:y.toId,edge:y.edge,...y.toCoupleApex?{toCoupleApex:!0}:{},...y.isHalfSibling?{isHalfSibling:!0}:{},fromPoint:y.fromPoint,toPoint:y.toPoint,svgPath:P.svgPath,labelPoint:P.labelPoint,targetSex:y.targetSex,...y.pedigree?{pedigree:y.pedigree}:{}})}let M=[];for(let y=0;y<z;y++)M.push({gen:i-y,row:y,yCenter:32+y*116+68/2});let j=o+(S-b)*c+196+36,K=64+(z-1)*116+68;return{nodes:N,edges:R,generationGuides:M,width:j,height:K,minGen:l,maxGen:i}}var dn=`
:root {
  --rf-surface: #ffffff;
  --rf-canvas: #f8fafc;
  --rf-border: #e2e8f0;
  --rf-border-strong: #cbd5e1;
  --rf-text: #0f172a;
  --rf-muted: #64748b;
  --rf-accent: #2563eb;
  --rf-selection: #0f172a;
  --rf-start-bg: #dbeafe;
  --rf-start-text: #1d4ed8;
  --rf-end-bg: #d1fae5;
  --rf-end-text: #047857;
  --rf-mrca-border: #f59e0b;
  --rf-edge: #94a3b8;
  --rf-edge-spouse: #e11d48;
  --rf-edge-pill-bg: #ffffff;
  --rf-edge-pill-border: #cbd5e1;
  --rf-male: #3b82f6;
  --rf-female: #ec4899;
  --rf-other: #8b5cf6;
  --rf-unknown: #94a3b8;
}
svg { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
.rf-gen-line { stroke: #e2e8f0; stroke-width: 1; stroke-dasharray: 4 4; }
.rf-gen-label { fill: #64748b; font-size: 10.5px; font-weight: 600; }
.rf-edge-line { fill: none; stroke: #94a3b8; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.rf-edge-nonbio { stroke-dasharray: 5 4; }
.rf-arrow-fill { fill: #94a3b8; }
.rf-edge-spouse { stroke: #e11d48; stroke-width: 1.8; stroke-linecap: round; }
.rf-couple-node { fill: #ffffff; stroke: #e11d48; stroke-width: 2; }
.rf-edge-pill-bg { fill: #ffffff; stroke: #cbd5e1; stroke-width: 1; }
.rf-edge-pill-spouse { stroke: #e11d48; }
.rf-edge-pill-text { fill: #64748b; font-size: 10.5px; font-weight: 600; }
.rf-card-bg { fill: #ffffff; stroke: #cbd5e1; stroke-width: 1.25; }
.rf-node.rf-mrca .rf-card-bg { stroke: #f59e0b; stroke-width: 1.75; }
.rf-selection-ring { fill: none; stroke: none; }
.rf-sex-m .rf-card-stripe { fill: #3b82f6; }
.rf-sex-f .rf-card-stripe { fill: #ec4899; }
.rf-sex-x .rf-card-stripe { fill: #8b5cf6; }
.rf-sex-u .rf-card-stripe { fill: #94a3b8; }
.rf-avatar-bg { fill: #f8fafc; }
.rf-avatar-ring { fill: none; stroke: #e2e8f0; stroke-width: 1; }
.rf-avatar-initials { fill: #64748b; font-size: 11px; font-weight: 700; }
.rf-role-start .rf-role-pill { fill: #dbeafe; }
.rf-role-start .rf-role-pill-text { fill: #1d4ed8; font-size: 10px; font-weight: 700; }
.rf-role-end .rf-role-pill { fill: #d1fae5; }
.rf-role-end .rf-role-pill-text { fill: #047857; font-size: 10px; font-weight: 700; }
.rf-card-name { fill: #0f172a; font-size: 12.5px; font-weight: 600; }
.rf-card-dates { fill: #64748b; font-size: 11px; }
`;async function lt(e){let{format:t,options:n,svgEl:r,graph:s,path:o,siblingStyle:a="via-parents",locale:c}=e;if(t!=="svg"&&t!=="png"&&t!=="print-html")throw new Error(`Unsupported export format: ${t}`);if(!r||!o)throw new Error("No relationship chart is ready to export.");let d=U(c),l=s.peopleById.get(o.fromId),i=s.peopleById.get(o.toId),p=l?J(l,d.unknownName):d.unknownName,f=i?J(i,d.unknownName):d.unknownName,u=be(ie(o.classification,c)),g=ke(p,f,o.classification,c),x=n?.title?.trim()||`${d.title}: ${p} \u2194 ${f}`,m=await Ie(r);m.style.transform="";let v=`${Pe("light")}
${dn}`;if(t==="svg")return{mimeType:"image/svg+xml",data:await ve(m,{css:v,theme:"light",resolveCssVariables:!1,inlineBlobImages:!1,stripSelectors:[".rf-selection-ring"]}),filename:"relationship.svg"};if(t==="png"){let R=typeof n?.scale=="number"&&Number.isFinite(n.scale)&&n.scale>0?n.scale:2;return{mimeType:"image/png",data:await Ye(m,{css:v,theme:"light",resolveCssVariables:!1,inlineBlobImages:!1,backgroundColor:n?.backgroundColor??"#ffffff",scale:R,stripSelectors:[".rf-selection-ring"]}),filename:"relationship.png"}}let b=await ve(m,{css:v,theme:"light",resolveCssVariables:!1,inlineBlobImages:!1,stripSelectors:[".rf-selection-ring"]}),S=we(o,a),z=S.nodeIds.map((R,H)=>{let w=s.peopleById.get(R),h=w?J(w,d.unknownName):d.unknownName;if(H===0)return`<li><strong>${T(h)}</strong></li>`;let I=S.steps[H-1],M=I.edge==="parent"&&!!I.coupleSpouseId?d.stepParents:de(I.edge,w?.sex??"U",c,{isHalf:I.isHalfSibling});return`<li><span class="step-label">${T(M)}</span> \u2192 <strong>${T(h)}</strong></li>`}).join(""),N=`
<header class="print-header">
  <h1>${T(u)}</h1>
  <p>${T(g)}</p>
</header>
<div class="print-chart">${b}</div>
${o.steps.length>0?`<section class="print-steps"><h2>${T(d.viewTrail)}</h2><ol>${z}</ol></section>`:""}`;return{mimeType:"text/html",data:Je(N,{title:x,locale:c,orientation:"landscape",css:`
body { padding: 14px; }
.print-header { margin-bottom: 14px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; }
.print-header h1 { margin: 0 0 4px; font-size: 20px; }
.print-header p { margin: 0; font-size: 13px; color: #475569; }
.print-chart { display: flex; justify-content: center; margin: 14px 0; }
.print-chart svg { max-width: 100%; height: auto; }
.print-steps { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
.print-steps h2 { margin: 0 0 8px; font-size: 14px; color: #475569; }
.print-steps ol { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.7; }
.step-label { display: inline-block; min-width: 72px; color: #64748b; }
`}),filename:"relationship.html"}}function Ne(e,t=new Map){let n=new Map,r=new Map,s=new Map,o=new Map,a=new Map,c=new Map;for(let l of e.individuals)n.set(l.id,l);for(let l of e.families)r.set(l.id,l);let d=(l,i,p,f)=>{let u=l.get(i);u||(u=[],l.set(i,u)),u.some(f)||u.push(p)};for(let l of e.families){let i=l.husb&&n.has(l.husb)?l.husb:void 0,p=l.wife&&n.has(l.wife)?l.wife:void 0;i&&p&&i!==p&&(d(a,i,{spouseId:p,familyId:l.id},u=>u.spouseId===p),d(a,p,{spouseId:i,familyId:l.id},u=>u.spouseId===i),d(c,i,{toId:p,edge:"spouse",familyId:l.id},u=>u.toId===p&&u.edge==="spouse"),d(c,p,{toId:i,edge:"spouse",familyId:l.id},u=>u.toId===i&&u.edge==="spouse"));let f=[i,p].filter(u=>!!u);for(let u of l.children){if(!n.has(u))continue;let g=t.get(`${u}|${l.id}`);for(let x of f)x!==u&&(d(s,u,{parentId:x,familyId:l.id,...g?{pedigree:g}:{}},m=>m.parentId===x&&m.familyId===l.id),d(o,x,{childId:u,familyId:l.id,...g?{pedigree:g}:{}},m=>m.childId===u&&m.familyId===l.id),d(c,u,{toId:x,edge:"parent",familyId:l.id,...g?{pedigree:g}:{}},m=>m.toId===x&&m.edge==="parent"&&m.familyId===l.id),d(c,x,{toId:u,edge:"child",familyId:l.id,...g?{pedigree:g}:{}},m=>m.toId===u&&m.edge==="child"&&m.familyId===l.id))}}return{peopleById:n,familiesById:r,parentsByPerson:s,childrenByPerson:o,spousesByPerson:a,neighborsByPerson:c,pedigrees:t}}var cn=24,pn=6,un=25e3;function dt(e,t){let n=new Map,r={nodes:[t],familyIds:[]};n.set(t,[r]);let s=[r],o=0;for(;s.length>0&&o<un;){let a=s.shift();if(a.nodes.length-1>=cn)continue;let d=a.nodes[a.nodes.length-1],l=e.parentsByPerson.get(d);if(!(!l||l.length===0))for(let i of l){if(a.nodes.includes(i.parentId))continue;let p=n.get(i.parentId);if(p&&p.length>=pn)continue;let f={nodes:[...a.nodes,i.parentId],familyIds:[...a.familyIds,i.familyId]};if(p){let u=f.nodes.join("\0");if(p.some(g=>g.nodes.join("\0")===u))continue;p.push(f)}else n.set(i.parentId,[f]);o++,s.push(f)}}return n}function ft(e,t,n,r,s,o){let a=s?e.familiesById.get(s):void 0,c=o?e.familiesById.get(o):void 0;if(s&&s===o&&a){let f=a.husb===t?a.wife:a.wife===t?a.husb:void 0;return{isHalf:!1,coupleSpouseId:f&&e.peopleById.has(f)?f:void 0}}let d=a&&(a.husb===t?a.wife:a.wife===t?a.husb:void 0),l=c&&(c.husb===t?c.wife:c.wife===t?c.husb:void 0);if(d&&l&&d===l&&e.peopleById.has(d))return{isHalf:!1,coupleSpouseId:d};let i=new Set((e.parentsByPerson.get(n)??[]).map(f=>f.parentId)),p=new Set((e.parentsByPerson.get(r)??[]).map(f=>f.parentId));for(let f of i)if(f!==t&&p.has(f))return{isHalf:!1,coupleSpouseId:f};return{isHalf:!0}}function ae(e,t){return e.peopleById.get(t)?.sex??"U"}function ht(e,t){if(!t)return;let n=ae(e,t);if(n==="M")return"paternal";if(n==="F")return"maternal"}function Se(e,t,n,r,s){if(e===0&&t===0)return{kind:"self"};if(t===0)return{kind:"direct-ancestor",generations:e,targetSex:r,lineage:s};if(e===0)return{kind:"direct-descendant",generations:t,targetSex:r};if(e===1&&t===1)return{kind:"sibling",isHalf:n,targetSex:r};if(t===1&&e>=2)return{kind:"aunt-uncle",generationsUp:e,isHalf:n,targetSex:r,lineage:s};if(e===1&&t>=2)return{kind:"niece-nephew",generationsDown:t,isHalf:n,targetSex:r};let o=Math.min(e,t)-1,a=Math.abs(e-t),c=a===0?"none":e>t?"up":"down";return{kind:"cousin",degree:o,removed:a,removedDirection:c,isHalf:n,targetSex:r}}function fn(e,t){let n=[],r=0;for(;r<t.length;){let s=t[r];if(s.edge==="spouse"){n.push({kind:"spouse",fromId:s.fromId,toId:s.toId,targetSex:ae(e,s.toId),step:s}),r++;continue}let o=r,a=0,c=0;for(;r<t.length&&t[r].edge==="parent";)a++,r++;for(;r<t.length&&t[r].edge==="child";)c++,r++;let d=t.slice(o,r),l=d[0].fromId,i=d[d.length-1].toId,p=!1;if(a>=1&&c>=1){let u=d[a-1],g=d[a],x=ft(e,u.toId,u.fromId,g.toId,u.familyId,g.familyId);p=x.isHalf,x.coupleSpouseId&&!u.coupleSpouseId&&(u.coupleSpouseId=x.coupleSpouseId)}let f=a>=1?d[0].toId:void 0;n.push({kind:"blood",fromId:l,toId:i,upSteps:a,downSteps:c,isHalf:p,targetSex:ae(e,i),lineage:a>=1?ht(e,f):void 0,steps:d})}return n}function hn(e,t,n,r,s){if(t===n||r.length===0)return{kind:"self"};let o=ae(e,n),a=r.filter(d=>d.edge==="spouse").length,c=fn(e,r);if(!c)return{kind:"connection",degrees:r.length,marriageCount:a,targetSex:o};if(c.length===1&&c[0].kind==="blood"){let d=c[0];return Se(d.upSteps,d.downSteps,s??d.isHalf,o,d.lineage)}if(c.length===1&&c[0].kind==="spouse")return{kind:"spouse",targetSex:o};if(c.length===2&&a===1){let[d,l]=c;if(d.kind==="spouse"&&l.kind==="blood"){let i=l;if(i.downSteps===0&&i.upSteps===1)return{kind:"parent-in-law",generations:1,targetSex:o};if(i.upSteps===0&&i.downSteps===1)return{kind:"step-child",targetSex:o};if(i.upSteps===1&&i.downSteps===1)return{kind:"sibling-in-law",subtype:"spouse-sibling",targetSex:o};let p=Se(i.upSteps,i.downSteps,i.isHalf,o,i.lineage);if(p.kind!=="self")return{kind:"composed-in-law",order:"spouse-then-blood",spouseSex:d.targetSex,blood:p,targetSex:o}}if(d.kind==="blood"&&l.kind==="spouse"){let i=d;if(i.upSteps===1&&i.downSteps===0)return{kind:"step-parent",targetSex:o};if(i.upSteps===0&&i.downSteps===1)return{kind:"child-in-law",generations:1,targetSex:o};if(i.upSteps===1&&i.downSteps===1)return{kind:"sibling-in-law",subtype:"sibling-spouse",targetSex:o};let p=Se(i.upSteps,i.downSteps,i.isHalf,i.targetSex,i.lineage);if(p.kind!=="self")return{kind:"composed-in-law",order:"blood-then-spouse",spouseSex:o,blood:p,targetSex:o}}}if(c.length===3){let[d,l,i]=c;if(d.kind==="blood"&&d.upSteps===1&&d.downSteps===0&&l.kind==="spouse"&&i.kind==="blood"&&i.upSteps===0&&i.downSteps===1)return{kind:"step-sibling",targetSex:o};if(d.kind==="spouse"&&l.kind==="blood"&&l.upSteps===1&&l.downSteps===1&&i.kind==="spouse")return{kind:"sibling-in-law",subtype:"spouse-sibling-spouse",targetSex:o}}return{kind:"connection",degrees:r.length,marriageCount:a,targetSex:o}}function gn(e,t,n){let r=dt(e,t),s=dt(e,n),o=[];for(let[l,i]of r.entries()){let p=s.get(l);if(p)for(let f of i){let u=new Set(f.nodes.slice(0,-1));for(let g of p){let x=!1;for(let b=0;b<g.nodes.length-1;b++)if(u.has(g.nodes[b])){x=!0;break}if(x)continue;let m=f.nodes.length-1,v=g.nodes.length-1;o.push({mrcaId:l,traceA:f,traceB:g,upSteps:m,downSteps:v,childAId:m>=1?f.nodes[m-1]:void 0,childBId:v>=1?g.nodes[v-1]:void 0,famAId:m>=1?f.familyIds[m-1]:void 0,famBId:v>=1?g.familyIds[v-1]:void 0})}}}if(o.length===0)return{paths:[],estimatedSharedDna:null};let a=new Map;for(let l of o){let i=l.traceA.nodes.slice(0,-1).join(","),p=l.traceB.nodes.slice(0,-1).join(","),f=l.upSteps===0||l.downSteps===0?`direct:${l.mrcaId}:${i}:${p}`:`branch:${i}|${p}`,u=a.get(f);u?u.push(l):a.set(f,[l])}let c=0,d=[];for(let l of a.values()){l.sort((R,H)=>{let w=ae(e,R.mrcaId),h=ae(e,H.mrcaId);if(w!==h){if(w==="M")return-1;if(h==="M")return 1}return R.mrcaId.localeCompare(H.mrcaId)});let i=l[0],p=l.length>=2?l[1]:void 0,f=i.upSteps,u=i.downSteps,g=!1,x=!1,m;if(f>=1&&u>=1)if(p)x=!0,g=!1,m=p.mrcaId;else{let R=ft(e,i.mrcaId,i.childAId,i.childBId,i.famAId,i.famBId);g=R.isHalf,R.coupleSpouseId&&(x=!0,m=R.coupleSpouseId)}let v=[],b=!1;for(let R=0;R<f;R++){let H=R===f-1&&u>=1,w=i.traceA.nodes[R],h=i.traceA.familyIds[R],I=e.pedigrees.get(`${w}|${h}`);I&&(b=!0),v.push({fromId:w,toId:i.traceA.nodes[R+1],edge:"parent",familyId:h,...I?{pedigree:I}:{},...H&&m?{coupleSpouseId:m}:{}})}for(let R=u-1;R>=0;R--){let H=i.traceB.nodes[R],w=i.traceB.familyIds[R],h=e.pedigrees.get(`${H}|${w}`);h&&(b=!0),v.push({fromId:i.traceB.nodes[R+1],toId:H,edge:"child",familyId:w,...h?{pedigree:h}:{}})}b||(f===0||u===0||g?c+=Math.pow(2,-(f+u)):c+=2*Math.pow(2,-(f+u)));let S=[...i.traceA.nodes,...i.traceB.nodes.slice(0,-1).reverse()],z=m?[i.mrcaId,m]:[i.mrcaId],N=f>=1?i.traceA.nodes[1]:void 0,F=Se(f,u,g,ae(e,n),ht(e,N));d.push({id:`blood:${S.join(">")}:${m??""}`,fromId:t,toId:n,steps:v,nodeIds:S,degrees:v.length,marriageCount:0,isBlood:!0,upSteps:f,downSteps:u,mrcaIds:z,isHalf:g,isCoupleMrca:x,...b?{hasNonBiologicalLink:!0}:{},classification:F})}return d.sort((l,i)=>{if(!!l.hasNonBiologicalLink!=!!i.hasNonBiologicalLink)return l.hasNonBiologicalLink?1:-1;if(l.degrees!==i.degrees)return l.degrees-i.degrees;let p=Math.abs(l.upSteps-l.downSteps),f=Math.abs(i.upSteps-i.downSteps);return p!==f?p-f:l.isHalf!==i.isHalf?l.isHalf?1:-1:l.id.localeCompare(i.id)}),{paths:d,estimatedSharedDna:c>0?Math.min(1,c):null}}function ct(e,t,n,r,s,o){let a=new Map,c=new Map,d=new Set;a.set(t,0);let l=[{id:t,cost:0}],i=m=>{l.push(m);let v=l.length-1;for(;v>0;){let b=v-1>>1;if(l[b].cost<=l[v].cost)break;let S=l[b];l[b]=l[v],l[v]=S,v=b}},p=()=>{if(l.length===0)return;let m=l[0],v=l.pop();if(l.length>0){l[0]=v;let b=0;for(;;){let S=b*2+1,z=S+1,N=b;if(S<l.length&&l[S].cost<l[N].cost&&(N=S),z<l.length&&l[z].cost<l[N].cost&&(N=z),N===b)break;let F=l[b];l[b]=l[N],l[N]=F,b=N}}return m};for(;l.length>0;){let m=p();if(d.has(m.id))continue;if(d.add(m.id),m.id===n)break;let v=e.neighborsByPerson.get(m.id);if(v)for(let b of v){if(d.has(b.toId)||s?.has(b.toId)||o?.has(`${m.id}|${b.toId}|${b.edge}`))continue;let S=b.edge==="spouse"?r:1,z=m.cost+S,N=a.get(b.toId);(N===void 0||z<N)&&(a.set(b.toId,z),c.set(b.toId,{fromId:m.id,edge:b}),i({id:b.toId,cost:z}))}}let f=a.get(n);if(f===void 0)return null;let u=[],g=[n],x=n;for(;x!==t;){let m=c.get(x);if(!m)return null;u.push({fromId:m.fromId,toId:x,edge:m.edge.edge,familyId:m.edge.familyId,...m.edge.pedigree?{pedigree:m.edge.pedigree}:{}}),g.push(m.fromId),x=m.fromId}return u.reverse(),g.reverse(),{cost:f,steps:u,nodeIds:g}}function pt(e,t,n,r,s){let o=ct(e,t,n,r);if(!o)return[];let a=[o],c=[],d=new Set([o.nodeIds.join("\0")]),l=i=>i.edge==="spouse"?r:1;for(let i=1;i<s;i++){let p=a[i-1];for(let u=0;u<p.steps.length;u++){let g=p.nodeIds[u],x=p.nodeIds.slice(0,u+1),m=p.steps.slice(0,u),v=x.join("\0"),b=new Set(x.slice(0,-1)),S=new Set;for(let w of a)if(w.nodeIds.length>u&&w.nodeIds.slice(0,u+1).join("\0")===v){let h=w.steps[u];h&&S.add(`${h.fromId}|${h.toId}|${h.edge}`)}let z=ct(e,g,n,r,b,S);if(!z)continue;let N=[...x.slice(0,-1),...z.nodeIds],F=N.join("\0");if(d.has(F))continue;d.add(F);let R=[...m,...z.steps],H=m.reduce((w,h)=>w+l(h),0);c.push({cost:H+z.cost,steps:R,nodeIds:N})}if(c.length===0)break;c.sort((u,g)=>u.cost-g.cost||u.steps.length-g.steps.length);let f=c.shift();if(f.cost>o.cost+1e-6)break;a.push(f)}return a}function ze(e,t,n,r,s){let o=r.filter(x=>x.edge==="spouse").length,a=hn(e,t,n,r),c=0,d=0,l=!1,i=!1,p=!1,f=[];if(o===0){let x=!1,m=!0;for(let v of r)if(v.edge==="parent"){if(x){m=!1;break}c++}else v.edge==="child"&&(x=!0,d++);if(m){l=!0;let v=s[c],S=(c>=1?r[c-1]:void 0)?.coupleSpouseId;p=!!S,f=S?[v,S]:[v],(a.kind==="sibling"||a.kind==="aunt-uncle"||a.kind==="niece-nephew"||a.kind==="cousin")&&(i=a.isHalf)}}let u=r.some(x=>!!x.pedigree),g=r.find(x=>x.coupleSpouseId)?.coupleSpouseId??"";return{id:`conn:${s.join(">")}:${g}`,fromId:t,toId:n,steps:r,nodeIds:s,degrees:r.length,marriageCount:o,isBlood:l,upSteps:c,downSteps:d,mrcaIds:f,isHalf:i,isCoupleMrca:p,...u?{hasNonBiologicalLink:!0}:{},classification:a}}function mn(e){if(e.isBlood&&e.isCoupleMrca&&e.upSteps>=1&&e.downSteps>=1){let n=e.nodeIds.slice(0,e.upSteps).join(","),r=e.nodeIds.slice(e.upSteps+1).join(","),s=[...e.mrcaIds].sort().join("+");return`blood:${n}|${s}|${r}`}let t=[];for(let n=0;n<e.steps.length;n++){let r=e.steps[n],s=e.steps[n+1];if(r.edge==="parent"&&s&&s.edge==="child"&&r.familyId===s.familyId){t.push(`${r.fromId}-sib(${r.familyId})-${s.toId}`),n++;continue}t.push(`${r.fromId}-${r.edge}-${r.toId}`)}return t.join("|")}function ut(e,t){for(let n=0;n<t.steps.length-1;n++){let r=t.steps[n],s=t.steps[n+1];if(r.edge==="parent"&&s.edge==="spouse"&&e.parentsByPerson.get(r.fromId)?.some(a=>a.parentId===s.toId)||r.edge==="spouse"&&s.edge==="child"&&e.childrenByPerson.get(r.fromId)?.some(a=>a.childId===s.toId)||r.edge==="child"&&s.edge==="parent"&&e.spousesByPerson.get(r.fromId)?.some(a=>a.spouseId===s.toId))return!0}return!1}function De(e,t,n,r={}){let s=r.mode??"closest",o=Math.max(1,Math.min(20,Math.floor(r.maxPaths??5))),a=r.includeLongerBloodPaths===!0;if(!e.peopleById.has(t)||!e.peopleById.has(n))return{fromId:t,toId:n,mode:s,paths:[],totalBloodPaths:0,areSpouses:!1,estimatedSharedDna:null};let c=(e.spousesByPerson.get(t)??[]).some(g=>g.spouseId===n);if(t===n){let g={id:`self:${t}`,fromId:t,toId:n,steps:[],nodeIds:[t],degrees:0,marriageCount:0,isBlood:!0,upSteps:0,downSteps:0,mrcaIds:[t],isHalf:!1,isCoupleMrca:!1,classification:{kind:"self"}};return{fromId:t,toId:n,mode:s,paths:[g],totalBloodPaths:1,areSpouses:!1,estimatedSharedDna:null}}let d=gn(e,t,n),l=d.paths.length>0?d.paths[0].degrees:1/0,i=a?d.paths:d.paths.filter(g=>g.degrees===l);if(s==="blood")return{fromId:t,toId:n,mode:s,paths:i.slice(0,o),totalBloodPaths:d.paths.length,areSpouses:c,estimatedSharedDna:d.estimatedSharedDna};let p=[],f=new Set,u=g=>{let x=mn(g);f.has(x)||(f.add(x),p.push(g))};if(s==="closest"){if(c){let g=(e.spousesByPerson.get(t)??[]).find(x=>x.spouseId===n);g&&u(ze(e,t,n,[{fromId:t,toId:n,edge:"spouse",familyId:g.familyId}],[t,n]))}if(i.length>0)for(let g of i)u(g);else if(p.length===0){let x=pt(e,t,n,1.35,Math.max(o*2,8)).map(m=>ze(e,t,n,m.steps,m.nodeIds)).filter(m=>!ut(e,m));for(let m of x)u(m)}}else{let x=pt(e,t,n,1,Math.max(o*2,8)).map(m=>ze(e,t,n,m.steps,m.nodeIds)).filter(m=>!ut(e,m));for(let m of x)u(m)}return{fromId:t,toId:n,mode:s,paths:p.slice(0,o),totalBloodPaths:d.paths.length,areSpouses:c,estimatedSharedDna:d.estimatedSharedDna}}var bn="http://www.w3.org/2000/svg";function wn(e,t,n){let r=e.trim().split(/\s+/).filter(Boolean);if(r.length===0)return[];let s=[],o="";for(let c of r){if(!o){o=c;continue}if(`${o} ${c}`.length<=t)o=`${o} ${c}`;else if(s.push(o),o=c,s.length===n-1)break}o&&s.push(o);let a=s.join(" ").split(/\s+/).length;if(a<r.length&&s.length>0){let c=r.slice(a).join(" ");s[s.length-1]=`${s[s.length-1]} ${c}`}return s.slice(0,n).map(c=>c.length<=t?c:`${c.slice(0,Math.max(1,t-1)).trimEnd()}\u2026`)}function gt(e){let t=e.trim().split(/\s+/).filter(Boolean);return t.length===0?"?":t.length===1?t[0].slice(0,2).toUpperCase():`${t[0][0]??""}${t[t.length-1][0]??""}`.toUpperCase()}function mt(e){return e==="M"?"rf-sex-m":e==="F"?"rf-sex-f":e==="X"?"rf-sex-x":"rf-sex-u"}function yn(e,t){let n=U(t);return e.role==="start"?n.badgeMe:e.role==="end"?n.badgeTarget:null}function bt(e,t){let{graph:n,path:r,settings:s,locale:o,selectedPersonId:a,portraitUrls:c}=t,d=U(o),l=at(n,r,{showGenGrid:s.showGenGrid,siblingStyle:s.siblingStyle});e.setAttribute("viewBox",`0 0 ${l.width} ${l.height}`),e.setAttribute("width",String(l.width)),e.setAttribute("height",String(l.height));let i=[];i.push("<defs>"),i.push('<marker id="rf-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">','<path d="M 1.5 1.5 L 8.5 5 L 1.5 8.5 z" class="rf-arrow-fill" />',"</marker>");for(let p of l.nodes){let f=`rf-clip-${p.id.replace(/[^a-zA-Z0-9_-]/g,"_")}`,u=p.x+26,g=p.y+p.height/2;i.push(`<clipPath id="${X(f)}"><circle cx="${u}" cy="${g}" r="16" /></clipPath>`)}if(i.push("</defs>"),i.push('<g class="rf-scene">'),s.showGenGrid&&l.generationGuides.length>1){i.push('<g class="rf-gen-guides" aria-hidden="true">');for(let p of l.generationGuides)i.push(`<line class="rf-gen-line" x1="12" y1="${p.yCenter}" x2="${l.width-12}" y2="${p.yCenter}" />`,`<text class="rf-gen-label" x="14" y="${p.yCenter-6}">${X(d.genLabel(p.gen))}</text>`);i.push("</g>")}i.push('<g class="rf-edges">');for(let p of l.edges)if(p.edge==="spouse"){let f=p.fromPoint.y-2.5,u=p.fromPoint.y+2.5;if(i.push(`<line class="rf-edge-spouse" x1="${p.fromPoint.x}" y1="${f}" x2="${p.toPoint.x}" y2="${f}" />`,`<line class="rf-edge-spouse" x1="${p.fromPoint.x}" y1="${u}" x2="${p.toPoint.x}" y2="${u}" />`),p.isCoupleBar){let g=(p.fromPoint.x+p.toPoint.x)/2,x=p.fromPoint.y;i.push(`<circle class="rf-couple-node" cx="${g}" cy="${x}" r="4.5" />`)}else if(s.showEdgeLabels){let g=de("spouse",p.targetSex,o),x=Math.max(44,g.length*6.6+14);i.push(`<g class="rf-edge-pill" transform="translate(${p.labelPoint.x}, ${p.labelPoint.y})">`,`<rect class="rf-edge-pill-bg rf-edge-pill-spouse" x="${-x/2}" y="-9" width="${x}" height="18" rx="9" />`,`<text class="rf-edge-pill-text" x="0" y="3.5" text-anchor="middle">${X(g)}</text>`,"</g>")}}else{let f=p.pedigree?"rf-edge-line rf-edge-nonbio":"rf-edge-line";if(i.push(`<path class="${f}" d="${X(p.svgPath)}" marker-end="url(#rf-arrow)" />`),s.showEdgeLabels){let u=p.toCoupleApex?d.stepParents:de(p.edge,p.targetSex,o,{isHalf:p.isHalfSibling}),g=p.pedigree?`${u} (${p.pedigree})`:u,x=Math.max(46,g.length*6.6+14);i.push(`<g class="rf-edge-pill" transform="translate(${p.labelPoint.x}, ${p.labelPoint.y})">`,`<rect class="rf-edge-pill-bg" x="${-x/2}" y="-9" width="${x}" height="18" rx="9" />`,`<text class="rf-edge-pill-text" x="0" y="3.5" text-anchor="middle">${X(g)}</text>`,"</g>")}}i.push("</g>"),i.push('<g class="rf-nodes">');for(let p of l.nodes){let f=a===p.id,u=p.role==="mrca"||p.role==="mrca-spouse",g=p.role==="start",x=p.role==="end",m=J(p.person,d.unknownName),v=s.showDates?ge(p.person.birth?.date,p.person.death?.date,{locale:o,compact:!0}):"",b=s.showPortraits&&p.person.primaryMediaId?c.get(p.person.primaryMediaId):void 0,S=s.showPortraits,z=S?p.x+50:p.x+14,F=wn(m,S?19:24,2),R=yn(p,o),H=["rf-node","person-region",mt(p.person.sex),f?"rf-selected":"",u?"rf-mrca":"",g?"rf-role-start":"",x?"rf-role-end":""].filter(Boolean).join(" "),w=[m];if(v&&w.push(v),u&&w.push(d.badgeCommonAncestor),i.push(`<g class="${H}" data-person-id="${X(p.id)}" tabindex="0" role="button" aria-label="${X(w.join(", "))}">`),f&&i.push(`<rect class="rf-selection-ring" x="${p.x-3}" y="${p.y-3}" width="${p.width+6}" height="${p.height+6}" rx="12" />`),i.push(`<rect class="rf-card-bg" x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" rx="10" />`),i.push(`<path class="rf-card-stripe" d="M ${p.x+5} ${p.y+1} L ${p.x+5} ${p.y+p.height-1} A 4 4 0 0 1 ${p.x+1} ${p.y+p.height-5} L ${p.x+1} ${p.y+5} A 4 4 0 0 1 ${p.x+5} ${p.y+1} Z" />`),S){let $=p.x+26,M=p.y+p.height/2,j=`rf-clip-${p.id.replace(/[^a-zA-Z0-9_-]/g,"_")}`;i.push(`<circle class="rf-avatar-bg" cx="${$}" cy="${M}" r="16" />`),b?i.push(`<image class="rf-avatar-img" data-media-id="${X(p.person.primaryMediaId??"")}" href="${X(b)}" x="${$-16}" y="${M-16}" width="32" height="32" preserveAspectRatio="xMidYMid slice" clip-path="url(#${X(j)})" />`):i.push(`<text class="rf-avatar-initials" x="${$}" y="${M+4}" text-anchor="middle">${X(gt(m))}</text>`),i.push(`<circle class="rf-avatar-ring" cx="${$}" cy="${M}" r="16" />`)}if(R){let $=p.x+p.width-24,M=p.y+7;i.push(`<rect class="rf-role-pill" x="${$}" y="${M}" width="18" height="16" rx="8" />`,`<text class="rf-role-pill-text" x="${$+9}" y="${M+11.5}" text-anchor="middle">${X(R)}</text>`)}let h=!!v,I=F.length===1?h?p.y+29:p.y+38:h?p.y+23:p.y+30;if(F.forEach(($,M)=>{i.push(`<text class="rf-card-name" x="${z}" y="${I+M*15}">${X($)}</text>`)}),h){let $=F.length===1?p.y+49:p.y+56;i.push(`<text class="rf-card-dates" x="${z}" y="${$}">${X(v)}</text>`)}i.push("</g>")}return i.push("</g>"),i.push("</g>"),e.innerHTML=i.join(""),l}function wt(e,t){let n=e.querySelectorAll("g.rf-node[data-person-id]");for(let r of n){let s=r.getAttribute("data-person-id"),o=!!(t&&s===t);r.classList.toggle("rf-selected",o);let a=r.querySelector(".rf-selection-ring");if(o&&!a){let c=r.querySelector(".rf-card-bg");if(c){let d=document.createElementNS(bn,"rect");d.setAttribute("class","rf-selection-ring"),d.setAttribute("x",String(Number(c.getAttribute("x"))-3)),d.setAttribute("y",String(Number(c.getAttribute("y"))-3)),d.setAttribute("width",String(Number(c.getAttribute("width"))+6)),d.setAttribute("height",String(Number(c.getAttribute("height"))+6)),d.setAttribute("rx","12"),r.insertBefore(d,c)}}else!o&&a&&a.remove()}}function yt(e){let{graph:t,path:n,settings:r,locale:s,selectedPersonId:o,portraitUrls:a}=e,c=we(n,r.siblingStyle),d=U(s),l=new Set(c.mrcaIds),i=[0];for(let f=0;f<c.steps.length;f++){let u=c.steps[f].edge;i.push(i[f]+(u==="parent"?1:u==="child"?-1:0))}let p=[];for(let f=0;f<c.nodeIds.length;f++){let u=c.nodeIds[f],g=t.peopleById.get(u);if(!g)continue;if(f>0){let M=c.steps[f-1],K=M.edge==="parent"&&!!M.coupleSpouseId?d.stepParents:de(M.edge,g.sex,s,{isHalf:M.isHalfSibling}),y=M.pedigree?`${K} (${M.pedigree})`:K,P=M.edge==="parent"?"\u2191":M.edge==="child"?"\u2193":M.edge==="sibling"?"\u2194":"\u2550",A=M.edge==="spouse"?"rf-step-connector-spouse":"rf-step-connector-blood";p.push(`<div class="rf-step-connector ${A}" aria-hidden="true">`,'<span class="rf-step-line"></span>',`<span class="rf-step-badge"><span class="rf-step-glyph">${P}</span>${T(y)}</span>`,'<span class="rf-step-line"></span>',"</div>")}let x=J(g,d.unknownName),m=r.showDates?ge(g.birth?.date,g.death?.date,{locale:s,compact:!0}):"",v=f===0,b=f===c.nodeIds.length-1,S=c.isBlood&&l.has(u)&&!v&&!b,z=o===u,N=i[f],F="",H=(f>0?c.steps[f-1]?.coupleSpouseId:void 0)??(S&&c.isCoupleMrca&&c.mrcaIds.length===2?c.mrcaIds.find(M=>M!==u):void 0);if(H){let M=t.peopleById.get(H);if(M){let j=J(M,d.unknownName);F=`<div class="rf-trail-partner" data-person-id="${T(M.id)}">&amp; ${T(j)}</div>`}}let w=r.showPortraits&&g.primaryMediaId?a.get(g.primaryMediaId):void 0,h=["rf-trail-card",mt(g.sex),z?"rf-trail-selected":"",S?"rf-trail-mrca":""].filter(Boolean).join(" "),I=[];v&&I.push(`<span class="rf-pill rf-pill-start">${T(d.badgeMe)}</span>`),b&&!v&&I.push(`<span class="rf-pill rf-pill-end">${T(d.badgeTarget)}</span>`),S&&I.push(`<span class="rf-pill rf-pill-mrca">${T(d.badgeCommonAncestor)}</span>`),c.steps.length>0&&I.push(`<span class="rf-pill rf-pill-gen">${T(d.genLabel(N))}</span>`);let $=r.showPortraits?w?`<img class="rf-trail-avatar" src="${T(w)}" alt="" />`:`<span class="rf-trail-avatar rf-trail-avatar-fallback">${T(gt(x))}</span>`:"";p.push(`<button type="button" class="${h}" data-person-id="${T(u)}">`,$,'<span class="rf-trail-body">','<span class="rf-trail-top">',`<span class="rf-trail-name">${T(x)}</span>`,`<span class="rf-trail-badges">${I.join("")}</span>`,"</span>",m?`<span class="rf-trail-dates">${T(m)}</span>`:"",F,"</span>","</button>")}return`<div class="rf-trail-list">${p.join("")}</div>`}var xt=`:root {
  color-scheme: light;
  --rf-bg: var(--oaks-bg, #ffffff);
  --rf-canvas: var(--oaks-canvas, #f8fafc);
  --rf-surface: var(--oaks-surface-solid, #ffffff);
  --rf-surface-hover: var(--oaks-surface-hover, #f1f5f9);
  --rf-border: var(--oaks-border, #e2e8f0);
  --rf-border-strong: var(--oaks-border-strong, #cbd5e1);
  --rf-text: var(--oaks-text, #0f172a);
  --rf-muted: var(--oaks-text-muted, #64748b);
  --rf-accent: var(--oaks-accent, #2563eb);
  --rf-accent-soft: var(--oaks-accent-soft, #eff6ff);
  --rf-selection: var(--oaks-selection, #0f172a);
  --rf-start-bg: #dbeafe;
  --rf-start-text: #1d4ed8;
  --rf-end-bg: #d1fae5;
  --rf-end-text: #047857;
  --rf-mrca-bg: #fef3c7;
  --rf-mrca-border: #f59e0b;
  --rf-mrca-text: #92400e;
  --rf-edge: #94a3b8;
  --rf-edge-spouse: #e11d48;
  --rf-edge-pill-bg: #ffffff;
  --rf-edge-pill-border: #cbd5e1;
  --rf-male: #3b82f6;
  --rf-female: #ec4899;
  --rf-other: #8b5cf6;
  --rf-unknown: #94a3b8;
  --rf-card-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

:root[data-theme='dark'] {
  color-scheme: dark;
  --rf-bg: var(--oaks-bg, #0f172a);
  --rf-canvas: var(--oaks-canvas, #0b1220);
  --rf-surface: var(--oaks-surface-solid, #1e293b);
  --rf-surface-hover: var(--oaks-surface-hover, #273449);
  --rf-border: var(--oaks-border, #334155);
  --rf-border-strong: var(--oaks-border-strong, #475569);
  --rf-text: var(--oaks-text, #f1f5f9);
  --rf-muted: var(--oaks-text-muted, #94a3b8);
  --rf-accent: var(--oaks-accent, #60a5fa);
  --rf-accent-soft: var(--oaks-accent-soft, rgba(37, 99, 235, 0.22));
  --rf-selection: var(--oaks-selection, #f8fafc);
  --rf-start-bg: rgba(37, 99, 235, 0.28);
  --rf-start-text: #93c5fd;
  --rf-end-bg: rgba(16, 185, 129, 0.24);
  --rf-end-text: #6ee7b7;
  --rf-mrca-bg: rgba(245, 158, 11, 0.18);
  --rf-mrca-border: #d97706;
  --rf-mrca-text: #fcd34d;
  --rf-edge: #64748b;
  --rf-edge-spouse: #fb7185;
  --rf-edge-pill-bg: #1e293b;
  --rf-edge-pill-border: #475569;
  --rf-male: #60a5fa;
  --rf-female: #f472b6;
  --rf-other: #a78bfa;
  --rf-unknown: #64748b;
  --rf-card-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
}

* {
  box-sizing: border-box;
}

html,
body,
#app {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rf-bg);
  color: var(--rf-text);
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
  font-size: 13px;
  line-height: 1.4;
}

button:focus:not(:focus-visible),
input:focus:not(:focus-visible),
.person-region:focus:not(:focus-visible) {
  outline: none;
}

button:focus-visible,
input:focus-visible,
.person-region:focus-visible {
  outline: 2px solid var(--rf-accent);
  outline-offset: 2px;
}

.rf-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: var(--rf-bg);
  position: relative;
}

/* \u2500\u2500 Top Picker Bar \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */

.rf-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--rf-border);
  background: var(--rf-surface);
  flex-shrink: 0;
  z-index: 20;
}

.rf-picker-group {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  position: relative;
}

.rf-picker-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.rf-picker-tag-a {
  background: var(--rf-start-bg);
  color: var(--rf-start-text);
}

.rf-picker-tag-b {
  background: var(--rf-end-bg);
  color: var(--rf-end-text);
}

.rf-combobox {
  position: relative;
  flex: 1;
  min-width: 0;
}

.rf-input {
  width: 100%;
  height: 30px;
  padding: 0 26px 0 9px;
  border: 1px solid var(--rf-border-strong);
  border-radius: 7px;
  background: var(--rf-bg);
  color: var(--rf-text);
  font-size: 12.5px;
  font-family: inherit;
  user-select: text;
  transition: border-color 0.12s;
}

.rf-input:hover {
  border-color: var(--rf-accent);
}

.rf-input::placeholder {
  color: var(--rf-muted);
}

.rf-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 240px;
  overflow-y: auto;
  background: var(--rf-surface);
  border: 1px solid var(--rf-border-strong);
  border-radius: 8px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.16);
  z-index: 60;
  padding: 4px;
}

.rf-dropdown[hidden] {
  display: none;
}

.rf-dropdown-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--rf-text);
  text-align: left;
  cursor: pointer;
  font-size: 12.5px;
  font-family: inherit;
}

.rf-dropdown-item:hover,
.rf-dropdown-item.rf-active {
  background: var(--rf-accent-soft);
}

.rf-dropdown-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.rf-dropdown-dates {
  color: var(--rf-muted);
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}

.rf-dropdown-empty {
  padding: 8px;
  color: var(--rf-muted);
  font-size: 12px;
  text-align: center;
}

.rf-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--rf-border-strong);
  border-radius: 7px;
  background: var(--rf-bg);
  color: var(--rf-text);
  cursor: pointer;
  flex-shrink: 0;
  line-height: 0;
  transition:
    background 0.12s,
    border-color 0.12s;
}

.rf-icon-btn svg {
  display: block;
}

.rf-icon-btn:hover {
  background: var(--rf-surface-hover);
  border-color: var(--rf-accent);
}

/* \u2500\u2500 Summary Banner \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */

.rf-summary {
  padding: 10px 14px;
  border-bottom: 1px solid var(--rf-border);
  background: var(--rf-surface);
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
  user-select: text;
  z-index: 10;
}

.rf-summary[hidden] {
  display: none;
}

.rf-summary-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.rf-headline-wrap {
  min-width: 0;
  flex: 1;
}

.rf-headline {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--rf-text);
  line-height: 1.25;
}

.rf-sentence {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: var(--rf-muted);
}

.rf-summary-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.rf-segmented {
  display: inline-flex;
  border: 1px solid var(--rf-border-strong);
  border-radius: 7px;
  overflow: hidden;
  background: var(--rf-bg);
}

.rf-seg-btn {
  border: none;
  background: transparent;
  color: var(--rf-muted);
  padding: 4px 9px;
  font-size: 11.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}

.rf-seg-btn[aria-pressed='true'] {
  background: var(--rf-accent-soft);
  color: var(--rf-accent);
}

.rf-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.rf-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  background: var(--rf-canvas);
  border: 1px solid var(--rf-border);
  color: var(--rf-text);
}

.rf-chip-mrca {
  background: var(--rf-mrca-bg);
  border-color: var(--rf-mrca-border);
  color: var(--rf-mrca-text);
}

.rf-chip-dna {
  background: var(--rf-accent-soft);
  border-color: transparent;
  color: var(--rf-accent);
}

.rf-chip-btn {
  font-family: inherit;
  cursor: pointer;
  border-color: var(--rf-accent);
  color: var(--rf-accent);
  background: var(--rf-bg);
  transition: background 0.12s;
}

.rf-chip-btn:hover {
  background: var(--rf-accent-soft);
}

.rf-paths-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.rf-path-tab {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--rf-border-strong);
  background: var(--rf-bg);
  color: var(--rf-muted);
  font-size: 11.5px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
}

.rf-path-tab:hover {
  border-color: var(--rf-accent);
  color: var(--rf-text);
}

.rf-path-tab[aria-selected='true'] {
  background: var(--rf-accent);
  border-color: var(--rf-accent);
  color: #ffffff;
}

/* \u2500\u2500 Main Stage (Graph Canvas + Trail Container) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */

.rf-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  background: var(--rf-canvas);
  overflow: hidden;
}

.rf-graph-host {
  width: 100%;
  height: 100%;
  position: relative;
}

.rf-graph-host[hidden] {
  display: none;
}

.rf-trail-host {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  padding: 14px 12px 56px;
}

.rf-trail-host[hidden] {
  display: none;
}

.rf-empty-state {
  flex-direction: column;
  gap: 8px;
}

.rf-empty-action {
  margin-top: 6px;
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid var(--rf-accent);
  background: var(--rf-accent-soft);
  color: var(--rf-accent);
  font-size: 12.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  pointer-events: auto;
}

.rf-empty-action:hover {
  filter: brightness(0.96);
}

/* \u2500\u2500 SVG Relationship Graph Styling \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */

.rf-gen-line {
  stroke: var(--rf-border);
  stroke-width: 1;
  stroke-dasharray: 4 4;
}

.rf-gen-label {
  fill: var(--rf-muted);
  font-size: 10.5px;
  font-weight: 600;
}

.rf-edge-line {
  fill: none;
  stroke: var(--rf-edge);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.rf-edge-nonbio {
  stroke-dasharray: 5 4;
}

.rf-arrow-fill {
  fill: var(--rf-edge);
}

.rf-edge-spouse {
  stroke: var(--rf-edge-spouse);
  stroke-width: 1.8;
  stroke-linecap: round;
}

.rf-couple-node {
  fill: var(--rf-surface);
  stroke: var(--rf-edge-spouse);
  stroke-width: 2;
}

.rf-edge-pill-bg {
  fill: var(--rf-edge-pill-bg);
  stroke: var(--rf-edge-pill-border);
  stroke-width: 1;
}

.rf-edge-pill-spouse {
  stroke: var(--rf-edge-spouse);
}

.rf-edge-pill-text {
  fill: var(--rf-muted);
  font-size: 10.5px;
  font-weight: 600;
}

.rf-node {
  cursor: pointer;
}

.rf-card-bg {
  fill: var(--rf-surface);
  stroke: var(--rf-border-strong);
  stroke-width: 1.25;
  filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.08));
  transition: stroke 0.12s;
}

.rf-node:hover .rf-card-bg {
  stroke: var(--rf-accent);
}

.rf-node.rf-mrca .rf-card-bg {
  stroke: var(--rf-mrca-border);
  stroke-width: 1.75;
}

.rf-selection-ring {
  fill: none;
  stroke: var(--rf-selection);
  stroke-width: 2.5;
}

.rf-sex-m .rf-card-stripe {
  fill: var(--rf-male);
}
.rf-sex-f .rf-card-stripe {
  fill: var(--rf-female);
}
.rf-sex-x .rf-card-stripe {
  fill: var(--rf-other);
}
.rf-sex-u .rf-card-stripe {
  fill: var(--rf-unknown);
}

.rf-avatar-bg {
  fill: var(--rf-canvas);
}

.rf-avatar-ring {
  fill: none;
  stroke: var(--rf-border);
  stroke-width: 1;
}

.rf-avatar-initials {
  fill: var(--rf-muted);
  font-size: 11px;
  font-weight: 700;
}

.rf-role-start .rf-role-pill {
  fill: var(--rf-start-bg);
}
.rf-role-start .rf-role-pill-text {
  fill: var(--rf-start-text);
  font-size: 10px;
  font-weight: 700;
}

.rf-role-end .rf-role-pill {
  fill: var(--rf-end-bg);
}
.rf-role-end .rf-role-pill-text {
  fill: var(--rf-end-text);
  font-size: 10px;
  font-weight: 700;
}

.rf-card-name {
  fill: var(--rf-text);
  font-size: 12.5px;
  font-weight: 600;
}

.rf-card-dates {
  fill: var(--rf-muted);
  font-size: 11px;
}

/* \u2500\u2500 Vertical Trail Styling \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */

.rf-trail-list {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  max-width: 520px;
  margin: 0 auto;
}

.rf-trail-card {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 11px;
  border: 1px solid var(--rf-border-strong);
  border-left-width: 4px;
  border-radius: 9px;
  background: var(--rf-surface);
  color: var(--rf-text);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  box-shadow: var(--rf-card-shadow);
  transition:
    border-color 0.12s,
    background 0.12s;
}

.rf-trail-card:hover {
  background: var(--rf-surface-hover);
}

.rf-trail-card.rf-sex-m {
  border-left-color: var(--rf-male);
}
.rf-trail-card.rf-sex-f {
  border-left-color: var(--rf-female);
}
.rf-trail-card.rf-sex-x {
  border-left-color: var(--rf-other);
}
.rf-trail-card.rf-sex-u {
  border-left-color: var(--rf-unknown);
}

.rf-trail-card.rf-trail-mrca {
  border-color: var(--rf-mrca-border);
  border-left-width: 4px;
}

.rf-trail-card.rf-trail-selected {
  box-shadow: 0 0 0 2px var(--rf-selection);
}

.rf-trail-avatar {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid var(--rf-border);
}

.rf-trail-avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--rf-canvas);
  color: var(--rf-muted);
  font-size: 11px;
  font-weight: 700;
}

.rf-trail-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.rf-trail-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.rf-trail-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--rf-text);
  word-break: break-word;
}

.rf-trail-badges {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.rf-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}

.rf-pill-start {
  background: var(--rf-start-bg);
  color: var(--rf-start-text);
}

.rf-pill-end {
  background: var(--rf-end-bg);
  color: var(--rf-end-text);
}

.rf-pill-mrca {
  background: var(--rf-mrca-bg);
  color: var(--rf-mrca-text);
}

.rf-pill-gen {
  background: var(--rf-canvas);
  border: 1px solid var(--rf-border);
  color: var(--rf-muted);
}

.rf-trail-dates {
  font-size: 11.5px;
  color: var(--rf-muted);
}

.rf-trail-partner {
  font-size: 11.5px;
  color: var(--rf-mrca-text);
  font-weight: 500;
  margin-top: 2px;
}

.rf-step-connector {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2px 0;
}

.rf-step-line {
  width: 2px;
  height: 8px;
  background: var(--rf-edge);
}

.rf-step-connector-spouse .rf-step-line {
  background: var(--rf-edge-spouse);
}

.rf-step-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 9px;
  border-radius: 999px;
  border: 1px solid var(--rf-border-strong);
  background: var(--rf-surface);
  color: var(--rf-muted);
  font-size: 11px;
  font-weight: 600;
}

.rf-step-connector-spouse .rf-step-badge {
  border-color: var(--rf-edge-spouse);
  color: var(--rf-edge-spouse);
}

.rf-step-glyph {
  font-weight: 700;
}

/* \u2500\u2500 Narrow Pane Responsive Rules (placed after base rules) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */

@media (max-width: 520px) {
  .rf-controls {
    grid-template-columns: minmax(0, 1fr) 30px;
    grid-template-rows: auto auto;
    padding: 7px 9px;
    gap: 6px;
  }

  .rf-picker-group-a {
    grid-column: 1;
    grid-row: 1;
  }

  .rf-picker-group-b {
    grid-column: 1;
    grid-row: 2;
  }

  .rf-swap-btn {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: center;
  }

  .rf-swap-btn svg {
    transform: rotate(90deg);
  }

  .rf-summary {
    padding: 8px 10px;
  }

  .rf-headline {
    font-size: 15px;
  }

  .rf-summary-top {
    flex-direction: column;
    gap: 6px;
  }
}
`;var Te=520,vt=8,vn=4,kt=30,kn=["svg","png","print-html"],Sn='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>';function St(e){return e.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[łŁ]/g,"l").toLowerCase()}function It(e){let t=Ze(ee,e),n=t.mode==="blood"||t.mode==="any"?t.mode:"closest",r=t.viewLayout==="graph"||t.viewLayout==="trail"?t.viewLayout:"auto",s=t.siblingStyle==="direct"?"direct":"via-parents",o=Number(t.maxPaths),a=Number.isFinite(o)?Math.max(1,Math.min(10,Math.round(o))):ee.maxPaths;return{mode:n,viewLayout:r,siblingStyle:s,showDates:!!t.showDates,showPortraits:!!t.showPortraits,showEdgeLabels:!!t.showEdgeLabels,showGenGrid:!!t.showGenGrid,maxPaths:a}}function In(e){if(!e||typeof e!="object"||Array.isArray(e))return{};let t=e;return{personAId:typeof t.personAId=="string"?t.personAId:null,personBId:typeof t.personBId=="string"?t.personBId:null,activePathIndex:typeof t.activePathIndex=="number"&&Number.isFinite(t.activePathIndex)?Math.max(0,Math.floor(t.activePathIndex)):0}}var Fe=class{ctx;activeFormat;renderCtrl=Xe();mediaCache;locale;theme;settings;rootPersonId;selectedPersonId;personAId=null;personBId=null;activePathIndex=0;showAllBloodPaths=!1;normalized={simple:{individuals:[],families:[]},pedigrees:new Map};graph=Ne(this.normalized.simple,this.normalized.pedigrees);personOptions=[];isPartial=!1;lastResult=null;loadFailed=!1;destroyed=!1;stageWidth=800;lazyExpandedPairs=new Set;styleEl=null;rootEl=null;pickerAEl=null;pickerBEl=null;swapBtn=null;summaryEl=null;stageEl=null;graphHostEl=null;trailHostEl=null;viewport=null;noticeBanner=null;emptyState=null;resizeObserver=null;constructor(t,n){this.ctx=n,this.activeFormat=t.activeFormat==="hub"?"hub":"simple",this.mediaCache=We(n,{maxWidth:96,maxHeight:96}),this.locale=t.locale??"en",this.theme=t.theme==="dark"?"dark":"light",this.settings=It(t.settings),this.rootPersonId=t.rootPersonId??null,this.selectedPersonId=t.selectedPersonId??null;let r=In(t.pluginState);this.personAId=r.personAId??null,this.personBId=r.personBId??null,this.activePathIndex=r.activePathIndex??0}async mount(){he(this.theme),this.styleEl=fe(xt,"relationship-finder-styles"),this.buildDom(),await this.loadInitialData()}buildDom(){let t=document.getElementById("app");if(!t)return;t.innerHTML="";let n=U(this.locale),r=document.createElement("div");r.className="rf-root";let s=document.createElement("div");s.className="rf-controls";let o=document.createElement("div");o.className="rf-picker-group rf-picker-group-a";let a=document.createElement("span");a.className="rf-picker-tag rf-picker-tag-a",a.textContent=n.badgeMe,a.title=n.personALabel;let c=this.createCombobox(n.personAPlaceholder,n.personALabel,S=>{this.setPersonA(S)});this.pickerAEl=c,o.append(a,c.input.parentElement);let d=document.createElement("button");d.type="button",d.className="rf-icon-btn rf-swap-btn",d.innerHTML=Sn,d.title=n.swapTooltip,d.setAttribute("aria-label",n.swapTooltip),d.addEventListener("click",()=>{this.swapPeople()}),this.swapBtn=d;let l=document.createElement("div");l.className="rf-picker-group rf-picker-group-b";let i=document.createElement("span");i.className="rf-picker-tag rf-picker-tag-b",i.textContent=n.badgeTarget,i.title=n.personBLabel;let p=this.createCombobox(n.personBPlaceholder,n.personBLabel,S=>{this.setPersonB(S)});this.pickerBEl=p,l.append(i,p.input.parentElement),s.append(o,d,l);let f=document.createElement("div");f.className="rf-summary",f.hidden=!0,this.summaryEl=f;let u=document.createElement("div");u.className="rf-stage",this.stageEl=u;let g=document.createElement("div");g.className="rf-graph-host",this.graphHostEl=g;let x=document.createElement("div");x.className="rf-trail-host",x.hidden=!0,this.trailHostEl=x,x.addEventListener("click",S=>{let N=S.target?.closest("[data-person-id]")?.getAttribute("data-person-id");N&&(S.detail>=2?this.ctx.setRootPerson(N):this.handleInPluginSelect(N))});let m=$e({variant:"overlay",tone:"info"});this.noticeBanner=m;let v=Le();v.element.classList.add("rf-empty-state"),this.emptyState=v,u.append(g,x,m.element,v.element),r.append(s,f,u),t.append(r),this.rootEl=r,this.viewport=et({svgId:"rf-svg",ariaLabel:n.title,container:g,fitMode:"clamped",minZoom:.2,maxZoom:2.5,padding:28,dragIgnoreSelector:"button,.oaks-no-drag",defaultToolbarLabels:{zoomIn:n.zoomIn,zoomOut:n.zoomOut,zoomFit:n.fitView}}),this.viewport.ensureMounted(),this.viewport.setTheme(this.theme);let b=this.viewport.getSvg();b&&(b.addEventListener("click",S=>{let N=S.target?.closest?.("g.rf-node[data-person-id]")?.getAttribute("data-person-id");N&&(S.detail>=2?this.ctx.setRootPerson(N):this.handleInPluginSelect(N))}),b.addEventListener("keydown",S=>{let N=S.target?.closest?.("g.rf-node[data-person-id]")?.getAttribute("data-person-id");N&&(S.key==="Enter"?(S.preventDefault(),this.ctx.setRootPerson(N)):S.key===" "&&(S.preventDefault(),this.handleInPluginSelect(N)))})),this.stageWidth=u.clientWidth||800,typeof ResizeObserver<"u"&&(this.resizeObserver=new ResizeObserver(S=>{let z=S[0]?.contentRect;if(!z||z.width<=0)return;let N=this.stageWidth<Te;this.stageWidth=z.width;let F=this.stageWidth<Te;this.settings.viewLayout==="auto"&&N!==F&&this.renderActiveView(!1)}),this.resizeObserver.observe(u))}createCombobox(t,n,r){let s=document.createElement("div");s.className="rf-combobox";let o=document.createElement("input");o.type="text",o.className="rf-input",o.placeholder=t,o.setAttribute("aria-label",n),o.setAttribute("autocomplete","off"),o.setAttribute("role","combobox"),o.setAttribute("aria-expanded","false");let a=document.createElement("div");a.className="rf-dropdown",a.setAttribute("role","listbox"),a.hidden=!0,s.append(o,a);let c=null,d=!1,l=[],i=-1,p=()=>{if(!c){o.value="";return}let b=this.graph.peopleById.get(c),S=U(this.locale);o.value=b?J(b,S.unknownName):""},f=b=>{let S=U(this.locale),z=St(b.trim()),N=z?z.split(/\s+/).filter(Boolean):[];if(N.length===0)l=this.personOptions.slice(0,kt);else{l=[];for(let F of this.personOptions){let R=`${F.foldedName} ${F.lifespan.toLowerCase()} ${F.id.toLowerCase()}`;if(N.every(H=>R.includes(H))&&(l.push(F),l.length>=kt))break}}if(i=l.length>0?0:-1,l.length===0){a.innerHTML=`<div class="rf-dropdown-empty">${T(S.searchNoMatches)}</div>`;return}a.innerHTML=l.map((F,R)=>`<button type="button" class="rf-dropdown-item${R===i?" rf-active":""}" role="option" data-option-idx="${R}"><span class="rf-dropdown-name">${T(F.name)}</span>`+(F.lifespan?`<span class="rf-dropdown-dates">${T(F.lifespan)}</span>`:"")+"</button>").join("")},u=b=>{d=!0,o.setAttribute("aria-expanded","true"),f(b),a.hidden=!1},g=()=>{d&&(d=!1,o.setAttribute("aria-expanded","false"),a.hidden=!0,p())},x=b=>{if(b<0||b>=l.length)return;i=b;let S=a.querySelectorAll(".rf-dropdown-item");S.forEach((z,N)=>{z.classList.toggle("rf-active",N===i)}),S[i]?.scrollIntoView({block:"nearest"})},m=b=>{c=b.id,d=!1,o.setAttribute("aria-expanded","false"),a.hidden=!0,o.value=b.name,r(b.id)};o.addEventListener("focus",()=>{o.select(),u("")}),o.addEventListener("input",()=>{u(o.value)}),o.addEventListener("keydown",b=>{if(!d&&(b.key==="ArrowDown"||b.key==="ArrowUp")){b.preventDefault(),u(o.value);return}d&&(b.key==="ArrowDown"?(b.preventDefault(),x((i+1)%Math.max(1,l.length))):b.key==="ArrowUp"?(b.preventDefault(),x((i-1+l.length)%Math.max(1,l.length))):b.key==="Enter"?(b.preventDefault(),i>=0&&l[i]&&m(l[i])):b.key==="Escape"&&(b.preventDefault(),g(),o.blur()))}),a.addEventListener("mousedown",b=>{b.preventDefault()}),a.addEventListener("click",b=>{let S=b.target?.closest("[data-option-idx]");if(!S)return;let z=Number(S.getAttribute("data-option-idx"));Number.isFinite(z)&&l[z]&&m(l[z])});let v=b=>{s.contains(b.target)||g()};return document.addEventListener("pointerdown",v),{input:o,dropdown:a,setSelectedId(b){c=b,d||p()},setPlaceholder(b){o.placeholder=b},refreshOptions(){d?f(o.value):p()},close:g,destroy(){document.removeEventListener("pointerdown",v)}}}rebuildIndex(){this.graph=Ne(this.normalized.simple,this.normalized.pedigrees);let t=U(this.locale),n=new Intl.Collator(this.locale,{sensitivity:"base"});this.personOptions=this.normalized.simple.individuals.map(r=>{let s=J(r,t.unknownName),o=ge(r.birth?.date,r.death?.date,{locale:this.locale,compact:!0});return{id:r.id,name:s,foldedName:St(s),lifespan:o,sex:r.sex,person:r}}).sort((r,s)=>n.compare(r.name,s.name)),this.pickerAEl?.refreshOptions(),this.pickerBEl?.refreshOptions()}async loadInitialData(){let t=this.renderCtrl.begin(),n=U(this.locale);this.loadFailed=!1,this.noticeBanner?.resetDismissed(),this.emptyState?.show(n.loading);try{let r=await this.ctx.getAll({signal:t.signal});if(this.destroyed||!t.isCurrent())return;let s=r.format==="hub"?"hub":this.activeFormat;this.normalized=Ae(s,r.data),this.isPartial=Qe(r,this.ctx.init.sourceInfo),this.rebuildIndex();let o=this.normalized.simple.individuals[0]?.id??null;(!this.personAId||!this.graph.peopleById.has(this.personAId)&&this.ctx.init.sourceInfo.isEager)&&(this.personAId=(this.rootPersonId&&this.graph.peopleById.has(this.rootPersonId)?this.rootPersonId:null)??o),this.personBId=this.selectedPersonId??this.personBId??this.rootPersonId??this.personAId,this.pickerAEl?.setSelectedId(this.personAId),this.pickerBEl?.setSelectedId(this.personBId),this.updateNoticeBanner(),await this.recomputeAndRender(t)}catch(r){if(le(r)||this.destroyed||!t.isCurrent())return;this.loadFailed=!0,this.renderErrorState()}}updateNoticeBanner(){let t=U(this.locale);this.isPartial?this.noticeBanner?.show(t.partialDatasetNotice,t.dismissNotice,{tone:"info"}):this.noticeBanner?.hide()}renderErrorState(){let t=U(this.locale);this.summaryEl&&(this.summaryEl.hidden=!0),this.graphHostEl&&(this.graphHostEl.hidden=!0),this.trailHostEl&&(this.trailHostEl.hidden=!0),this.emptyState&&(this.emptyState.element.innerHTML=`<div>${T(t.loadError)}</div><button type="button" class="rf-empty-action" data-action="retry">${T(t.retry)}</button>`,this.emptyState.element.hidden=!1,this.emptyState.element.querySelector('[data-action="retry"]')?.addEventListener("click",()=>{this.loadInitialData()}))}persistState(){let t={personAId:this.personAId,personBId:this.personBId,activePathIndex:this.activePathIndex};this.ctx.setPluginState(t)}setPersonA(t){t!==this.personAId&&(this.personAId=t,this.activePathIndex=0,this.showAllBloodPaths=!1,this.pickerAEl?.setSelectedId(t),this.persistState(),this.recomputeAndRender())}setPersonB(t){t!==this.personBId&&(this.personBId=t,this.activePathIndex=0,this.showAllBloodPaths=!1,this.pickerBEl?.setSelectedId(t),this.persistState(),this.recomputeAndRender())}swapPeople(){let t=this.personAId,n=this.personBId;this.personAId=n,this.personBId=t,this.activePathIndex=0,this.showAllBloodPaths=!1,this.pickerAEl?.setSelectedId(this.personAId),this.pickerBEl?.setSelectedId(this.personBId),this.persistState(),this.recomputeAndRender()}handleInPluginSelect(t){this.selectedPersonId=t,this.refreshSelectionVisuals(),this.ctx.selectPerson(t)}async expandLazyPairIfNeeded(t,n,r){if(this.ctx.init.sourceInfo.isEager)return!1;let s=[t,n].sort().join("\0");if(this.lazyExpandedPairs.has(s))return!1;this.lazyExpandedPairs.add(s);try{let o=[this.ctx.getAncestors({personId:t,generations:vt},{signal:r.signal}),this.ctx.getAncestors({personId:n,generations:vt},{signal:r.signal}),this.ctx.getPeople({ids:[t,n],depth:1,includeParents:!0,includeSpouses:!0,includeChildren:!0,includeSiblings:!0},{signal:r.signal})],a=await Promise.allSettled(o);if(this.destroyed||!r.isCurrent())return!1;let c=this.normalized,d=!1;for(let l of a)if(l.status==="fulfilled"&&l.value?.data){let i=l.value.format==="hub"?"hub":this.activeFormat;c=rt(c,Ae(i,l.value.data)),d=!0}if(d)return this.normalized=c,this.rebuildIndex(),!0}catch(o){if(le(o))return!1}return!1}async recomputeAndRender(t){let n=t??this.renderCtrl.begin(),r=U(this.locale);if(this.normalized.simple.individuals.length===0){this.lastResult=null,this.summaryEl&&(this.summaryEl.hidden=!0),this.graphHostEl&&(this.graphHostEl.hidden=!0),this.trailHostEl&&(this.trailHostEl.hidden=!0),this.emptyState?.show(r.noPeople);return}if(!this.personAId||!this.personBId){this.lastResult=null,this.summaryEl&&(this.summaryEl.hidden=!0),this.graphHostEl&&(this.graphHostEl.hidden=!0),this.trailHostEl&&(this.trailHostEl.hidden=!0),this.emptyState?.show(r.pickTwoPeople);return}let s={mode:this.settings.mode,maxPaths:this.showAllBloodPaths?Math.max(this.settings.maxPaths,10):this.settings.maxPaths,includeLongerBloodPaths:this.showAllBloodPaths},o=De(this.graph,this.personAId,this.personBId,s);if(!this.ctx.init.sourceInfo.isEager&&(!this.graph.peopleById.has(this.personAId)||!this.graph.peopleById.has(this.personBId)||o.paths.length===0)){this.emptyState?.show(r.loading);let c=await this.expandLazyPairIfNeeded(this.personAId,this.personBId,n);if(this.destroyed||!n.isCurrent())return;c&&(this.pickerAEl?.setSelectedId(this.personAId),this.pickerBEl?.setSelectedId(this.personBId),o=De(this.graph,this.personAId,this.personBId,s))}this.lastResult=o,this.activePathIndex>=o.paths.length&&(this.activePathIndex=0),this.renderSummary(),this.renderActiveView(!0),this.refreshSelectionVisuals();let a=this.getActivePath();a&&this.settings.showPortraits&&this.schedulePortraits(a,n)}getActivePath(){return!this.lastResult||this.lastResult.paths.length===0?null:this.lastResult.paths[this.activePathIndex]??this.lastResult.paths[0]??null}shouldShowTrail(){return this.settings.viewLayout==="trail"?!0:this.settings.viewLayout==="graph"?!1:this.stageWidth<Te}getPortraitMapForPath(t){let n=new Map,r=new Set([...t.nodeIds,...t.mrcaIds]);for(let s of r){let o=this.graph.peopleById.get(s)?.primaryMediaId;if(!o)continue;let a=this.mediaCache.peek(o);a&&n.set(o,a)}return n}schedulePortraits(t,n){let r=new Set([...t.nodeIds,...t.mrcaIds]),s=[];for(let d of r){let l=this.graph.peopleById.get(d)?.primaryMediaId;l&&this.mediaCache.peek(l)===void 0&&!s.includes(l)&&s.push(l)}if(s.length===0)return;let o=0,a=Math.min(vn,s.length),c=async()=>{for(;o<s.length;){if(this.destroyed||!n.isCurrent())return;let d=s[o++];try{await this.mediaCache.get(d,{signal:n.signal})&&!this.destroyed&&n.isCurrent()&&this.renderActiveView(!1)}catch(l){if(le(l))return}}};for(let d=0;d<a;d++)c()}renderSummary(){let t=this.summaryEl;if(!t)return;let n=U(this.locale),r=this.getActivePath();if(!this.lastResult||!r){t.hidden=!0;return}let s=this.graph.peopleById.get(r.fromId),o=this.graph.peopleById.get(r.toId),a=s?J(s,n.unknownName):n.unknownName,c=o?J(o,n.unknownName):n.unknownName,d=be(ie(r.classification,this.locale)),l=ke(a,c,r.classification,this.locale),i=[];if(r.degrees>0&&i.push(`<span class="rf-chip">${T(n.degrees(r.degrees))}</span>`),r.marriageCount>0&&i.push(`<span class="rf-chip">${T(n.marriages(r.marriageCount))}</span>`),r.isBlood&&r.upSteps>=1&&r.downSteps>=1){let u=r.mrcaIds.map(g=>{let x=this.graph.peopleById.get(g);return x?J(x,n.unknownName):null}).filter(g=>!!g);u.length>0&&i.push(`<span class="rf-chip rf-chip-mrca">${T(n.commonAncestorLabel)}: ${T(u.join(" & "))}</span>`)}if(r.isHalf&&i.push(`<span class="rf-chip">${T(n.badgeHalf)}</span>`),this.lastResult.areSpouses&&r.isBlood&&r.classification.kind!=="self"&&i.push(`<span class="rf-chip">${T(n.badgeAlsoSpouses)}</span>`),r.hasNonBiologicalLink&&i.push(`<span class="rf-chip">${T(n.badgeNonBio)}</span>`),r.isBlood&&!r.hasNonBiologicalLink&&this.lastResult.estimatedSharedDna!==null&&r.classification.kind!=="self"){let u=it(this.lastResult.estimatedSharedDna);i.push(`<span class="rf-chip rf-chip-dna">${T(n.sharedDnaEst(u))}</span>`)}let p=this.lastResult.paths.filter(u=>u.isBlood).length;if(!this.showAllBloodPaths&&this.lastResult.totalBloodPaths>p){let u=this.lastResult.totalBloodPaths-p;i.push(`<button type="button" class="rf-chip rf-chip-btn" data-action="toggle-all-blood">${T(n.moreBloodPaths(u))}</button>`)}else this.showAllBloodPaths&&this.lastResult.totalBloodPaths>1&&i.push(`<button type="button" class="rf-chip rf-chip-btn" data-action="toggle-all-blood">${T(n.showShortestOnly)}</button>`);let f="";this.lastResult.paths.length>1&&(f=`<div class="rf-paths-row" role="tablist">${this.lastResult.paths.map((g,x)=>{let m=be(ie(g.classification,this.locale));return`<button type="button" class="rf-path-tab" role="tab" aria-selected="${x===this.activePathIndex}" data-path-idx="${x}">${T(n.pathTab(x+1,this.lastResult.paths.length))} \xB7 ${T(m)}</button>`}).join("")}</div>`),t.innerHTML=`<div class="rf-summary-top"><div class="rf-headline-wrap"><h2 class="rf-headline">${T(d)}</h2><p class="rf-sentence">${T(l)}</p></div></div>`+(i.length>0?`<div class="rf-meta-row">${i.join("")}</div>`:"")+f,t.hidden=!1,t.querySelector('[data-action="toggle-all-blood"]')?.addEventListener("click",()=>{this.showAllBloodPaths=!this.showAllBloodPaths,this.activePathIndex=0,this.recomputeAndRender()}),t.querySelectorAll("[data-path-idx]").forEach(u=>{u.addEventListener("click",()=>{let g=Number(u.getAttribute("data-path-idx"));if(!Number.isFinite(g)||g===this.activePathIndex)return;this.activePathIndex=g,this.persistState(),this.renderSummary(),this.renderActiveView(!0);let x=this.getActivePath();x&&this.settings.showPortraits&&this.schedulePortraits(x,this.renderCtrl.begin())})})}renderActiveView(t){let n=U(this.locale),r=this.getActivePath();if(!r){if(this.graphHostEl&&(this.graphHostEl.hidden=!0),this.trailHostEl&&(this.trailHostEl.hidden=!0),this.lastResult&&this.personAId&&this.personBId){let d=this.settings.mode==="blood"?n.noBloodRelationshipFound:n.noRelationshipFound;this.emptyState&&(this.emptyState.element.innerHTML=`<div>${T(d)}</div>`+(this.settings.mode==="blood"?`<button type="button" class="rf-empty-action" data-action="include-marriages">${T(n.tryIncludingMarriages)}</button>`:""),this.emptyState.element.hidden=!1,this.emptyState.element.querySelector('[data-action="include-marriages"]')?.addEventListener("click",()=>{this.settings={...this.settings,mode:"closest"},this.recomputeAndRender()}))}return}this.emptyState?.hide();let s=this.getPortraitMapForPath(r),o={graph:this.graph,path:r,settings:this.settings,locale:this.locale,selectedPersonId:this.selectedPersonId,portraitUrls:s},a=this.viewport?.getSvg();if(a){let d=bt(a,o);this.viewport?.setChartSize([d.width,d.height]),t&&this.viewport?.resetZoomFlag()}let c=this.shouldShowTrail();this.graphHostEl&&(this.graphHostEl.hidden=c),this.trailHostEl&&(this.trailHostEl.hidden=!c,c&&(this.trailHostEl.innerHTML=yt(o))),!c&&t&&this.viewport?.fitToViewport()}refreshSelectionVisuals(){let t=this.viewport?.getSvg();t&&wt(t,this.selectedPersonId),this.trailHostEl&&!this.trailHostEl.hidden&&this.trailHostEl.querySelectorAll(".rf-trail-card").forEach(n=>{let r=n.getAttribute("data-person-id");n.classList.toggle("rf-trail-selected",!!(r&&r===this.selectedPersonId))})}async onRootPersonChange(t){if(this.rootPersonId=t,!this.personAId&&t&&(this.personAId=t,this.pickerAEl?.setSelectedId(t)),t){let n=this.selectedPersonId??t;if(n!==this.personBId){this.personBId=n,this.activePathIndex=0,this.showAllBloodPaths=!1,this.pickerBEl?.setSelectedId(n),this.persistState(),await this.recomputeAndRender();return}}this.refreshSelectionVisuals()}async onSelectedPersonChange(t){if(this.selectedPersonId=t,t&&t!==this.personBId){this.personBId=t,this.activePathIndex=0,this.showAllBloodPaths=!1,this.pickerBEl?.setSelectedId(t),this.persistState(),await this.recomputeAndRender();return}this.refreshSelectionVisuals()}async onSettingsChange(t){let n=this.settings;if(this.settings=It(t),n.mode!==this.settings.mode||n.maxPaths!==this.settings.maxPaths)await this.recomputeAndRender();else{let s=n.viewLayout!==this.settings.viewLayout||n.siblingStyle!==this.settings.siblingStyle||n.showGenGrid!==this.settings.showGenGrid;this.renderSummary(),this.renderActiveView(s)}}onLocaleChange(t){this.locale=t;let n=U(this.locale);if(this.ctx.setSettingsSchema(Me(this.locale)),this.pickerAEl?.setPlaceholder(n.personAPlaceholder),this.pickerBEl?.setPlaceholder(n.personBPlaceholder),this.swapBtn&&(this.swapBtn.title=n.swapTooltip,this.swapBtn.setAttribute("aria-label",n.swapTooltip)),this.viewport?.setAriaLabel(n.title),this.viewport?.setToolbarLabels({zoomIn:n.zoomIn,zoomOut:n.zoomOut,zoomFit:n.fitView}),this.rebuildIndex(),this.updateNoticeBanner(),this.loadFailed){this.renderErrorState();return}this.renderSummary(),this.renderActiveView(!1),this.refreshSelectionVisuals()}onThemeChange(t){this.theme=t==="dark"?"dark":"light",he(this.theme),this.viewport?.setTheme(this.theme)}async onExport(t,n){return lt({format:t,options:n,svgEl:this.viewport?.getSvg()??null,graph:this.graph,path:this.getActivePath(),siblingStyle:this.settings.siblingStyle,locale:this.locale})}destroy(){this.destroyed=!0,this.renderCtrl.cancel(),this.resizeObserver?.disconnect(),this.resizeObserver=null,this.pickerAEl?.destroy(),this.pickerBEl?.destroy(),this.viewport?.destroy(),this.mediaCache.clear(),this.styleEl?.remove(),this.styleEl=null,this.rootEl&&(this.rootEl.remove(),this.rootEl=null)}};function Pn(){let e=null;return{async onInit(t,n){return e=new Fe(t,n),await e.mount(),{settingsSchema:Me(t.locale),supportedExports:kn}},async onRootPersonChange(t){await e?.onRootPersonChange(t)},async onSelectedPersonChange(t){await e?.onSelectedPersonChange(t)},async onSettingsChange(t){await e?.onSettingsChange(t)},onLocaleChange(t){e?.onLocaleChange(t)},onThemeChange(t){e?.onThemeChange(t)},async onExport(t,n){if(!e)throw new Error("Plugin not initialized");return e.onExport(t,n)},onDestroy(){e?.destroy(),e=null}}}tt(Pn);})();
/*!
 * Relationship Finder — OAKS v1 Visualization Plugin
 * Copyright (c) 2026 Przemek Wiech
 * Licensed under the Apache License, Version 2.0.
 */
