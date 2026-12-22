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
    dialog.className = "box install-box";
    dialog.innerHTML = `<h3>Install App</h3><p></p><form method="dialog" class="bar" style="justify-content:flex-end"><button class="btn gold">Tutup</button></form>`;
    dialog.querySelector("p").textContent = message;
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

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(error => console.warn("Service worker:", error.message));
  }
})();
