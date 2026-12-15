const form = document.getElementById("surpriseForm");
const mediaInput = document.getElementById("media");
const fileNames = document.getElementById("fileNames");
const result = document.getElementById("result");

mediaInput.addEventListener("change", () => {
  const files = [...mediaInput.files];
  fileNames.textContent = files.length ? files.map(f => f.name).join(" · ") : "";
  if (files.length > 8) {
    fileNames.textContent = "Please choose no more than 8 files.";
    mediaInput.value = "";
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  result.className = "result";
  result.textContent = "Creating your private surprise…";
  const data = new FormData(form);
  if ([...mediaInput.files].length > 8) {
    result.textContent = "Please choose no more than 8 files.";
    return;
  }
  try {
    const response = await fetch("/api/surprises", { method: "POST", body: data });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not create surprise.");
    result.className = "result success";
    result.innerHTML = `<b>Your surprise is ready! 🎉</b><br><span>Free mode is enabled. No payment is needed.</span><br><a class="reveal-link" href="${body.revealUrl}" target="_blank" rel="noopener">Open your private surprise link</a><br><button type="button" class="copy-link-btn" id="copyRevealLink">Copy private link</button><small>Share this link with the recipient. Anyone who has the link may be able to view the surprise.</small>`;
    document.getElementById("copyRevealLink").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(body.revealUrl);
        document.getElementById("copyRevealLink").textContent = "Link copied!";
      } catch {
        result.insertAdjacentHTML("beforeend", `<br><small>Copy this link: ${body.revealUrl}</small>`);
      }
    });
  } catch (err) {
    result.className = "result error";
    result.textContent = err.message;
  }
});