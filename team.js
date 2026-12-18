"use strict";

/* Permanent team cards. Photos are stored as normal files in ./images/. */
(function () {
  if (typeof document === "undefined") return;

  const TEAM = [
    { name: "Khushi Hedau", photo: "images/Khushi Hedau.png" },
    { name: "Akshada Andhale", photo: "images/Akshada Andhale.png" },
    { name: "Ananya Agrawal", photo: "images/Ananya Agrawal.png" },
    { name: "Jayant Sengar", photo: "images/Jayant Sengar.png" }
  ];

  function render() {
    const grid = document.getElementById("teamGrid");
    if (!grid) return;
    grid.innerHTML = "";
    TEAM.forEach(member => {
      const card = document.createElement("article");
      card.className = "member";
      const frame = document.createElement("div");
      frame.className = "photo-frame";
      const img = document.createElement("img");
      img.src = member.photo;
      img.alt = "Photo of " + member.name;
      img.loading = "lazy";
      img.onerror = () => {
        console.error("Team image not found: " + member.photo);
        frame.textContent = "Photo unavailable";
        frame.classList.add("photo-ph");
      };
      frame.appendChild(img);
      const name = document.createElement("h3");
      name.className = "member-name";
      name.textContent = member.name;
      card.append(frame, name);
      grid.appendChild(card);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
