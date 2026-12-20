(function () {
  const STORAGE_KEY = "import_calc_auth_v1";
  const DEFAULT_USER = "Tagawa";
  const DEFAULT_PASS = "tagawa27";

  function isAuthenticated() {
    try {
      return sessionStorage.getItem(STORAGE_KEY) === "ok";
    } catch (_) {
      return false;
    }
  }

  function setAuthenticated() {
    try {
      sessionStorage.setItem(STORAGE_KEY, "ok");
    } catch (_) {}
  }

  function clearAuthenticated() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function mountLoginGate() {
    if (isAuthenticated()) return;

    document.documentElement.classList.add("auth-locked");

    const overlay = document.createElement("div");
    overlay.id = "auth-gate";
    overlay.innerHTML = `
      <form class="auth-card" id="auth-form" autocomplete="on">
        <div class="auth-badge">CN → MG</div>
        <h2>Connexion</h2>
        <p>Accès réservé à IMPORT CALCULATOR</p>

        <label for="auth-user">Identifiant</label>
        <input id="auth-user" type="text" required autocomplete="username" placeholder="Identifiant">

        <label for="auth-pass">Mot de passe</label>
        <input id="auth-pass" type="password" required autocomplete="current-password" placeholder="Mot de passe">

        <div class="auth-error" id="auth-error" aria-live="polite"></div>
        <button type="submit" class="auth-btn">Entrer</button>
      </form>
    `;

    document.body.appendChild(overlay);

    const form = document.getElementById("auth-form");
    const errEl = document.getElementById("auth-error");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const user = (document.getElementById("auth-user").value || "").trim();
      const pass = document.getElementById("auth-pass").value || "";

      if (user === DEFAULT_USER && pass === DEFAULT_PASS) {
        setAuthenticated();
        overlay.remove();
        document.documentElement.classList.remove("auth-locked");
      } else {
        errEl.textContent = "Identifiant ou mot de passe incorrect.";
      }
    });
  }

  window.ImportAuth = {
    logout: function () {
      clearAuthenticated();
      location.reload();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountLoginGate);
  } else {
    mountLoginGate();
  }
})();
