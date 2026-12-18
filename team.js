"use strict";

/* =====================================================================
   team.js - fills <div id="teamGrid"> in the "Meet Our Team" section.
   Shows ONLY the photo and the name (no roles, no contribution labels,
   no editing or upload controls).

   Photos are normal files in the root-level images/ folder:
     images/member1.jpg ... images/member4.jpg
   Paths are RELATIVE, so they work in Live Server, GitHub and Vercel.
   File names are CASE-SENSITIVE on Vercel/GitHub (Linux servers).
   ===================================================================== */
(function () {
  if (typeof document === "undefined") return;

  /* EDIT THIS LIST: real names and the exact photo file names in images/ */
  var TEAM = [
    { name: "Member 1 Name", photo: "images/member1.jpg" },
    { name: "Member 2 Name", photo: "images/member2.jpg" },
    { name: "Member 3 Name", photo: "images/member3.jpg" },
    { name: "Member 4 Name", photo: "images/member4.jpg" }
  ];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function buildMember(m) {
    var card = el("div", "member");
    var frame = el("div", "photo-frame");

    var img = document.createElement("img");
    img.src = m.photo;
    img.alt = "Photo of " + m.name;
    img.loading = "lazy";
    /* A missing file shows the first letter, and the Console names the path. */
    img.onerror = function () {
      console.error("Team photo did not load: " + m.photo +
        " (check the file is in the images folder, the exact spelling and capital letters, and that it is pushed to GitHub)");
      frame.innerHTML = "";
      frame.appendChild(el("div", "photo-ph", m.name.charAt(0).toUpperCase()));
    };
    frame.appendChild(img);

    card.appendChild(frame);
    card.appendChild(el("h3", "member-name", m.name));
    return card;
  }

  function render() {
    var grid = document.getElementById("teamGrid");
    if (!grid) { console.error('team.js: <div id="teamGrid"> was not found in index.html'); return; }
    grid.innerHTML = "";
    TEAM.forEach(function (m) { grid.appendChild(buildMember(m)); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();