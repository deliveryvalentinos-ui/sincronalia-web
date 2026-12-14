(function () {
  "use strict";
  var API = "https://cheflogic-pruebas.onrender.com/api/public";
  var $ = function (s) { return document.querySelector(s); };
  var inApp = /FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent);
  function track(n) { try { if (window.umami && umami.track) umami.track(n); } catch (e) {} }
  // Despierta el servidor (Render) mientras la persona rellena el formulario.
  try { fetch("https://cheflogic-pruebas.onrender.com/api/public/health", { mode: "no-cors", cache: "no-store" }).catch(function () {}); } catch (e) {}
  track(inApp ? "registro-vista-navegador-interno" : "registro-vista");
  if (inApp) {
    var gbk = $("#g-block"), nt = $("#inapp-note");
    if (gbk) gbk.hidden = true;
    if (nt) nt.hidden = false;
  }
  var started = false;
  document.addEventListener("focusin", function (e) {
    if (!started && e.target && e.target.closest && e.target.closest("#reg-form")) { started = true; track("registro-form-iniciado"); }
  });

  function show(el, msg, kind) {
    el.textContent = msg;
    el.className = "reg-msg " + (kind || "");
    el.hidden = false;
  }

  function errorText(res, data) {
    if (data && typeof data.detail === "string") return data.detail;
    if (res.status === 422) return "Revisa los datos: la contraseña necesita al menos 8 caracteres y no puede ser solo números.";
    return "Ha ocurrido un error. Inténtalo de nuevo en unos minutos.";
  }

  var form = $("#reg-form");
  if (form) {
    var msg = $("#reg-msg");
    var btn = form.querySelector("button[type=submit]");
    var pw = $("#password");
    $("#toggle-pw").addEventListener("click", function () {
      var visible = pw.type === "text";
      pw.type = visible ? "password" : "text";
      this.textContent = visible ? "Mostrar" : "Ocultar";
      this.setAttribute("aria-pressed", String(!visible));
    });
    var hint = $("#pw-hint");
    var hintBase = hint ? hint.textContent : "";
    pw.addEventListener("input", function () {
      if (!hint) return;
      var v = pw.value;
      if (!v) { hint.textContent = hintBase; return; }
      if (v.length < 8) hint.textContent = "Te faltan " + (8 - v.length) + " caracteres.";
      else if (/^\d+$/.test(v)) hint.textContent = "Añade alguna letra.";
      else hint.textContent = "Contraseña válida.";
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = pw.value;
      if (v.length < 8 || /^\d+$/.test(v)) {
        show(msg, "La contraseña necesita al menos 8 caracteres y no puede ser solo números.", "err");
        pw.focus();
        return;
      }
      if (!$("#terms").checked) {
        show(msg, "Debes aceptar las condiciones y la política de privacidad para continuar.", "err");
        return;
      }
      btn.disabled = true;
      msg.hidden = true;
      var body = {
        restaurant_name: $("#restaurant").value.trim(),
        email: $("#email").value.trim(),
        password: v,
        accept_terms: true,
        accept_privacy: true,
        website: $("#website").value
      };
      fetch(API + "/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) { return { res: res, data: data }; });
      }).then(function (r) {
        if (r.res.status === 202) {
          track("registro-enviado");
          form.hidden = true;
          $("#reg-done").hidden = false;
          $("#reg-done-email").textContent = body.email;
          $("#reg-done").focus();
        } else {
          show(msg, errorText(r.res, r.data), "err");
          btn.disabled = false;
        }
      }).catch(function () {
        show(msg, "No hemos podido conectar. Comprueba tu conexión e inténtalo de nuevo.", "err");
        btn.disabled = false;
      });
    });
  }

  var verifyBtn = $("#verify-btn");
  if (verifyBtn) {
    var vmsg = $("#verify-msg");
    var m = /[#&]token=([A-Za-z0-9_-]+)/.exec(location.hash);
    var token = m ? m[1] : "";
    if (history.replaceState) history.replaceState(null, "", location.pathname);
    if (!token) {
      show(vmsg, "Este enlace no es válido. Pide el registro de nuevo desde la página de registro.", "err");
      verifyBtn.hidden = true;
    }
    verifyBtn.addEventListener("click", function () {
      verifyBtn.disabled = true;
      vmsg.hidden = true;
      fetch(API + "/signup/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) { return { res: res, data: data }; });
      }).then(function (r) {
        if (r.res.ok && r.data && r.data.ok) {
          if (window.umami && umami.track) umami.track("cuenta-activada");
          $("#verify-box").hidden = true;
          $("#verify-done").hidden = false;
          $("#verify-email").textContent = r.data.email;
          $("#verify-days").textContent = r.data.trial_days;
          $("#verify-done").focus();
        } else {
          show(vmsg, errorText(r.res, r.data), "err");
          verifyBtn.disabled = false;
        }
      }).catch(function () {
        show(vmsg, "No hemos podido conectar. Comprueba tu conexión e inténtalo de nuevo.", "err");
        verifyBtn.disabled = false;
      });
    });
  }

  // Entrar o registrarse con Google (mismo identificador de cliente que la app).
  var GOOGLE_CLIENT_ID = "170513312217-639r9sbaec00ioroviusgc5572ppcdn1.apps.googleusercontent.com";
  var AUTH_API = "https://cheflogic-pruebas.onrender.com/api/auth/google";
  function initGoogle(tries) {
    var box = $("#g-btn");
    if (!box) return;
    if (!(window.google && google.accounts && google.accounts.id)) {
      if (tries < 40) setTimeout(function () { initGoogle(tries + 1); }, 250);
      else { var gb = $("#g-block"); if (gb) gb.hidden = true; }
      return;
    }
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: function (resp) {
        var gm = $("#g-msg");
        gm.hidden = true;
        fetch(AUTH_API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id_token: resp.credential, accepted_terms: true })
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
        }).then(function (r) {
          if (r.res.ok) {
            if (window.umami && umami.track) umami.track("registro-google");
            $("#g-block").hidden = true;
            $("#reg-form").hidden = true;
            var gd = $("#g-done");
            gd.hidden = false;
            gd.focus();
          } else {
            show(gm, (r.d && typeof r.d.detail === "string") ? r.d.detail : "No se pudo entrar con Google. Prueba con tu correo.", "err");
          }
        }).catch(function () {
          show(gm, "No se pudo conectar. Inténtalo de nuevo en unos minutos.", "err");
        });
      }
    });
    google.accounts.id.renderButton(box, { theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "left", width: Math.min(360, Math.max(240, box.parentNode.clientWidth || 320)), locale: "es" });
  }
  initGoogle(0);
})();
