const id = location.pathname.split("/").filter(Boolean).pop();
const media = document.getElementById("revealMedia");
let surprise = null;
fetch(`/api/surprises/${encodeURIComponent(id)}`)
  .then(async r => { const data = await r.json(); if (!r.ok) throw new Error(data.message || data.error || "This surprise is not available."); return data; })
  .then(data => {
    surprise = data;
    document.getElementById("revealTitle").innerHTML = `A surprise for<br><em>${escapeHtml(data.recipientName)}.</em>`;
    document.getElementById("revealMessage").textContent = data.message;
    document.getElementById("revealFrom").textContent = `With love, ${data.senderName}`;
    media.innerHTML = `<div class="chat-bubble"><small>${escapeHtml(data.senderName || "Someone special")}</small><p>${escapeHtml(data.message || "")}</p><div class="chat-sticker-line auto-love-stickers" aria-label="Love reactions">❤️ 🥰 😘 💕</div><span>Just for you ♡</span></div>`;
    data.media.forEach(item => {
      let el;
      if (item.type.startsWith("image/")) { el = document.createElement("img"); el.src = item.url; el.alt = "A shared memory"; }
      else if (item.type.startsWith("video/")) { el = document.createElement("video"); el.src = item.url; el.controls = true; }
      else if (item.type.startsWith("audio/")) { el = document.createElement("audio"); el.src = item.url; el.controls = true; }
      if (el) {
        el.className = "reveal-asset";
        const mediaWrap = document.createElement("div");
        mediaWrap.className = "reveal-media-memory";
        mediaWrap.appendChild(el);
        const heart = document.createElement("div");
        heart.className = "media-love-reaction";
        heart.textContent = "❤️";
        heart.setAttribute("aria-label", "Love reaction");
        mediaWrap.appendChild(heart);
        media.appendChild(mediaWrap);
      }
    });
    document.getElementById("makeVideo").hidden = false;
    document.getElementById("videoHelp").hidden = false;
    document.getElementById("revealCard").classList.add("revealed");
    document.getElementById("stickerTools").hidden = false;
  })
  .catch(err => { document.getElementById("revealTitle").textContent = "Not ready just yet."; document.getElementById("revealMessage").textContent = err.message; document.getElementById("revealFrom").textContent = "Please check the link and try again."; });

document.getElementById("makeVideo").addEventListener("click", async () => {
  const button = document.getElementById("makeVideo");
  if (!surprise) return;
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { alert("Video export is not supported by this browser. Please try the latest Chrome."); return; }
  button.disabled = true; button.textContent = "Creating your video…";
  try {
    const canvas = document.createElement("canvas"); canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext("2d"); const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
    const chunks = []; recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(resolve => recorder.onstop = resolve); recorder.start();
    const images = (surprise.media || []).filter(x => x.type.startsWith("image/")).slice(0, 8);
    const loaded = await Promise.all(images.map(x => new Promise(resolve => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = x.url; })));
    const slides = [null, ...loaded.filter(Boolean)];
    for (const photo of slides) {
      const start = performance.now();
      while (performance.now() - start < 2600) {
        const t = (performance.now() - start) / 2600;
        const grad = ctx.createLinearGradient(0, 0, 1280, 720); grad.addColorStop(0, "#321f35"); grad.addColorStop(1, "#9b526e"); ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
        ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.arc(1050, 120, 190, 0, Math.PI*2); ctx.fill();
        if (photo) { const scale = Math.min(720/photo.width, 460/photo.height); const w=photo.width*scale,h=photo.height*scale; ctx.drawImage(photo, (1280-w)/2, 55+(460-h)/2, w,h); }
        ctx.textAlign = "center"; ctx.fillStyle="#fff"; ctx.font="bold 25px Arial"; ctx.fillText("A LITTLE SURPRISE FOR",640, photo?570:250);
        ctx.font="italic 58px Georgia"; wrapText(ctx, surprise.recipientName || "You", 640, photo?640:350, 1050, 66);
        ctx.font="28px Arial"; ctx.fillStyle="#ffe5ee"; wrapText(ctx, surprise.message || "You are special!",640, photo?685:455,1050,38);
        await new Promise(r => setTimeout(r, 80));
      }
    }
    recorder.stop(); await done;
    const blob = new Blob(chunks, {type:"video/webm"}); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download="my-surpriselink-video.webm"; a.click(); URL.revokeObjectURL(url);
    button.textContent = "Video created ✓";
  } catch (e) { alert("Could not create the video: " + e.message); button.disabled=false; button.textContent="✨ Create surprise video"; }
});
function wrapText(ctx, text, x, y, maxWidth, lineHeight) { const words=String(text).split(/\s+/); let line="", lines=[]; for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;} if(line)lines.push(line); lines.slice(0,3).forEach((v,i)=>ctx.fillText(v,x,y+i*lineHeight)); }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

// Add playful stickers to the on-screen memory notebook.
document.querySelectorAll("[data-sticker]").forEach(button => {
  button.addEventListener("click", () => {
    const bubble = media.querySelector(".chat-bubble");
    if (!bubble) return;
    let stickerLine = bubble.querySelector(".chat-sticker-line");
    if (!stickerLine) {
      stickerLine = document.createElement("div");
      stickerLine.className = "chat-sticker-line";
      stickerLine.setAttribute("aria-label", "Chat stickers");
      bubble.appendChild(stickerLine);
    }
    const sticker = document.createElement("span");
    sticker.className = "memory-sticker-inline";
    sticker.textContent = button.dataset.sticker;
    sticker.setAttribute("aria-label", "Added sticker " + button.dataset.sticker);
    stickerLine.appendChild(sticker);
  });
});
