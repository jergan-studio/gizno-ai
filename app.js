const messagesEl=document.getElementById("messages"),form=document.getElementById("input-form"),input=document.getElementById("chat-input");
let history=[];
function renderMarkdown(target,content){
 const html=window.marked?marked.parse(content,{breaks:true,gfm:true}):content;
 target.innerHTML=window.DOMPurify?DOMPurify.sanitize(html):html;
 target.querySelectorAll("a").forEach(a=>{a.target="_blank";a.rel="noopener noreferrer";});
 target.querySelectorAll("pre code").forEach(code=>{const b=document.createElement("button");b.className="copy-code";b.textContent="Copy";b.onclick=async()=>{await navigator.clipboard.writeText(code.textContent);b.textContent="Copied!";};code.parentElement.appendChild(b);});
}
function addUser(text){const d=document.createElement("div");d.className="msg user";d.textContent=text;messagesEl.appendChild(d);messagesEl.scrollTop=messagesEl.scrollHeight;}
function addAI(text){const d=document.createElement("div");d.className="msg ai markdown";renderMarkdown(d,text);messagesEl.appendChild(d);messagesEl.scrollTop=messagesEl.scrollHeight;}
function addImage(src,prompt){const d=document.createElement("div");d.className="msg ai image-result";const p=document.createElement("p");p.textContent="Generated image: "+prompt;const img=document.createElement("img");img.src=src;img.alt=prompt;const a=document.createElement("a");a.href=src;a.download="gizno-generated-image.png";a.textContent="Save image";d.append(p,img,a);messagesEl.appendChild(d);messagesEl.scrollTop=messagesEl.scrollHeight;}
async function generateImage(prompt){const wait=document.createElement("div");wait.className="msg ai";wait.textContent="Creating your image...";messagesEl.appendChild(wait);
 try{const r=await fetch("/api/image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt})});const data=await r.json();wait.remove();if(!r.ok)return addAI("**Image generation error:** "+(data.error||r.statusText));addImage(data.image,prompt);}catch(e){wait.remove();addAI("Image generation failed: "+e.message);}}
async function askAI(text){const wait=document.createElement("div");wait.className="msg ai";wait.textContent=/^A180\\b/i.test(text)?"Searching the web and thinking...":"Thinking...";messagesEl.appendChild(wait);
 try{const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,history:history.slice(0,-1)})});const data=await r.json();wait.remove();if(!r.ok)return addAI("**Error:** "+(data.error||r.statusText));const reply=data.reply||"Giznoz did not return a response.";history.push({role:"assistant",content:reply});addAI(reply);}
 catch(e){wait.remove();addAI("**Network error.** Make sure the Giznoz API functions are deployed.");}}
form.addEventListener("submit",e=>{e.preventDefault();const text=input.value.trim();if(!text)return;addUser(text);input.value="";
 if(/^(?:\\/image|generate image|make an image|create an image)\\b/i.test(text)){const prompt=text.replace(/^(?:\\/image|generate image|make an image|create an image)\\s*/i,"").trim();if(!prompt)return addAI("Tell me what image you want. Example: **/image** a futuristic city at sunset.");return generateImage(prompt);}
 history.push({role:"user",content:text});askAI(text);});