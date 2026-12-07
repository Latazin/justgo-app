const Cm = {
  replyTo: null,
  open: {},
  owner: {},
  hasV2: null,
  async load(aid) {
    let list = [];
    const { data, error } = await Cloud.sb
      .from("comments")
      .select("*")
      .eq("activity_id", aid)
      .order("created_at");
    if (error) throw error;
    ((list = await Cloud.attachProfiles(data || [])),
      (this.hasV2 = list.length ? Object.prototype.hasOwnProperty.call(list[0], "parent_id") : this.hasV2));
    const ids = list.map((c) => c.id);
    if (ids.length) {
      const { data: lk, error: le } = await Cloud.sb
        .from("comment_likes")
        .select("comment_id,user_id")
        .in("comment_id", ids);
      if (le) /comment_likes/.test(le.message || "") && (this.hasV2 = !1);
      else {
        this.hasV2 = !0;
        const me = Cloud.user && Cloud.user.id,
          own = this.owner[aid];
        list.forEach((c) => {
          const L = (lk || []).filter((x) => x.comment_id === c.id);
          ((c.likes = L.length),
            (c.liked = L.some((x) => x.user_id === me)),
            (c.ownerLiked = !!own && own !== c.user_id && L.some((x) => x.user_id === own)));
        });
      }
    }
    if (!(aid in this.owner)) {
      try {
        const { data: a } = await Cloud.sb.from("activities").select("user_id").eq("id", aid).maybeSingle();
        this.owner[aid] = a ? a.user_id : null;
      } catch {
        this.owner[aid] = null;
      }
      if (this.owner[aid]) {
        const own = this.owner[aid],
          { data: lk } = ids.length
            ? await Cloud.sb
                .from("comment_likes")
                .select("comment_id,user_id")
                .in("comment_id", ids)
                .eq("user_id", own)
                .then((r) => r)
                .catch(() => ({ data: [] }))
            : { data: [] },
          s = new Set((lk || []).map((x) => x.comment_id));
        list.forEach((c) => (c.ownerLiked = own !== c.user_id && s.has(c.id)));
      }
    }
    return list;
  },
  text(t) {
    return esc(t).replace(/(^|\s)@([\wÀ-ÿ.]{2,30})/g, '$1<b class="cm-at">@$2</b>');
  },
  item(c, aid, reply) {
    const p = c.profiles || {},
      me = Cloud.user && Cloud.user.id,
      own = this.owner[aid],
      first = esc((p.name || "Atleta").split(" ")[0]);
    return `<div class="cm ${reply ? "rep" : ""}" id="cm${c.id}">
      <div class="cm-av" data-act="userOpen" data-v="${c.user_id}">${UI.avatarOf(p.name, p.frame, p.avatar, reply ? "xs" : "sm", p.photo)}</div>
      <div class="cm-body">
        <div class="cm-bubble">
          <div class="cm-h"><b data-act="userOpen" data-v="${c.user_id}">${esc(p.name || "Atleta")}${UI.vb(c.user_id, p.username)}</b>${c.user_id === own ? '<span class="cm-author">Autor</span>' : ""}</div>
          <p>${this.text(c.text)}</p>
        </div>
        <div class="cm-acts">
          <span class="cm-t">${UI.ago(Date.parse(c.created_at))}</span>
          ${
            this.hasV2 !== !1
              ? `<button class="cm-like ${c.liked ? "on" : ""}" data-act="cmLike" data-v="${c.id}" data-a="${aid}">${I("heart", "xs")}<span class="num">${c.likes || ""}</span></button>
          <button data-act="cmReply" data-v="${c.id}" data-r="${reply ? c.parent_id : c.id}" data-n="${first}">Responder</button>`
              : ""
          }
          <button class="cm-more" data-act="cmMore" data-v="${c.id}" data-a="${aid}" data-u="${c.user_id}" aria-label="Mais op\xE7\xF5es">${I("more", "xs")}</button>
          ${c.ownerLiked ? `<span class="cm-ol" title="O autor curtiu">${I("heart", "xs")} do autor</span>` : ""}
        </div>
      </div>
    </div>`;
  },
  render(list, aid) {
    const roots = list.filter((c) => !c.parent_id),
      byId = {};
    list.forEach((c) => (byId[c.id] = c));
    const rootOf = (c) => {
        let x = c,
          n = 0;
        for (; x.parent_id && byId[x.parent_id] && n++ < 10;) x = byId[x.parent_id];
        return x.id;
      },
      kids = {};
    return (
      list
        .filter((c) => c.parent_id)
        .forEach((c) => {
          const r = rootOf(c);
          (kids[r] = kids[r] || []).push(c);
        }),
      !roots.length && !list.length
        ? `<div class="cm-empty"><div class="cm-empty-art">${["\u{1F525}", "\u{1F44F}", "\u{1F4AA}"].map((e) => `<span>${e}</span>`).join("")}</div><b>Seja o primeiro a comentar</b><small>Um "boa!" j\xE1 faz a pessoa sorrir no meio do treino.</small></div>`
        : roots
            .map((c) => {
              const R = kids[c.id] || [],
                openAll = this.open[c.id] || R.length <= 2,
                shown = openAll ? R : R.slice(-1);
              return `<div class="cm-thread">${this.item(c, aid, !1)}${R.length ? `<div class="cm-replies">${openAll ? "" : `<button class="cm-showrep" data-act="cmOpen" data-v="${c.id}" data-a="${aid}"><i></i>Ver mais ${R.length - 1} ${R.length - 1 === 1 ? "resposta" : "respostas"}</button>`}${shown.map((r) => this.item(r, aid, !0)).join("")}</div>` : ""}</div>`;
            })
            .join("")
    );
  },
  setReply(r) {
    this.replyTo = r;
    const bar = $("#cmReplyBar"),
      t = $("#raText");
    (bar &&
      (bar.innerHTML = r
        ? `<span>Respondendo a <b>${r.name}</b></span><button data-act="cmCancel" aria-label="Cancelar resposta">${I("x", "xs")}</button>`
        : ""),
      bar && (bar.hidden = !r),
      t &&
        ((t.placeholder = r
          ? `Responder a ${r.name.replace(/<[^>]+>/g, "")}\u2026`
          : "Adicione um coment\xE1rio\u2026"),
        r && (t.value.startsWith("@") || (t.value = ""), t.focus())));
  },
};
(() => {
  UI.raComments = async function (id) {
    const el = $("#raCm");
    if (!el) return;
    let list = [];
    try {
      list = await Cm.load(id);
    } catch {
      try {
        list = await Cloud.comments(id);
      } catch {}
    }
    el.innerHTML = Cm.render(list, id);
    const n = $("#raCmN");
    n && (n.textContent = list.length);
    const comp = el.parentElement && el.parentElement.querySelector(".composer");
    (comp &&
      !$("#cmReplyBar") &&
      comp.insertAdjacentHTML("afterbegin", '<div id="cmReplyBar" class="cm-replybar" hidden></div>'),
      Cm.replyTo && Cm.setReply(Cm.replyTo));
  };
  const comp0 = UI.composer.bind(UI);
  ((UI.composer = function (id, act, aid, quick = !0) {
    return id !== "raText"
      ? comp0(id, act, aid, quick)
      : `<div class="composer cm-composer"><div class="cp-emoji">${["\u{1F525}", "\u{1F44F}", "\u{1F4AA}", "\u{1F680}", "\u2764\uFE0F", "\u{1F62E}", "\u{1F3C3}", "\u{1F3C6}"].map((e) => `<button data-act="cmEmoji" data-v="${e}">${e}</button>`).join("")}</div>
      <div class="cp-row">${UI.avatar("sm")}<div class="cp-box"><textarea id="${id}" class="cp-in" rows="1" maxlength="500" placeholder="Adicione um coment\xE1rio\u2026"></textarea>
      <button class="cp-send" data-act="${act}" data-v="${aid}" aria-label="Enviar">${I("send")}</button></div></div></div>`;
  }),
    (Cloud.comment = async function (id, text, parent) {
      const row = { activity_id: id, user_id: this.user.id, text: text.slice(0, 500) };
      parent && (row.parent_id = parent);
      let { error } = await this.sb.from("comments").insert(row);
      if (
        (error &&
          parent &&
          /parent_id/.test(error.message || "") &&
          (delete row.parent_id, ({ error } = await this.sb.from("comments").insert(row))),
        error)
      )
        throw error;
    }));
  const notif0 = Cloud.notifications.bind(Cloud);
  Cloud.notifications = async function () {
    const out = await notif0();
    try {
      const me = this.user.id,
        { data: myc } = await this.sb
          .from("comments")
          .select("id,text,activity_id")
          .eq("user_id", me)
          .order("created_at", { ascending: !1 })
          .limit(80),
        ids = (myc || []).map((c) => c.id),
        txt = {};
      if (((myc || []).forEach((c) => (txt[c.id] = c)), ids.length)) {
        const [rep, lk] = await Promise.all([
          this.sb
            .from("comments")
            .select("id,parent_id,activity_id,user_id,text,created_at,profiles(*)")
            .in("parent_id", ids)
            .neq("user_id", me)
            .order("created_at", { ascending: !1 })
            .limit(30),
          this.sb
            .from("comment_likes")
            .select("comment_id,user_id,created_at,profiles(*)")
            .in("comment_id", ids)
            .neq("user_id", me)
            .order("created_at", { ascending: !1 })
            .limit(30),
        ]);
        ((rep.data || []).forEach(
          (x) =>
            x.profiles &&
            out.push({
              k: "comment",
              reply: 1,
              t: Date.parse(x.created_at),
              u: x.profiles,
              act: x.activity_id,
              text: x.text,
            }),
        ),
          (lk.data || []).forEach(
            (x) =>
              x.profiles &&
              txt[x.comment_id] &&
              out.push({
                k: "like",
                clike: 1,
                t: Date.parse(x.created_at),
                u: x.profiles,
                act: txt[x.comment_id].activity_id,
                text: txt[x.comment_id].text,
              }),
          ),
          out.sort((a, b) => b.t - a.t));
      }
    } catch {}
    return out.slice(0, 60);
  };
  const K = UI.NOTIF_K || (typeof V8 < "u" && V8.NOTIF_K);
  if (K) {
    const lk = K.like[2],
      cm = K.comment[2];
    ((K.like[2] = (n, f) =>
      n.clike ? `curtiu seu coment\xE1rio <q>${esc((n.text || "").slice(0, 60))}</q>` : lk(n, f)),
      (K.comment[2] = (n, f) =>
        n.reply ? `respondeu voc\xEA: <q>${esc((n.text || "").slice(0, 90))}</q>` : cm(n, f)));
  }
  Object.assign(App.actions, {
    comments: (el) => {
      const b = document.createElement("button");
      ((b.dataset.v = el.dataset.v), (b.dataset.cm = "1"), App.actions.raOpen(b));
    },
    raComment: async (el) => {
      const t = $("#raText"),
        v = t && t.value.trim();
      if (!v) return t && t.focus();
      el.disabled = !0;
      const r = Cm.replyTo;
      try {
        (await Cloud.comment(el.dataset.v, v, r ? r.root : null),
          (t.value = ""),
          (t.style.height = ""),
          r && (Cm.open[r.root] = !0),
          Cm.setReply(null),
          await UI.raComments(el.dataset.v),
          FX.vibrate([15]));
        const last = r ? document.querySelector(`#cm${r.root}`) : null;
        last && last.parentElement.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch {
        FX.toast("N\xE3o deu para comentar agora.");
      }
      el.disabled = !1;
    },
    cmReply: (el) => {
      if (!Cloud.loggedIn()) return FX.toast("Entre na conta para responder.");
      const name = el.dataset.n,
        t = $("#raText");
      (Cm.setReply({ id: +el.dataset.v, root: +el.dataset.r, name: esc(name) }),
        t &&
          (+el.dataset.v != +el.dataset.r && (t.value = `@${name} `),
          t.scrollIntoView({ block: "center", behavior: "smooth" }),
          setTimeout(() => t.focus(), 300)));
    },
    cmCancel: () => Cm.setReply(null),
    cmOpen: (el) => {
      ((Cm.open[el.dataset.v] = !0), UI.raComments(el.dataset.a));
    },
    cmEmoji: (el) => {
      const t = $("#raText");
      t &&
        ((t.value = (t.value ? t.value.replace(/\s*$/, " ") : "") + el.dataset.v),
        t.dispatchEvent(new Event("input", { bubbles: !0 })),
        t.focus(),
        FX.vibrate([8]));
    },
    cmLike: async (el) => {
      if (!Cloud.loggedIn()) return FX.toast("Entre na conta para curtir.");
      const on = !el.classList.contains("on"),
        n = el.querySelector("span"),
        cur = +n.textContent || 0;
      (el.classList.toggle("on", on),
        (n.textContent = on ? cur + 1 : cur - 1 || ""),
        on && (el.classList.remove("pop"), el.offsetWidth, el.classList.add("pop"), FX.vibrate([10])));
      try {
        const q = on
            ? Cloud.sb.from("comment_likes").insert({ comment_id: +el.dataset.v, user_id: Cloud.user.id })
            : Cloud.sb
                .from("comment_likes")
                .delete()
                .eq("comment_id", +el.dataset.v)
                .eq("user_id", Cloud.user.id),
          { error } = await q;
        if (error && !/duplicate/.test(error.message || "")) throw error;
      } catch {
        (el.classList.toggle("on", !on),
          (n.textContent = cur || ""),
          FX.toast("N\xE3o deu para curtir agora."));
      }
    },
    cmMore: async (el) => {
      const mine = Cloud.user && el.dataset.u === Cloud.user.id,
        own = Cm.owner[el.dataset.a] === (Cloud.user && Cloud.user.id),
        v = await FX.modal(
          `<div class="cm-menu">${mine || own ? `<button data-m="del">${I("trash")}Apagar coment\xE1rio</button>` : ""}${mine ? "" : `<button data-m="rep">${I("flag")}Denunciar</button>`}<button data-m="copy">${I("copy")}Copiar texto</button><button class="cancel" data-m="no">Cancelar</button></div>`,
        );
      if (v === "del") {
        try {
          await Cloud.sb.from("comments").delete().eq("id", +el.dataset.v);
        } catch {}
        UI.raComments(el.dataset.a);
      } else if (v === "rep") {
        const b = document.createElement("button");
        (Object.assign(b.dataset, { k: "comment", v: el.dataset.v, u: el.dataset.u }), App.actions.report(b));
      } else if (v === "copy") {
        const p = document.querySelector(`#cm${el.dataset.v} .cm-bubble p`);
        try {
          (await navigator.clipboard.writeText(p ? p.textContent : ""), FX.toast("Copiado"));
        } catch {}
      }
    },
  });
})();
