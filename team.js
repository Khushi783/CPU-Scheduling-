"use strict";

/* =====================================================================
   team.js - "Meet Our Team" section (exactly four members)

   TO MAKE THE TEAM PUBLIC ON THE DEPLOYED WEBSITE:
   1. Put four photos in the folder  assets/team/  named
        member1.jpg  member2.jpg  member3.jpg  member4.jpg
      (.jpeg, .png and .webp also work, with the same base names).
      Or set an explicit path in "photo" below, e.g. "assets/team/ravi.png".
   2. Edit the names and roles below.
   3. Commit and push to GitHub. Vercel then redeploys automatically.

   Photos and text changed through the page itself are saved only in YOUR
   browser (IndexedDB / localStorage). Other visitors cannot see them.
   ===================================================================== */
const TEAM_DEFAULTS = [
  { name: "Team Member 1", role: "Role / contribution (edit me)", photo: null },
  { name: "Team Member 2", role: "Role / contribution (edit me)", photo: null },
  { name: "Team Member 3", role: "Role / contribution (edit me)", photo: null },
  { name: "Team Member 4", role: "Role / contribution (edit me)", photo: null }
];

(function () {
  if (typeof document === "undefined" || !document.getElementById("teamGrid")) return;

  const $ = id => document.getElementById(id);
  const escAttr = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
  const EDITS_KEY = "cpuSimTeamEdits";
  const urls = {};   /* object URLs currently in use, so they can be released */

  const loadEdits = () => { try { return JSON.parse(localStorage.getItem(EDITS_KEY)) || {}; } catch (e) { return {}; } };
  const saveEdits = edits => { try { localStorage.setItem(EDITS_KEY, JSON.stringify(edits)); } catch (e) { /* storage blocked */ } };

  function testImage(src) {
    return new Promise(resolve => { const img = new Image(); img.onload = () => resolve(true); img.onerror = () => resolve(false); img.src = src; });
  }

  async function staticPhoto(i) {
    const cfg = TEAM_DEFAULTS[i];
    const candidates = cfg.photo ? [cfg.photo] : EXTENSIONS.map(ext => "assets/team/member" + (i + 1) + "." + ext);
    for (const src of candidates) if (await testImage(src)) return src;
    return null;
  }

  function showPhoto(i, src, source) {
    const frame = $("teamPhoto" + i);
    frame.innerHTML = src ? '<img src="' + escAttr(src) + '" alt="Photo of ' + escAttr($("teamName" + i).value || "team member " + (i + 1)) + '">'
      : '<div class="photo-ph"><span>' + (i + 1) + "</span><small>No photo yet</small></div>";
    $("teamSource" + i).textContent = source === "local" ? "Preview saved in this browser only" : source === "static" ? "Public project photo" : "";
    $("teamChoose" + i).textContent = src ? "Change photo" : "Choose photo";
    $("teamUseProject" + i).hidden = source !== "local";
  }

  async function refreshPhoto(i) {
    let blob = null;
    try { blob = await AppDB.get("photos", "member" + (i + 1)); } catch (e) { /* IndexedDB unavailable */ }
    if (urls[i]) { URL.revokeObjectURL(urls[i]); urls[i] = null; }
    if (blob) { urls[i] = URL.createObjectURL(blob); return showPhoto(i, urls[i], "local"); }
    const src = await staticPhoto(i);
    showPhoto(i, src, src ? "static" : null);
  }

  async function choosePhoto(i, file) {
    const msg = $("teamMsg" + i);
    msg.textContent = ""; msg.className = "msg";
    if (!file) return;
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!extOk || !ALLOWED_TYPES.includes(file.type)) { msg.textContent = "Please choose a JPG, JPEG, PNG or WebP image."; msg.className = "msg error"; return; }
    if (file.size > MAX_PHOTO_BYTES) { msg.textContent = "This image is larger than 5 MB. Please choose a smaller one."; msg.className = "msg error"; return; }
    /* show the preview straight away, then save it */
    if (urls[i]) URL.revokeObjectURL(urls[i]);
    urls[i] = URL.createObjectURL(file);
    showPhoto(i, urls[i], "local");
    try { await AppDB.put("photos", file, "member" + (i + 1)); msg.textContent = "Photo saved in this browser."; msg.className = "msg ok"; }
    catch (e) { msg.textContent = "Preview shown, but it could not be saved for next time."; msg.className = "msg error"; }
    $("teamFile" + i).value = "";
  }

  function build() {
    const edits = loadEdits();
    $("teamGrid").innerHTML = TEAM_DEFAULTS.map((d, i) => {
      const e = edits[i] || {};
      return '<article class="member">' +
        '<div class="photo-frame" id="teamPhoto' + i + '"></div>' +
        '<p class="photo-source" id="teamSource' + i + '"></p>' +
        '<div class="btn-row center"><button class="btn" id="teamChoose' + i + '">Choose photo</button>' +
        '<button class="btn" id="teamUseProject' + i + '" hidden>Use project photo</button></div>' +
        '<input type="file" id="teamFile' + i + '" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden>' +
        '<p class="msg" id="teamMsg' + i + '" role="status"></p>' +
        '<input class="member-name" id="teamName' + i + '" value="' + escAttr(e.name !== undefined ? e.name : d.name) + '" aria-label="Name of team member ' + (i + 1) + '" maxlength="60">' +
        '<input class="member-role" id="teamRole' + i + '" value="' + escAttr(e.role !== undefined ? e.role : d.role) + '" aria-label="Role of team member ' + (i + 1) + '" maxlength="120">' +
        "</article>";
    }).join("");

    TEAM_DEFAULTS.forEach((d, i) => {
      $("teamChoose" + i).addEventListener("click", () => $("teamFile" + i).click());
      $("teamFile" + i).addEventListener("change", ev => choosePhoto(i, ev.target.files[0]));
      $("teamUseProject" + i).addEventListener("click", async () => { try { await AppDB.remove("photos", "member" + (i + 1)); } catch (e) { /* ignore */ } refreshPhoto(i); });
      ["Name", "Role"].forEach(f => $("team" + f + i).addEventListener("input", () => {
        const all = loadEdits();
        all[i] = { name: $("teamName" + i).value, role: $("teamRole" + i).value };
        saveEdits(all);
        const img = $("teamPhoto" + i).querySelector("img");
        if (img) img.alt = "Photo of " + (all[i].name || "team member " + (i + 1));
      }));
      showPhoto(i, null, null);
      refreshPhoto(i);
    });
  }

  $("teamReset").addEventListener("click", async () => {
    if (!confirm("Remove the names, roles and photos you set in this browser and go back to the project defaults?")) return;
    try { localStorage.removeItem(EDITS_KEY); } catch (e) { /* ignore */ }
    for (let i = 0; i < TEAM_DEFAULTS.length; i++) { try { await AppDB.remove("photos", "member" + (i + 1)); } catch (e) { /* ignore */ } }
    build();
  });

  build();
})();
