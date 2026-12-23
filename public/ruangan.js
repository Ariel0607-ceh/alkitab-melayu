const Ruangan = (() => {
  const el = id => document.getElementById(id);
  const reading = el("reading");
  const tip = el("gloss-tip");
  let page = "baca", translations = [], moderator = false;
  let glossary = [], history = new Map(), glossaryLoaded = false, historyLoaded = false;
  let glossaryRequest = null, historyRequest = null, glossaryEdit = null, historyDirty = false;
  let termPattern = null, termsByName = new Map();
  let activeTerm = null, pinned = false, hideTimer = null;
  let posts = [], discussionPage = 0, hasMore = false, discussionRequest = null, replyTo = null;

  function status(id, message = "", error = false) {
    el(id).textContent = message;
    el(id).classList.toggle("error", error);
  }

  function get(section, suffix = "") {
    return api(`/api/ruangan?section=${section}${suffix}`);
  }

  function write(op, value = {}) {
    return api("/api/ruangan", { op, ...value });
  }

  /* Khazanah Kata */
  const normalize = value => String(value).normalize("NFC").toLocaleLowerCase("ms-MY").trim().replace(/\s+/g, " ");
  const regexEscape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function compileTerms() {
    termsByName = new Map(glossary.map(entry => [normalize(entry.word), entry]));
    const alternatives = [...termsByName.keys()].sort((a, b) => b.length - a.length)
      .map(term => term.split(" ").map(regexEscape).join("\\s+"));
    termPattern = alternatives.length ? new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])(${alternatives.join("|")})(?![\\p{L}\\p{M}\\p{N}])`, "giu") : null;
  }

  function renderGlossary() {
    const query = normalize(el("gloss-search").value);
    const entries = glossary.filter(entry => !query || normalize(entry.word).includes(query) || normalize(entry.meaning).includes(query));
    el("gloss-count").textContent = `${entries.length} kata`;
    el("gloss-list").innerHTML = entries.map(entry => `<div class="card dictionary-entry"><dt>${esc(entry.word)}</dt><dd>${esc(entry.meaning)}</dd></div>`).join("");
    if (glossaryLoaded) status("gloss-status", entries.length ? "" : query ? "Tiada kata yang sepadan." : "Khazanah Kata sedang dibangunkan.");
  }

  function renderGlossaryAdmin() {
    el("gloss-admin-list").innerHTML = glossary.map(entry => `<div class="item"><div><p>${esc(entry.word)}</p><small>${esc(entry.meaning)}</small></div><div class="acts"><button type="button" class="btn sm" data-gloss-edit="${esc(entry.id)}">Ubah</button><button type="button" class="btn sm del" data-gloss-delete="${esc(entry.id)}">Padam</button></div></div>`).join("") || `<small class="section-note">Belum ada kata.</small>`;
  }

  async function loadGlossary(force = false) {
    if (glossaryRequest) return glossaryRequest;
    if (glossaryLoaded && !force) return glossary;
    if (!glossaryLoaded) status("gloss-status", "Memuatkan khazanah kata…");
    glossaryRequest = (async () => {
      try {
        glossary = await get("glossary");
        glossaryLoaded = true;
        compileTerms();
        renderGlossary();
        renderGlossaryAdmin();
        if (page === "baca") highlightNow();
        return glossary;
      } catch (error) {
        status("gloss-status", error.message, true);
        if (el("gloss-editor").open) status("gloss-admin-status", error.message, true);
      } finally { glossaryRequest = null; }
    })();
    return glossaryRequest;
  }

  function resetGlossaryForm() {
    glossaryEdit = null;
    el("gloss-form").reset();
    el("gloss-save").textContent = "Tambah kata";
    el("gloss-cancel").classList.add("hide");
  }

  el("gloss-search").addEventListener("input", renderGlossary);
  el("gloss-editor").addEventListener("toggle", () => {
    if (el("gloss-editor").open && moderator) loadGlossary(true);
  });
  el("gloss-cancel").addEventListener("click", () => {
    resetGlossaryForm();
    status("gloss-admin-status");
  });
  el("gloss-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("gloss-save");
    if (button.disabled) return;
    button.disabled = true;
    status("gloss-admin-status", "Menyimpan…");
    try {
      if (glossaryRequest) await glossaryRequest;
      await write("saveGlossary", { id: glossaryEdit, word: el("gloss-word").value, meaning: el("gloss-meaning").value });
      resetGlossaryForm();
      await loadGlossary(true);
      status("gloss-admin-status", "Kata disimpan.");
    } catch (error) { status("gloss-admin-status", error.message, true); }
    finally { button.disabled = false; }
  });
  el("gloss-admin-list").addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;
    const id = button.dataset.glossEdit || button.dataset.glossDelete;
    const entry = glossary.find(item => item.id === id);
    if (!entry) return;
    if (button.dataset.glossEdit) {
      glossaryEdit = id;
      el("gloss-word").value = entry.word;
      el("gloss-meaning").value = entry.meaning;
      el("gloss-save").textContent = "Simpan perubahan";
      el("gloss-cancel").classList.remove("hide");
      el("gloss-word").focus();
    } else if (await ask(`Padam kata "${entry.word}"?`)) {
      try {
        await write("deleteGlossary", { id });
        if (glossaryEdit === id) resetGlossaryForm();
        await loadGlossary(true);
        status("gloss-admin-status", "Kata dipadam.");
      } catch (error) { status("gloss-admin-status", error.message, true); }
    }
  });

  function hideTip() {
    clearTimeout(hideTimer);
    if (activeTerm) {
      activeTerm.removeAttribute("aria-describedby");
      activeTerm.setAttribute("aria-expanded", "false");
    }
    activeTerm = null;
    pinned = false;
    tip.classList.add("hide");
  }

  function showTip(term, pin = false) {
    const entry = termsByName.get(term.dataset.glossKey);
    if (!entry) return;
    clearTimeout(hideTimer);
    if (activeTerm !== term) hideTip();
    activeTerm = term;
    pinned = pin || pinned;
    el("gloss-tip-word").textContent = entry.word;
    el("gloss-tip-meaning").textContent = entry.meaning;
    tip.classList.remove("hide");
    term.setAttribute("aria-describedby", "gloss-tip");
    term.setAttribute("aria-expanded", "true");
    const bounds = term.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    const left = Math.max(12, Math.min(bounds.left + bounds.width / 2 - box.width / 2, width - box.width - 12));
    const below = bounds.bottom + 9;
    const top = below + box.height <= height - 12 || bounds.top < box.height + 20 ? Math.min(below, height - box.height - 12) : bounds.top - box.height - 9;
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(12, top)}px`;
  }

  function scheduleHide() {
    if (!pinned) hideTimer = setTimeout(hideTip, 140);
  }

  function termElement(target) {
    return target instanceof Element ? target.closest(".gloss-term") : null;
  }

  function highlightNode(node) {
    const original = node.data;
    let clean = "";
    const offsets = [];
    for (let i = 0; i < original.length; i++) {
      if (original[i] !== "\u00ad") {
        offsets.push(i);
        clean += original[i];
      }
    }
    if (!clean) return;
    const fragment = document.createDocumentFragment();
    let last = 0;
    termPattern.lastIndex = 0;
    for (const match of clean.matchAll(termPattern)) {
      const key = normalize(match[2]);
      if (!termsByName.has(key)) continue;
      const start = offsets[match.index + match[1].length];
      const end = offsets[match.index + match[0].length - 1] + 1;
      fragment.append(document.createTextNode(original.slice(last, start)));
      const mark = document.createElement("span");
      mark.className = "gloss-term";
      mark.dataset.glossKey = key;
      mark.textContent = original.slice(start, end);
      mark.tabIndex = 0;
      mark.setAttribute("role", "button");
      mark.setAttribute("aria-expanded", "false");
      fragment.append(mark);
      last = end;
    }
    if (!last) return;
    fragment.append(document.createTextNode(original.slice(last)));
    node.replaceWith(fragment);
  }

  function highlightNow() {
    hideTip();
    // A glossary edit can refresh an existing reading without disturbing the verse text.
    for (const mark of reading.querySelectorAll(".gloss-term")) {
      const parent = mark.parentNode;
      mark.replaceWith(document.createTextNode(mark.textContent));
      parent.normalize();
    }
    if (!termPattern) return;
    for (const container of reading.querySelectorAll(".vt:not(.none), .pchap .pv")) {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) if (!walker.currentNode.parentElement.closest(".vn, .lbl")) nodes.push(walker.currentNode);
      nodes.forEach(highlightNode);
    }
  }

  function highlight() {
    if (glossaryLoaded) highlightNow();
    else loadGlossary();
  }

  reading.addEventListener("pointerover", event => {
    const term = termElement(event.target);
    if (term && event.pointerType !== "touch" && matchMedia("(hover:hover)").matches && (!pinned || activeTerm === term)) showTip(term);
  });
  reading.addEventListener("pointerout", event => {
    const term = termElement(event.target);
    if (term && term === activeTerm && !term.contains(event.relatedTarget)) scheduleHide();
  });
  tip.addEventListener("pointerenter", () => clearTimeout(hideTimer));
  tip.addEventListener("pointerleave", scheduleHide);
  reading.addEventListener("focusin", event => {
    const term = termElement(event.target);
    if (term && (!pinned || activeTerm === term)) showTip(term);
  });
  reading.addEventListener("focusout", event => {
    if (termElement(event.target) === activeTerm) scheduleHide();
  });
  function toggleTerm(term) {
    if (activeTerm === term && pinned) hideTip();
    else showTip(term, true);
  }
  reading.addEventListener("click", event => {
    const term = termElement(event.target);
    if (term) toggleTerm(term);
  });
  reading.addEventListener("keydown", event => {
    const term = termElement(event.target);
    if (term && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      toggleTerm(term);
    }
  });
  document.addEventListener("click", event => {
    if (activeTerm && !termElement(event.target) && !tip.contains(event.target)) hideTip();
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") hideTip(); });
  window.addEventListener("scroll", hideTip, { passive: true });
  window.addEventListener("resize", hideTip);

  /* Tawarikh */
  function renderHistory() {
    el("history-list").innerHTML = translations.map(translation => {
      const entry = history.get(translation.id);
      return `<article class="card history-entry"><div class="history-year">${esc(translation.year || "—")}<small>Abad ${esc(translation.century)}</small></div><div class="history-body"><h2>${esc(translation.name)}</h2>${translation.translator ? `<p class="history-meta">${esc(translation.translator)}</p>` : ""}${entry ? `${entry.title ? `<h3>${esc(entry.title)}</h3>` : ""}<p class="history-text">${esc(entry.body)}</p>` : `<p class="history-empty">Tawarikh terjemahan ini belum ditulis.</p>`}</div></article>`;
    }).join("");
    if (historyLoaded) status("history-status", translations.length ? "" : "Belum ada terjemahan.");
  }

  function fillHistoryForm() {
    const entry = history.get(el("history-translation").value);
    el("history-title").value = entry?.title || "";
    el("history-body").value = entry?.body || "";
    el("history-delete").classList.toggle("hide", !entry);
    historyDirty = false;
  }

  async function loadHistory(force = false) {
    if (historyRequest) return historyRequest;
    if (historyLoaded && !force) return history;
    if (!historyLoaded) status("history-status", "Memuatkan tawarikh…");
    el("history-save").disabled = true;
    historyRequest = (async () => {
      try {
        const rows = await get("history");
        history = new Map(rows.map(row => [row.tid, row]));
        historyLoaded = true;
        renderHistory();
        if (!historyDirty) fillHistoryForm();
        return history;
      } catch (error) {
        status("history-status", error.message, true);
        if (el("history-editor").open) status("history-admin-status", error.message, true);
      } finally {
        el("history-save").disabled = !historyLoaded || !el("history-translation").value;
        historyRequest = null;
      }
    })();
    return historyRequest;
  }

  function historyOptions() {
    const select = el("history-translation"), old = select.value;
    const values = [...select.options].map(option => [option.value, option.textContent]);
    const incoming = translations.map(translation => [translation.id, translation.name]);
    if (JSON.stringify(values) === JSON.stringify(incoming)) return;
    select.innerHTML = translations.map(translation => `<option value="${esc(translation.id)}">${esc(translation.name)}</option>`).join("");
    if (translations.some(translation => translation.id === old)) select.value = old;
    else fillHistoryForm();
    el("history-save").disabled = !historyLoaded || !select.value;
  }

  el("history-editor").addEventListener("toggle", () => {
    if (el("history-editor").open && moderator && !historyLoaded) loadHistory();
  });
  el("history-translation").addEventListener("change", () => {
    fillHistoryForm();
    status("history-admin-status");
  });
  el("history-title").addEventListener("input", () => { historyDirty = true; });
  el("history-body").addEventListener("input", () => { historyDirty = true; });
  el("history-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("history-save"), tid = el("history-translation").value;
    if (button.disabled || !tid) return;
    button.disabled = true;
    status("history-admin-status", "Menyimpan…");
    try {
      await write("saveHistory", { tid, title: el("history-title").value, body: el("history-body").value });
      historyDirty = false;
      await loadHistory(true);
      status("history-admin-status", "Tawarikh disimpan.");
    } catch (error) { status("history-admin-status", error.message, true); }
    finally { button.disabled = !historyLoaded || !el("history-translation").value; }
  });
  el("history-delete").addEventListener("click", async () => {
    const tid = el("history-translation").value;
    if (!history.has(tid) || !(await ask("Padam Tawarikh terjemahan ini?"))) return;
    try {
      await write("deleteHistory", { tid });
      historyDirty = false;
      await loadHistory(true);
      status("history-admin-status", "Tawarikh dipadam.");
    } catch (error) { status("history-admin-status", error.message, true); }
  });

  /* Wacana */
  const dateFormat = new Intl.DateTimeFormat("ms-MY", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  function commentMarkup(post, count = 0, parent = null) {
    const date = new Date(post.created_at);
    const adminAuthor = post.is_admin === true;
    return `<div class="discussion-entry">${parent ? `<div class="discussion-parent">Balasan kepada ${esc(parent.guest_name)}</div>` : ""}<div class="discussion-meta"><span class="discussion-name${adminAuthor ? " admin-author" : ""}">${esc(post.guest_name)}</span>${adminAuthor ? '<span class="discussion-admin-badge">Admin</span>' : ""}<time class="discussion-time" datetime="${esc(post.created_at)}">${Number.isNaN(date.getTime()) ? "" : esc(dateFormat.format(date))}</time></div><p class="discussion-body">${esc(post.body)}</p><div class="discussion-actions"><button type="button" class="btn sm" data-reply="${esc(post.id)}">Balas</button>${count ? `<span>${count} balasan</span>` : ""}${moderator ? `<button type="button" class="btn sm del" data-post-delete="${esc(post.id)}">Padam</button>` : ""}</div></div>`;
  }

  function replyMap() {
    const replies = new Map();
    for (const post of posts) if (post.parent_id) {
      if (!replies.has(post.parent_id)) replies.set(post.parent_id, []);
      replies.get(post.parent_id).push(post);
    }
    return replies;
  }

  function renderThreadReplies(root, replies) {
    const stack = (replies.get(root.id) || []).slice().reverse().map(post => ({ post, parent: root, depth: 1 }));
    const markup = [];
    while (stack.length) {
      const { post, parent, depth } = stack.pop();
      const children = replies.get(post.id) || [];
      markup.push(`<div class="discussion-branch" style="--reply-indent:${Math.min(depth - 1, 3)}">${commentMarkup(post, children.length, parent)}</div>`);
      for (let i = children.length - 1; i >= 0; i--) stack.push({ post: children[i], parent: post, depth: depth + 1 });
    }
    return markup.length ? `<div class="discussion-replies">${markup.join("")}</div>` : "";
  }

  function renderDiscussion() {
    const roots = posts.filter(post => !post.parent_id);
    const replies = replyMap();
    el("discussion-list").innerHTML = roots.map(root => {
      const children = replies.get(root.id) || [];
      return `<article class="card discussion-thread" id="discussion-${esc(root.id)}">${commentMarkup(root, children.length)}${renderThreadReplies(root, replies)}</article>`;
    }).join("");
    el("discussion-more").classList.toggle("hide", !hasMore);
    status("discussion-list-status", roots.length ? "" : "Belum ada perbincangan. Mulakan wacana pertama.");
  }

  async function loadDiscussion(reset = true) {
    if (discussionRequest) return discussionRequest;
    const nextPage = reset ? 0 : discussionPage + 1;
    el("discussion-refresh").disabled = true;
    el("discussion-more").disabled = true;
    if (reset) status("discussion-list-status", "Memuatkan perbincangan…");
    discussionRequest = (async () => {
      try {
        const data = await get("wacana", `&page=${nextPage}`);
        posts = reset ? data.posts : [...new Map([...posts, ...data.posts].map(post => [post.id, post])).values()];
        discussionPage = nextPage;
        hasMore = data.hasMore;
        renderDiscussion();
      } catch (error) { status("discussion-list-status", error.message, true); }
      finally {
        discussionRequest = null;
        el("discussion-refresh").disabled = el("discussion-send").disabled;
        el("discussion-more").disabled = el("discussion-send").disabled;
      }
    })();
    return discussionRequest;
  }

  function cancelReply() {
    replyTo = null;
    el("reply-context").classList.add("hide");
    el("discussion-send").textContent = "Hantar komen";
  }

  el("reply-cancel").addEventListener("click", cancelReply);
  el("discussion-refresh").addEventListener("click", () => loadDiscussion(true));
  el("discussion-more").addEventListener("click", () => loadDiscussion(false));
  el("discussion-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = el("discussion-send"), name = moderator ? null : el("guest-name").value.trim(), body = el("discussion-body").value.trim();
    if (button.disabled) return;
    if (!body || (!moderator && !name)) return status("discussion-status", moderator ? "Komen diperlukan." : "Nama tetamu dan komen diperlukan.", true);
    button.disabled = true;
    el("discussion-refresh").disabled = true;
    el("discussion-more").disabled = true;
    status("discussion-status", "Menghantar…");
    try {
      if (discussionRequest) await discussionRequest;
      const result = await write("addComment", { name, body, parentId: replyTo });
      el("discussion-body").value = "";
      cancelReply();
      if (result.post) {
        posts = result.post.parent_id ? [...posts, result.post] : [result.post, ...posts];
        renderDiscussion();
      } else await loadDiscussion(true);
      status("discussion-status", "Komen dihantar.");
    } catch (error) { status("discussion-status", error.message, true); }
    finally {
      button.disabled = false;
      el("discussion-refresh").disabled = false;
      el("discussion-more").disabled = false;
    }
  });

  el("discussion-list").addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;
    const post = posts.find(item => item.id === (button.dataset.reply || button.dataset.postDelete));
    if (!post) return;
    if (button.dataset.reply) {
      replyTo = post.id;
      el("reply-label").textContent = `Balas kepada ${post.guest_name}`;
      el("reply-context").classList.remove("hide");
      el("discussion-send").textContent = "Hantar balasan";
      el(moderator || el("guest-name").value.trim() ? "discussion-body" : "guest-name").focus();
    } else if (moderator && await ask("Padam komen ini dan semua balasannya?")) {
      try {
        await write("deleteComment", { id: post.id });
        const replies = replyMap(), removed = new Set([post.id]), pending = [post.id];
        while (pending.length) {
          for (const child of replies.get(pending.pop()) || []) if (!removed.has(child.id)) {
            removed.add(child.id);
            pending.push(child.id);
          }
        }
        posts = posts.filter(item => !removed.has(item.id));
        if (removed.has(replyTo)) cancelReply();
        renderDiscussion();
        status("discussion-status", "Komen dipadam.");
      } catch (error) { status("discussion-status", error.message, true); }
    }
  });

  function route(nextPage, tr, admin) {
    page = nextPage;
    translations = tr;
    moderator = admin;
    el("discussion-guest-field").classList.toggle("hide", moderator);
    el("discussion-admin-identity").classList.toggle("hide", !moderator);
    el("guest-name").disabled = moderator;
    el("guest-name").required = !moderator;
    hideTip();
    if (page === "baca") loadGlossary();
    if (page === "khazanah") loadGlossary(true);
    if (page === "tawarikh") { renderHistory(); loadHistory(true); }
    if (page === "wacana") loadDiscussion(true);
  }

  function admin(tr) {
    translations = tr;
    historyOptions();
    if (el("gloss-editor").open) loadGlossary();
    if (el("history-editor").open) loadHistory();
  }

  return { route, admin, highlight };
})();
