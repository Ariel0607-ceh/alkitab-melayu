(() => {
  const install = document.getElementById("install-app");
  const cursor = document.getElementById("cursor-mode");
  const standalone = matchMedia("(display-mode: standalone)");
  let installEvent = null;

  function updateInstallButton() {
    install.hidden = standalone.matches || navigator.standalone === true;
    install.classList.toggle("hide", install.hidden);
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installEvent = event;
    updateInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    installEvent = null;
    install.classList.add("hide");
  });
  standalone.addEventListener?.("change", updateInstallButton);
  updateInstallButton();

  const iosInstallGuide = `
    <p class="install-intro">Buka laman ini dalam <strong>Safari</strong> pada iPhone atau iPad, kemudian ikuti langkah berikut.</p>
    <ol class="install-steps" role="list">
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V2m-4 4 4-4 4 4M8 9H5a1 1 0 0 0-1 1v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a1 1 0 0 0-1-1h-3"/></svg></span>
        <div><strong>1. Tekan Share (Kongsi)</strong><small>Jika ikon Share tidak kelihatan, buka menu halaman Safari terlebih dahulu.</small></div>
      </li>
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10m-5-5h10"/></svg></span>
        <div><strong>2. Pilih Add to Home Screen</strong><small>Tatal ke bawah dalam menu Kongsi untuk mencari pilihan ini.</small></div>
      </li>
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="2" y="6" width="20" height="12" rx="6" fill="currentColor"/><circle cx="16" cy="12" r="4" fill="var(--panel)"/></svg></span>
        <div><strong>3. Hidupkan Open as Web App</strong><small>Jika pilihan ini dipaparkan, pastikan ia dihidupkan.</small></div>
      </li>
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg></span>
        <div><strong>4. Tekan Add (Tambah)</strong><small>Ikon Alkitab Melayu akan muncul pada Home Screen. Tekan ikon tersebut untuk mula membaca.</small></div>
      </li>
    </ol>`;

  const androidInstallGuide = `
    <p class="install-intro">Jika prompt pemasangan tidak muncul, ikuti langkah berikut pada telefon Android anda.</p>
    <ol class="install-steps" role="list">
      <li>
        <span class="install-step-icon" aria-hidden="true"><img src="/chrome-logo.svg" alt="" width="24" height="24"></span>
        <div><strong>1. Buka laman dalam Chrome</strong><small>Layari Alkitab Melayu menggunakan Google Chrome pada telefon Android.</small></div>
      </li>
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></span>
        <div><strong>2. Tekan menu tiga titik (⋮)</strong><small>Ikon menu biasanya terletak di sebelah bar alamat Chrome.</small></div>
      </li>
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10m-5-5h10"/></svg></span>
        <div><strong>3. Pilih Install app</strong><small>Nama pilihan juga mungkin <b>Install and create shortcut</b> atau <b>Add to Home screen</b>.</small></div>
      </li>
      <li>
        <span class="install-step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg></span>
        <div><strong>4. Tekan Install (Pasang)</strong><small>Sahkan pemasangan. Ikon Alkitab Melayu akan muncul dalam senarai aplikasi atau pada Home Screen.</small></div>
      </li>
    </ol>`;

  function showInstallHelp() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(navigator.userAgent);
    const message = ios
      ? "Buka laman ini dalam Safari. Tekan Kongsi (Share), pilih Add to Home Screen, hidupkan Open as Web App jika tersedia, kemudian tekan Add."
      : android
        ? "Buka laman ini dalam Chrome. Tekan menu ⋮, pilih Install app atau Install and create shortcut, kemudian Install. Pada versi Chrome terdahulu, pilih Add to Home screen."
        : "Buka menu pelayar dan pilih Install app atau Install Alkitab Melayu. Pada iPhone atau iPad, gunakan Kongsi (Share) → Add to Home Screen.";
    const dialog = document.createElement("dialog");
    if (typeof dialog.showModal !== "function") {
      window.alert(message);
      return;
    }
    dialog.className = "box site-dialog install-box";
    dialog.setAttribute("aria-labelledby", "install-title");
    const guide = ios ? iosInstallGuide : android ? androidInstallGuide : null;
    dialog.innerHTML = `<h3 id="install-title">${guide ? "Pasang Alkitab Melayu" : "Install App"}</h3>${guide || "<p></p>"}<form method="dialog" class="bar" style="justify-content:flex-end"><button class="btn gold">Tutup</button></form>`;
    if (!guide) dialog.querySelector("p").textContent = message;
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  install.addEventListener("click", async () => {
    if (!installEvent) return showInstallHelp();
    const event = installEvent;
    installEvent = null;
    try {
      await event.prompt();
      await event.userChoice;
    } catch {
      showInstallHelp();
    }
  });

  function setCursor(mode) {
    const cross = mode === "cross";
    document.documentElement.dataset.cursor = cross ? "cross" : "normal";
    cursor.setAttribute("aria-pressed", String(cross));
    cursor.setAttribute("aria-label", cross ? "Kursor Salib Emas" : "Kursor biasa");
    cursor.title = cross ? "Kursor Salib Emas · Tukar ke kursor biasa" : "Kursor biasa · Tukar ke Salib Emas";
  }

  // The original preference key was written automatically for every visitor.
  // Store only an explicit choice under the new key so the cross is the default.
  const cursorPreference = "am-cursor-choice";
  try { setCursor(localStorage.getItem(cursorPreference) === "normal" ? "normal" : "cross"); }
  catch { setCursor("cross"); }
  cursor.addEventListener("click", () => {
    const mode = document.documentElement.dataset.cursor === "cross" ? "normal" : "cross";
    setCursor(mode);
    try { localStorage.setItem(cursorPreference, mode); } catch {}
  });

  // Use the original page text as the fallback when there is no saved content.
  const riwayat = Object.fromEntries([...document.querySelectorAll("[data-rw-field]")]
    .map(node => [node.dataset.rwField, node]));
  const defaults = Object.fromEntries(Object.entries(riwayat).map(([key, node]) => [key, node.textContent]));
  const editor = document.getElementById("riwayat-editor");
  const form = document.getElementById("rw-form");
  const fields = document.getElementById("rw-fields");
  const status = document.getElementById("rw-status");
  const saveButton = document.getElementById("rw-save");
  let saved = { ...defaults };
  let loaded = false;
  let saving = false;

  function pair(prefix) {
    return [[`${prefix}Title`, "Tajuk"], [`${prefix}Text`, "Kandungan"]];
  }

  const groups = [
    ["Pengenalan", [["heroTitle", "Tajuk halaman"], ["heroSubtitle", "Subtajuk"]]],
    ["Misi", pair("mission")],
    ["Inspirasi", pair("inspiration")],
    ["Harapan", pair("hope")],
    ["Ciri-ciri Utama", [["featuresTitle", "Tajuk bahagian"], ...Array.from({ length: 6 }, (_, i) => [
      [`feature${i + 1}Title`, `Ciri ${i + 1} · Tajuk`],
      [`feature${i + 1}Text`, `Ciri ${i + 1} · Keterangan`],
    ]).flat()]],
    ["Hubungi", [["contactTitle", "Tajuk"], ["contactText", "Keterangan"], ["footerText", "Teks kaki halaman Riwayat"]]],
  ];

  function makeEditor() {
    for (const [title, entries] of groups) {
      const panel = document.createElement("details");
      panel.className = "admin-fold";
      const heading = document.createElement("summary");
      heading.textContent = title;
      const body = document.createElement("div");
      body.className = "rw-editor-group";
      for (const [key, caption] of entries) {
        const long = key.endsWith("Text") && key !== "footerText" || key === "heroSubtitle";
        const field = document.createElement(long ? "textarea" : "input");
        field.id = `rw-${key}`;
        field.name = key;
        if (!long) field.type = "text";
        field.maxLength = long ? 5000 : 160;
        const label = document.createElement("label");
        label.htmlFor = field.id;
        label.textContent = caption;
        const wrapper = document.createElement("div");
        wrapper.append(label, field);
        body.append(wrapper);
      }
      panel.append(heading, body);
      fields.append(panel);
    }
  }

  function updatePage(content) {
    saved = { ...defaults };
    for (const [key, node] of Object.entries(riwayat)) {
      if (typeof content[key] === "string") saved[key] = content[key];
      node.textContent = saved[key];
    }
  }

  function resetForm() {
    for (const [key, value] of Object.entries(saved)) form.elements.namedItem(key).value = value;
  }

  async function riwayatRequest(content) {
    const response = await fetch("/api/riwayat", content && {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "Riwayat tidak dapat dimuatkan.");
    return result;
  }

  async function loadRiwayat() {
    try {
      updatePage(await riwayatRequest());
      resetForm();
      loaded = true;
      status.textContent = "";
    } catch {
      status.textContent = "Kandungan tidak dapat dimuatkan. Buka semula penyunting untuk mencuba lagi.";
    } finally {
      saveButton.disabled = !loaded;
    }
  }

  makeEditor();
  resetForm();
  saveButton.disabled = true;
  loadRiwayat();
  editor.addEventListener("toggle", () => {
    if (editor.open && !loaded) loadRiwayat();
  });
  document.getElementById("rw-reset").addEventListener("click", () => {
    resetForm();
    status.textContent = "Perubahan dibatalkan.";
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!loaded || saving) return;
    const changed = Object.fromEntries(Object.entries(saved).map(([key, old]) => [
      key, form.elements.namedItem(key).value, old,
    ]).filter(([, value, old]) => value !== old).map(([key, value]) => [key, value]));
    if (!Object.keys(changed).length) {
      status.textContent = "Tiada perubahan.";
      return;
    }
    saving = true;
    saveButton.disabled = true;
    status.textContent = "Menyimpan…";
    try {
      updatePage(await riwayatRequest(changed));
      resetForm();
      status.textContent = "Riwayat disimpan.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      saving = false;
      saveButton.disabled = false;
    }
  });

  const menu = document.getElementById("header-menu");
  const panel = document.getElementById("header-panel");

  function closeHeaderMenu() {
    if (menu.getAttribute("aria-expanded") !== "true") return;
    if (panel.contains(document.activeElement)) menu.focus();
    menu.setAttribute("aria-expanded", "false");
  }

  menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
  });
  document.addEventListener("click", event => {
    if (event.target.closest("dialog")) return;
    if (panel.contains(event.target) && !event.target.closest(".header-nav a")) return;
    if (!menu.contains(event.target)) closeHeaderMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) closeHeaderMenu();
  });
  window.addEventListener("hashchange", closeHeaderMenu);

  const readingTip = document.getElementById("reading-tip");
  if (readingTip) {
    const showReadingTip = () => {
      if (typeof readingTip.showModal !== "function") {
        window.alert(document.getElementById("reading-tip-message").textContent);
      } else if (!readingTip.open) {
        readingTip.showModal();
      }
    };
    showReadingTip();
    window.addEventListener("pageshow", event => {
      if (event.persisted) showReadingTip();
    });
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(error => console.warn("Service worker:", error.message));
  }
})();
