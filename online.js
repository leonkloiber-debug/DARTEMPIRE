(() => {
  const socket = io();
  let onlineProfile = null;
  let onlineMatch = null;
  let multiplier = 1;
  let searching = false;
  let pending = false;
  let onlinePage = false;
  const originalGo = window.go;
  const root = document.getElementById("app");

  function addOnlineButton() {
    const nav = document.getElementById("nav");
    if (document.getElementById("onlineNav")) return;
    const button = document.createElement("button");
    button.id = "onlineNav";
    button.textContent = "◎ Online Hub";
    button.onclick = openOnline;
    nav.insertBefore(button, nav.children[2] || null);
  }

  window.go = function (page) {
    if (onlineMatch) {
      notify("Bitte zuerst das Online-Match verlassen.");
      return;
    }
    if (searching) {
      socket.emit("cancelSearch");
      searching = false;
    }
    onlinePage = false;
    originalGo(page);
    addOnlineButton();
  };

  function openOnline() {
    if (onlineMatch) {
      renderOnlineMatch();
      return;
    }
    if (game) {
      notify("Beende zuerst dein lokales Match.");
      return;
    }
    if (searching) return;
    stopCamera();
    onlinePage = true;
    currentPage = "online";
    socket.emit("setName", profile.name);
    renderHub();
  }

  function renderHub() {
    if (!onlinePage || onlineMatch || searching) return;
    const p = onlineProfile;
    root.innerHTML = `
      <div class="page">
        <div class="label">DARTEMPIRE NETWORK</div>
        <h1>Online Hub</h1>
        <p class="${socket.connected ? "live" : "loss"}">
          ${socket.connected ? "● Server verbunden" : "● Verbindung wird hergestellt"}
        </p>
        <div class="card hero">
          <div class="label">Online-Gastprofil · Testliga</div>
          <h2>${esc(profile.name)}</h2>
          <div class="four">
            ${stat("DIVISION", p ? (p.division === 1 ? "Elite" : p.division) : "–")}
            ${stat("FORTSCHRITT", p ? p.progress + "/10" : "–")}
            ${stat("AVERAGE", p?.average || "0.00")}
            ${stat("ONLINE EC", p?.coins ?? 0)}
          </div>
        </div>
        <div class="grid">
          <button class="mode" onclick="deSearch('ranked')">
            <span class="icon">♛</span>
            <strong>Ranked</strong>
            <small>501 · Best of 3</small>
          </button>
          <button class="mode" onclick="deSearch('casual')">
            <span class="icon">◎</span>
            <strong>Quick Match</strong>
            <small>Online-Freundschaftsspiel</small>
          </button>
          <button class="mode" onclick="deCreate()">
            <span class="icon">♟</span>
            <strong>Private Lobby</strong>
            <small>Freunde einladen</small>
          </button>
          <button class="mode" onclick="deJoin()">
            <span class="icon">↗</span>
            <strong>Lobby beitreten</strong>
            <small>Raumcode eingeben</small>
          </button>
        </div>
        <div class="card">
          <div class="label">Fairplay</div>
          <p class="muted">Diese Testversion verwendet manuelle Dart-Eingaben und Gastprofile. Die Ergebnisse werden vom Server berechnet.</p>
        </div>
      </div>
    `;
  }

  window.deSearch = type => {
    if (!socket.connected) {
      notify("Keine Serververbindung.");
      return;
    }
    socket.emit("findMatch", type);
  };
  window.deCreate = () => {
    if (!socket.connected) {
      notify("Keine Serververbindung.");
      return;
    }
    socket.emit("createPrivate");
  };
  window.deJoin = () => {
    const code = prompt("Gib deinen Lobbycode ein:");
    if (code) socket.emit("joinPrivate", code.trim());
  };
  window.deCancel = () => {
    socket.emit("cancelSearch");
    searching = false;
    renderHub();
  };
  window.deLeave = () => {
    if (!onlineMatch) return;
    if (onlineMatch.status === "playing") {
      if (!confirm("Match aufgeben? Das zählt als Niederlage.")) return;
    }
    socket.emit("leaveMatch");
  };
  window.deCopy = async () => {
    if (!onlineMatch) return;
    try {
      await navigator.clipboard.writeText(onlineMatch.code);
      notify("Lobbycode kopiert");
    } catch {
      prompt("Lobbycode:", onlineMatch.code);
    }
  };

  socket.on("connect", () => {
    pending = false;
    socket.emit("setName", profile.name);
    if (onlinePage && !onlineMatch) renderHub();
  });
  socket.on("onlineProfile", p => {
    onlineProfile = p;
    renderHub();
  });
  socket.on("searching", type => {
    searching = true;
    onlinePage = true;
    root.innerHTML = `
      <div class="page card hero center">
        <div class="label">${type === "ranked" ? "RANKED" : "QUICK MATCH"}</div>
        <div class="online-spinner"></div>
        <h1>Gegner gesucht</h1>
        <p class="muted">Wir suchen einen verfügbaren Spieler.</p>
        <button onclick="deCancel()">Suche abbrechen</button>
      </div>
    `;
  });
  socket.on("searchCancelled", () => {
    searching = false;
    onlineMatch = null;
    renderHub();
  });
  socket.on("onlineError", text => {
    pending = false;
    searching = false;
    notify(text);
    renderHub();
  });
  socket.on("matchState", state => {
    if (game) {
      clearTimeout(timer);
      game = null;
    }
    stopCamera();
    const previous = onlineMatch;
    onlinePage = true;
    onlineMatch = state;
    searching = false;
    pending = false;
    multiplier = 1;
    currentPage = "online";
    renderOnlineMatch();
    if (previous) {
      state.players.forEach((p, i) => {
        if (previous.players[i]?.score !== p.score) {
          document.getElementById("onlineScore" + i)?.classList.add("score-change");
        }
      });
    }
  });

  function renderOnlineMatch() {
    const g = onlineMatch;
    if (!g) return;
    if (g.status === "waiting") {
      root.innerHTML = `
        <div class="page card hero center">
          <div class="label">PRIVATE LOBBY</div>
          <div class="crown">♛</div>
          <h2>Dein Lobbycode</h2>
          <div class="room-code">${esc(g.code)}</div>
          <button class="gold full" onclick="deCopy()">CODE KOPIEREN</button>
          <div class="online-spinner"></div>
          <p class="muted">Warte auf deinen Freund ...</p>
          <button class="full" onclick="deLeave()">Lobby schließen</button>
        </div>
      `;
      return;
    }
    const myTurn = g.turn === g.me;
    const connected = socket.connected && g.players.every(p => p.online);
    const active = g.players[g.turn];
    const route = checkout(active.score, 3 - g.visit.length);
    root.innerHTML = `
      <div>
        <div class="row">
          <span class="live">● ONLINE</span>
          <small style="text-align:right">501 · DOUBLE OUT · BO${g.requiredLegs * 2 - 1}</small>
        </div>
        <div class="grid">
          ${g.players.map((p, i) => `
            <div class="card player ${g.turn === i ? "turn" : ""}">
              <div class="label">${i === g.me ? "DU" : "GEGNER"}</div>
              <h3>${esc(p.name)}</h3>
              <div class="score" id="onlineScore${i}">${p.score}</div>
              <div>${p.legs} Legs</div>
              <p><small>AVG ${p.darts ? (p.points * 3 / p.darts).toFixed(2) : "0.00"}</small></p>
              <small>${p.darts} Darts</small>
            </div>
          `).join("")}
        </div>
        <div class="card center">
          <div class="label">${!connected ? "WARTE AUF VERBINDUNG" : myTurn ? "DU BIST AM WURF" : "GEGNER IST AM WURF"}</div>
          ${route ? `<h2>${route.map(h => h.text).join(" → ")}</h2>` : ""}
          <div class="darts">
            ${[0,1,2].map(i => `<div class="dart">${g.visit[i]?.text || "—"}</div>`).join("")}
          </div>
          <h3>Aufnahme: ${g.visit.reduce((a,b) => a + b.value, 0)}</h3>
          ${myTurn && connected ? `
            <div class="row" style="margin-top:18px">
              ${[1,2,3].map(m => `<button class="${multiplier === m ? "gold" : ""}" onclick="deMultiplier(${m})">${["Single","Double","Triple"][m-1]}</button>`).join("")}
            </div>
            <div class="keys">
              ${Array.from({length:20}, (_,i) => 20-i).map(n => `<button onclick="deThrow(${n})">${n}</button>`).join("")}
            </div>
            <div class="row" style="margin-top:12px">
              <button onclick="deThrow(0,1)">MISS</button>
              <button onclick="deThrow(25,1)">25</button>
              <button class="gold" onclick="deThrow(25,2)">BULL</button>
            </div>
          ` : `<p class="muted">${connected ? "Dein Gegner wirft gerade." : "Match pausiert. Wiederverbindung läuft."}</p>`}
        </div>
        <div class="card" style="margin-top:15px">
          <div class="label">Letzte Aufnahmen</div>
          ${g.players.map(p => `<div class="history"><b>${esc(p.name)}</b><span>${p.last.join(" · ") || "—"}</span></div>`).join("")}
        </div>
        <button class="full" onclick="deLeave()">Match aufgeben</button>
      </div>
    `;
  }

  window.deMultiplier = m => {
    multiplier = m;
    renderOnlineMatch();
  };
  window.deThrow = (n, m = multiplier) => {
    if (!onlineMatch || pending || !socket.connected || onlineMatch.me !== onlineMatch.turn) return;
    pending = true;
    socket.emit("throwDart", { n, m, revision: onlineMatch.revision });
  };
  socket.on("announcement", text => {
    if (text.includes("180")) {
      const overlay = document.createElement("div");
      overlay.className = "maximum-overlay";
      overlay.innerHTML = `<div class="center"><div class="maximum-number">180</div><div class="label">MAXIMUM</div></div>`;
      document.body.appendChild(overlay);
      setTimeout(() => overlay.remove(), 2300);
    } else {
      notify(text);
    }
  });
  socket.on("matchFinished", result => {
    onlineProfile = result.profile;
    pending = false;
    onlineMatch = null;
    searching = false;
    onlinePage = false;
    currentPage = "result";
    root.innerHTML = `
      <div class="page card hero center">
        <div class="crown">♛</div>
        <div class="finish">${result.won ? "SIEG" : "NIEDERLAGE"}</div>
        <h2>${esc(result.winner)} gewinnt</h2>
        <div class="value">${result.legs.join(" : ")}</div>
        <p>${esc(result.reason)}</p>
        <div class="grid">
          ${stat("AVERAGE", result.average)}
          ${stat("ONLINE EC", result.profile.coins)}
          ${stat("DIVISION", result.profile.division)}
          ${stat("FORTSCHRITT", result.profile.progress + "/10")}
        </div>
        <button class="gold full" onclick="document.getElementById('onlineNav').click()">ONLINE HUB</button>
        <button class="full" onclick="go('home')">Dashboard</button>
      </div>
    `;
  });
  socket.on("disconnect", () => {
    searching = false;
    pending = false;
    if (onlineMatch) renderOnlineMatch();
    else renderHub();
    if (onlinePage) notify("Verbindung unterbrochen.");
  });

  document.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = event.target.closest(".mode");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty("--mouse-x", x * 100 + "%");
    card.style.setProperty("--mouse-y", y * 100 + "%");
    card.style.transform = `perspective(950px) rotateX(${(0.5-y)*8}deg) rotateY(${(x-0.5)*8}deg) translateY(-4px)`;
  });
  document.addEventListener("pointerout", event => {
    const card = event.target.closest(".mode");
    if (card && !card.contains(event.relatedTarget)) card.style.transform = "";
  });
  addOnlineButton();
})();
