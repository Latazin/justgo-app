const Cloud = {
  sb: null,
  user: null,
  me: null,
  ready: !1,
  configured() {
    return !!(CONFIG.supabase.url && CONFIG.supabase.anonKey);
  },
  loggedIn() {
    return !!(this.sb && this.user);
  },
  loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      ((s.src = src), (s.onload = res), (s.onerror = rej), document.head.appendChild(s));
    });
  },
  async init() {
    if (this.configured())
      try {
        (window.supabase || (await this.loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2")),
          (this.sb = window.supabase.createClient(CONFIG.supabase.url, CONFIG.supabase.anonKey)));
        const { data } = await this.sb.auth.getSession();
        if (
          ((this.user = data.session ? data.session.user : null),
          this.sb.auth.onAuthStateChange((ev, s) => {
            const was = !!this.user;
            ((this.user = s ? s.user : null),
              ev === "PASSWORD_RECOVERY" && setTimeout(() => App.askNewPassword(), 300),
              ev === "SIGNED_IN" && !was && this.afterLogin(),
              ev === "SIGNED_OUT" && window.App && App.onCloudReady());
          }),
          await this.loadSettings(),
          this._pendingAuth)
        ) {
          const u = this._pendingAuth;
          ((this._pendingAuth = null), setTimeout(() => this.handleAuthCallback(u), 200));
        }
        ((this.ready = !0), this.user && (await this.afterLogin()));
      } catch (e) {
        console.error("Supabase", e);
      }
  },
  async loadSettings(fresh = !1) {
    if (this.settings && this.settings.loaded && !fresh) return this.settings;
    try {
      const r = await fetch(`${CONFIG.supabase.url}/auth/v1/settings?t=${Date.now()}`, {
        headers: { apikey: CONFIG.supabase.anonKey },
        cache: "no-store",
      });
      if (r.ok) {
        const j = await r.json();
        this.settings = {
          loaded: !0,
          google: !!(j.external && j.external.google),
          autoconfirm: !!j.mailer_autoconfirm,
          signup: !j.disable_signup,
        };
      }
    } catch {}
    return (
      this.settings || (this.settings = { loaded: !1, google: !0, autoconfirm: !1, signup: !0 }),
      this.settings
    );
  },
  redirect() {
    return Native.on ? "justgo://login-callback" : location.origin + location.pathname;
  },
  async handleAuthCallback(url) {
    if (!this.sb) {
      this._pendingAuth = url;
      return;
    }
    try {
      const u = new URL(url),
        q = new URLSearchParams((u.hash || "").replace(/^#/, "")),
        s = u.searchParams,
        err = q.get("error_description") || s.get("error_description");
      if (err) return FX.toast(decodeURIComponent(err.replace(/\+/g, " ")));
      (q.get("access_token")
        ? await this.sb.auth.setSession({
            access_token: q.get("access_token"),
            refresh_token: q.get("refresh_token"),
          })
        : s.get("code") && (await this.sb.auth.exchangeCodeForSession(s.get("code"))),
        (q.get("type") || s.get("type")) === "recovery"
          ? setTimeout(() => App.askNewPassword(), 400)
          : FX.toast("Login feito!"));
    } catch (e) {
      FX.toast(this.msg(e));
    }
  },
  async signUp(email, password) {
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: this.redirect() },
    });
    if (error) throw error;
    if (data && data.user && Array.isArray(data.user.identities) && !data.user.identities.length)
      throw new Error("User already registered");
    return { session: !!(data && data.session) };
  },
  async signIn(email, password) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async resetPassword(email) {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: this.redirect() });
    if (error) throw error;
  },
  async newPassword(password) {
    const { error } = await this.sb.auth.updateUser({ password });
    if (error) throw error;
  },
  async loginGoogle() {
    const { error } = await this.sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: this.redirect() },
    });
    if (error) throw error;
  },
  msg(e) {
    const m = String((e && (e.message || e.error_description)) || e || "");
    return /rate limit|too many|429|over_email_send/i.test(m) || (e && e.status === 429)
      ? "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo."
      : /invalid login credentials/i.test(m)
        ? "E-mail ou senha incorretos."
        : /already registered|already exists/i.test(m)
          ? 'Esse e-mail j\xE1 tem conta. Use "Entrar" com a sua senha.'
          : /email not confirmed/i.test(m)
            ? "Confirme seu e-mail pelo link que enviamos antes de entrar."
            : /password.*(at least|characters|short)|weak/i.test(m)
              ? "A senha precisa ter pelo menos 6 caracteres."
              : /invalid.*email|unable to validate email/i.test(m)
                ? "Digite um e-mail v\xE1lido."
                : /provider is not enabled|unsupported provider/i.test(m)
                  ? "O login com Google ainda n\xE3o foi ativado no Supabase."
                  : /signups not allowed/i.test(m)
                    ? "Novos cadastros est\xE3o desativados no momento."
                    : /failed to fetch|network/i.test(m)
                      ? "Sem conex\xE3o. Verifique a internet."
                      : m || "Algo deu errado. Tente de novo.";
  },
  async deleteAccount() {
    const { error } = await this.sb.rpc("delete_my_account");
    if (error) throw error;
    const uid = this.user && this.user.id;
    try {
      await this.sb.auth.signOut();
    } catch {}
    ((this.user = null), (this.me = null), uid && Store.dropStash(uid), Store.fresh(null));
  },
  async logout() {
    const uid = this.user && this.user.id;
    try {
      uid && Store.data.owner === uid && (await this.push());
    } catch {}
    (await this.sb.auth.signOut(),
      (this.user = null),
      (this.me = null),
      uid && Store.data.owner === uid && Store.stash(uid),
      Store.fresh(null));
  },
  CEO: ["samuel", "rodrigoalves"],
  ceoIds() {
    if (!this._ceo)
      try {
        this._ceo = JSON.parse(localStorage.getItem("jg_ceo") || "[]");
      } catch {
        this._ceo = [];
      }
    return this._ceo;
  },
  async loadCeo() {
    try {
      const { data } = await this.sb.from("profiles").select("id,username").in("username", this.CEO);
      if (data) {
        const ids = data.map((r) => r.id),
          old = this.ceoIds().join();
        this._ceo = ids;
        try {
          localStorage.setItem("jg_ceo", JSON.stringify(ids));
        } catch {}
        ids.join() !== old && App.tab && App.go(App.tab);
      }
    } catch {}
  },
  isCeo(id, username) {
    return !!(
      (id && this.ceoIds().includes(id)) ||
      (username && this.CEO.includes(String(username).toLowerCase()))
    );
  },
  async ensureOwner() {
    const uid = this.user.id,
      D = Store.data;
    if (D.owner === uid) return;
    const foreign = async (obj) => {
      const ids = ((obj && obj.activities) || [])
        .filter((a) => a.pub)
        .map((a) => a.id)
        .slice(-150);
      if (!ids.length) return !1;
      const { data, error } = await this.sb.from("activities").select("id,user_id").in("id", ids);
      if (error) throw error;
      return (data || []).some((r) => r.user_id !== uid);
    };
    if (D.owner && D.owner !== uid) {
      Store.stash(D.owner);
      const mine = Store.unstash(uid),
        leg = !mine && Store.unstash("legacy");
      mine
        ? Store.useData(mine, uid)
        : leg && !(await foreign(leg).catch(() => !0))
          ? (Store.useData(leg, uid), Store.dropStash("legacy"))
          : Store.fresh(uid);
      return;
    }
    if (!D.owner && !D.activities.length) {
      const mine = Store.unstash(uid);
      mine ? Store.useData(mine, uid) : ((D.owner = uid), Store.save());
      return;
    }
    let other = !1;
    try {
      other = await foreign(D);
    } catch {
      return;
    }
    other
      ? (Store.stash("legacy"), Store.fresh(uid), (this._resetCloud = !0))
      : ((D.owner = uid), Store.save());
  },
  async afterLogin() {
    try {
      await this.ensureOwner();
    } catch (e) {
      console.warn("owner", e);
    }
    const { data } = await this.sb.from("profiles").select("*").eq("id", this.user.id).maybeSingle();
    if (
      ((this.me = data),
      this.loadCeo(),
      await this.pull(),
      this.me &&
        this.me.avatar_cfg &&
        this.me.avatar_cfg.on !== !1 &&
        !(Store.data.avatar && Store.data.avatar.on))
    ) {
      const { st, ...cfg } = this.me.avatar_cfg;
      ((Store.data.avatar = { ...cfg, on: !0 }), Store.save());
    }
    this.me &&
      (this.me.photo &&
        !Store.data.profile.photo &&
        ((Store.data.profile.photo = this.me.photo), Store.save()),
      this.pushProfile());
    try {
      localStorage.setItem("jg_authed", "1");
    } catch {}
    if (App.tab === "gate") {
      App.gateStep !== "setup" && App.afterAuth();
      return;
    }
    ["social", "profile", "account", "home"].includes(App.tab) && App.go(App.tab);
  },
  async saveProfile(username, name, city) {
    const row = {
        id: this.user.id,
        username: username.toLowerCase().replace(/[^a-z0-9_.]/g, ""),
        name,
        city,
      },
      { data, error } = await this.sb.from("profiles").upsert(row).select().single();
    if (error) throw error;
    ((this.me = data), (Store.data.profile.name = name), Store.save(), this.pushProfile());
  },
  async uploadPhoto(blob) {
    const path = `${this.user.id}/avatar.jpg`,
      up = await this.sb.storage
        .from("avatars")
        .upload(path, blob, { upsert: !0, contentType: "image/jpeg", cacheControl: "86400" });
    if (up.error) throw up.error;
    const url = this.sb.storage.from("avatars").getPublicUrl(path).data.publicUrl + "?v=" + Date.now(),
      { error } = await this.sb.from("profiles").update({ photo: url }).eq("id", this.user.id);
    if (error) throw error;
    return (this.me && (this.me.photo = url), url);
  },
  async uploadActPhoto(actId, blob) {
    const path = `${this.user.id}/${actId}-${Date.now().toString(36)}.jpg`,
      up = await this.sb.storage
        .from("treinos")
        .upload(path, blob, { contentType: "image/jpeg", cacheControl: "604800" });
    if (up.error) throw up.error;
    return { url: this.sb.storage.from("treinos").getPublicUrl(path).data.publicUrl, path };
  },
  async removeActPhoto(path) {
    path && (await this.sb.storage.from("treinos").remove([path]));
  },
  async uploadPhotoSrc(blob) {
    const path = `${this.user.id}/avatar-src.jpg`,
      up = await this.sb.storage
        .from("avatars")
        .upload(path, blob, { upsert: !0, contentType: "image/jpeg", cacheControl: "60" });
    if (up.error) throw up.error;
    return this.sb.storage.from("avatars").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
  },
  async removePhoto() {
    try {
      await this.sb.storage.from("avatars").remove([`${this.user.id}/avatar.jpg`]);
    } catch {}
    (await this.sb.from("profiles").update({ photo: null }).eq("id", this.user.id),
      this.me && (this.me.photo = null));
  },
  async pushAvatar() {
    if (!this.loggedIn() || !this.user) return;
    const on = Avatar.on(),
      d = Avatar.publicData(),
      row = on
        ? { avatar_cfg: { ...d.cfg, st: d.st }, avatar_pow: d.pow, avatar_stage: d.stage }
        : { avatar_cfg: null, avatar_pow: null, avatar_stage: null },
      { error } = await this.sb.from("profiles").update(row).eq("id", this.user.id);
    error && console.warn("atleta", error.message);
  },
  async avatarRank(stage) {
    const { data, error } = await this.sb
      .from("profiles")
      .select("*")
      .eq("avatar_stage", stage)
      .not("avatar_pow", "is", null)
      .order("avatar_pow", { ascending: !1 })
      .limit(30);
    if (error) throw error;
    return data || [];
  },
  async pushProfile() {
    if (!this.me) return;
    typeof Avatar < "u" &&
      (Avatar.on() || (Store.data.avatar && Store.data.avatar.on === !1)) &&
      this.pushAvatar().catch(() => {});
    const D = Store.data,
      acts = Game.acts().filter((a) => a.mode !== "sim");
    await this.sb
      .from("profiles")
      .update({
        level: Game.level(D.xp),
        xp: D.xp,
        total_km: Math.round(Game.km(acts) * 10) / 10,
        medals: Object.keys(D.medals).length,
        league: Game.league(Game.monthXp()).id,
        frame: Shop.val("frame"),
        avatar: Shop.val("avatar"),
        updated_at: new Date().toISOString(),
      })
      .eq("id", this.user.id);
  },
  queuePush() {
    !this.loggedIn() ||
      this._pulling ||
      (Store.data.owner && Store.data.owner !== this.user.id) ||
      (clearTimeout(this._pt), (this._pt = setTimeout(() => this.push(), 4e3)));
  },
  async push() {
    if (!this.loggedIn() || Store.data.owner !== this.user.id) return;
    const { error } = await this.sb
      .from("user_state")
      .upsert({ user_id: this.user.id, data: Store.data, updated_at: new Date().toISOString() });
    error || (this.lastSync = Date.now());
  },
  async pull() {
    this._pulling = !0;
    try {
      if (Store.data.owner !== this.user.id) {
        this._pulling = !1;
        return;
      }
      const { data } = await this.sb
        .from("user_state")
        .select("data")
        .eq("user_id", this.user.id)
        .maybeSingle();
      if (!data || !data.data || this._resetCloud)
        return ((this._resetCloud = !1), (this._pulling = !1), this.push());
      const C = data.data,
        L = Store.data,
        ids = new Set(L.activities.map((a) => a.id));
      ((C.activities || []).forEach((a) => {
        ids.has(a.id) || L.activities.push(a);
      }),
        ["unlocked", "medals", "missionsDone", "owned", "seasons", "territory", "retro"].forEach((k) => {
          L[k] = { ...(C[k] || {}), ...(L[k] || {}) };
        }));
      const gids = new Set(L.gear.map((g) => g.id));
      (C.gear || []).forEach((g) => {
        gids.has(g.id) || L.gear.push(g);
      });
      const zids = new Set((L.zones || (L.zones = [])).map((z) => z.id));
      (C.zones || []).forEach((z) => {
        zids.has(z.id) || L.zones.push(z);
      });
      const rids = new Set(L.routes.map((g) => g.id));
      if (
        ((C.routes || []).forEach((g) => {
          rids.has(g.id) || L.routes.push(g);
        }),
        (C.xp || 0) > L.xp &&
          ((L.xp = C.xp),
          (L.coins = C.coins),
          (L.xpLog = C.xpLog || L.xpLog),
          (L.records = { ...L.records, ...(C.records || {}) })),
        !L.plan && C.plan && (L.plan = C.plan),
        (!L.avatar || !L.avatar.on) && C.avatar && C.avatar.on
          ? (L.avatar = C.avatar)
          : L.avatar &&
            C.avatar &&
            C.avatar.own &&
            (L.avatar.own = { ...C.avatar.own, ...(L.avatar.own || {}) }),
        C.pass)
      )
        if (!L.pass) L.pass = C.pass;
        else {
          const lp = L.pass,
            cp = C.pass;
          ((lp.got = lp.got || {}),
            Object.keys(cp.got || {}).forEach(
              (sid) => (lp.got[sid] = { ...(cp.got[sid] || {}), ...(lp.got[sid] || {}) }),
            ),
            (lp.ent = { ...(cp.ent || {}), ...(lp.ent || {}) }),
            (lp.eq = { ...(cp.eq || {}), ...(lp.eq || {}) }),
            (!lp.inv || !Object.values(lp.inv).some((v) => v > 0)) && (lp.inv = cp.inv || lp.inv),
            cp.introSeen && (lp.introSeen = lp.introSeen || cp.introSeen));
        }
      if (
        (C.trials && (L.trials = { ...C.trials, ...(L.trials || {}) }),
        C.streakSaves &&
          (L.streakSaves = [...new Set([...(C.streakSaves || []), ...(L.streakSaves || [])])].slice(-30)),
        C.equipped &&
          !Object.values(L.equipped || {}).some(Boolean) &&
          (L.equipped = { ...L.equipped, ...C.equipped }),
        C.profile)
      ) {
        const dp = Store.defaults().profile;
        Object.keys(C.profile).forEach((k) => {
          (L.profile[k] === void 0 ||
            (L.profile[k] === dp[k] &&
              C.profile[k] !== dp[k] &&
              ["name", "sports", "experience", "goalWeek", "goalMonth", "weight", "age"].includes(k))) &&
            (L.profile[k] = C.profile[k]);
        });
      }
      ((L.dailyDoneCount = Math.max(L.dailyDoneCount || 0, C.dailyDoneCount || 0)),
        (L.profile.onboarded = !0),
        (this._pulling = !1),
        Store.save(),
        this.push());
    } catch (e) {
      ((this._pulling = !1), console.error(e));
    }
  },
  async publish(act) {
    if (!this.loggedIn() || !this.me || act.mode === "sim" || act.private) return;
    const pts = Privacy.trim(act.points || []),
      step = Math.max(1, Math.floor(pts.length / 300)),
      route = pts
        .filter((p, i) => i % step === 0 || i === pts.length - 1 || p[4] || (pts[i + 1] && pts[i + 1][4]))
        .map((p) => (p[4] ? [p[0], p[1], null, null, 1] : [p[0], p[1]])),
      row = {
        id: act.id,
        user_id: this.user.id,
        sport: act.sport,
        start: new Date(act.start).toISOString(),
        distance: act.distance,
        duration: act.duration,
        elapsed: act.elapsed,
        title: UI.actTitle(act),
        route,
        xp: act.xp || 0,
        flagged: !!act.flagged,
        stats: {
          elev: Geo.elevationGain(act.points),
          alt: act.altSrc || "gps",
          kcal: Game.calories(act),
          adj: (() => {
            try {
              const A = Adjust.compute(act);
              return A ? { kind: A.kind, real: A.real, gap: A.gap, adj: A.adj, T: A.T, RH: A.RH } : null;
            } catch {
              return null;
            }
          })(),
          pool: act.pool || null,
          weather: act.weather || null,
          caption: act.caption || null,
          pass: typeof Pass < "u" ? Pass.publicInfo() : null,
        },
      },
      ph = UI.photosOf(act);
    (ph.length || act.photosCleared) && (row.photos = ph);
    let { error } = await this.sb.from("activities").upsert(row);
    (error &&
      row.photos &&
      /photos/i.test(error.message || "") &&
      (delete row.photos, ({ error } = await this.sb.from("activities").upsert(row))),
      !error && !act.pub && ((act.pub = 1), Store.save()),
      this.pushProfile());
  },
  async backfill() {
    if (!this.loggedIn() || !this.me || this._backfilled) return;
    this._backfilled = !0;
    const D = Store.data,
      all = !D.pubAllDone,
      since = all ? 0 : Date.now() - 60 * 864e5,
      todo = D.activities.filter(
        (a) => !a.pub && !a.private && !a.flagged && a.mode !== "sim" && a.start >= since,
      );
    for (const a of all ? todo : todo.slice(-20))
      try {
        await this.publish(a);
      } catch {}
    all && todo.every((a) => a.pub) && ((D.pubAllDone = 1), Store.save());
  },
  async unpublish(id) {
    const a = Store.data.activities.find((x) => x.id === id);
    (a && delete a.pub, this.loggedIn() && (await this.sb.from("activities").delete().eq("id", id)));
  },
  async publishAll() {
    for (const a of Store.data.activities) await this.publish(a);
  },
  async following() {
    const { data } = await this.sb.from("follows").select("following").eq("follower", this.user.id);
    return (data || []).map((x) => x.following);
  },
  async follow(id) {
    await this.sb.from("follows").insert({ follower: this.user.id, following: id });
  },
  async unfollow(id) {
    await this.sb.from("follows").delete().eq("follower", this.user.id).eq("following", id);
  },
  async search(q) {
    const { data } = await this.sb
      .from("profiles")
      .select("*")
      .or(`username.ilike.%${q}%,name.ilike.%${q}%`)
      .limit(20);
    return data || [];
  },
  async profileOf(id) {
    const { data: p } = await this.sb.from("profiles").select("*").eq("id", id).single(),
      a = await this.acts(
        this.sb.from("activities").select("*").eq("user_id", id).order("start", { ascending: !1 }).limit(10),
      ),
      { count: followers } = await this.sb
        .from("follows")
        .select("*", { count: "exact", head: !0 })
        .eq("following", id);
    return { p, acts: a || [], followers: followers || 0 };
  },
  async feed() {
    const ids = [...(await this.following()), this.user.id],
      data = await this.acts(
        this.sb.from("activities").select("*").in("user_id", ids).order("start", { ascending: !1 }).limit(30),
      );
    return this.withReactions(data);
  },
  async discover() {
    const fol = await this.following(),
      skip = new Set([this.user.id]);
    this._fol = new Set(fol);
    const data = await this.acts(
        this.sb
          .from("activities")
          .select("*")
          .or("flagged.is.null,flagged.eq.false")
          .order("start", { ascending: !1 })
          .limit(80),
      ),
      mine = ((this.me && this.me.city) || "").toLowerCase(),
      list = (data || []).filter((a) => !skip.has(a.user_id));
    return (
      mine &&
        list.sort(
          (a, b) =>
            (b.profiles && (b.profiles.city || "").toLowerCase() === mine) -
              (a.profiles && (a.profiles.city || "").toLowerCase() === mine) ||
            Date.parse(b.start) - Date.parse(a.start),
        ),
      this.withReactions(list.slice(0, 30))
    );
  },
  async acts(q) {
    const { data, error } = await q;
    error
      ? (console.warn("JustGo atividades:", error.message), (this.lastErr = error.message))
      : (this.lastErr = "");
    const list = await this.attachProfiles(data || []);
    return ((this._cache = this._cache || {}), list.forEach((a) => (this._cache[a.id] = a)), list);
  },
  async homeFeed() {
    if (this._hf && Date.now() - this._hf.t < 12e4) return this._hf.list;
    const list = await this.acts(
      this.sb
        .from("activities")
        .select("id,user_id,sport,start,distance,duration,title,route")
        .neq("user_id", this.user.id)
        .or("flagged.is.null,flagged.eq.false")
        .order("start", { ascending: !1 })
        .limit(10),
    );
    return ((this._hf = { t: Date.now(), list }), list);
  },
  async activityOne(id) {
    const [a] = await this.acts(this.sb.from("activities").select("*").eq("id", id).limit(1));
    return a ? (await this.withReactions([a]), a) : null;
  },
  toLocal(a) {
    return {
      id: a.id,
      sport: a.sport,
      start: typeof a.start == "string" ? Date.parse(a.start) : a.start,
      duration: a.duration,
      elapsed: a.elapsed,
      distance: a.distance,
      title: a.title,
      points: (a.route || []).map((p) => (p[4] ? [p[0], p[1], 0, null, 1] : [p[0], p[1], 0])),
      splits: [],
      mode: "gps",
      remote: 1,
    };
  },
  async attachProfiles(list) {
    const ids = [...new Set(list.map((a) => a.user_id).filter(Boolean))];
    if (!ids.length) return list;
    const { data, error } = await this.sb.from("profiles").select("*").in("id", ids);
    error && console.warn("JustGo perfis:", error.message);
    const M = new Map((data || []).map((p) => [p.id, p]));
    return (
      list.forEach((a) => {
        a.profiles = M.get(a.user_id) || { name: "Atleta" };
      }),
      list
    );
  },
  async withReactions(list) {
    if (!list.length) return [];
    const aids = list.map((a) => a.id),
      [{ data: likes }, { data: comments }] = await Promise.all([
        this.sb.from("likes").select("activity_id,user_id").in("activity_id", aids),
        this.sb.from("comments").select("activity_id").in("activity_id", aids),
      ]);
    return (
      list.forEach((a) => {
        const l = (likes || []).filter((x) => x.activity_id === a.id);
        ((a.likes = l.length),
          (a.liked = l.some((x) => x.user_id === this.user.id)),
          (a.comments = (comments || []).filter((x) => x.activity_id === a.id).length));
      }),
      list
    );
  },
  async like(id, on) {
    on
      ? await this.sb.from("likes").insert({ activity_id: id, user_id: this.user.id })
      : await this.sb.from("likes").delete().eq("activity_id", id).eq("user_id", this.user.id);
  },
  async comments(id) {
    const { data } = await this.sb.from("comments").select("*").eq("activity_id", id).order("created_at");
    return this.attachProfiles(data || []);
  },
  async comment(id, text) {
    await this.sb
      .from("comments")
      .insert({ activity_id: id, user_id: this.user.id, text: text.slice(0, 500) });
  },
  async leaderboard({ since, sport = null, scope = "all", metric = "km", ids = null }) {
    let only = ids;
    scope === "friends" && (only = [...(await this.following()), this.user.id]);
    const { data, error } = await this.sb.rpc("leaderboard", {
      since: new Date(since).toISOString(),
      sp: sport,
      only_city: scope === "city" && this.me ? this.me.city : null,
      only_ids: only,
      metric,
    });
    if (error) throw error;
    return data || [];
  },
  async myClubs() {
    const { data } = await this.sb.from("club_members").select("clubs(*)").eq("user_id", this.user.id);
    return (data || []).map((x) => x.clubs).filter(Boolean);
  },
  async createClub(name, goal, extra = {}) {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase(),
      base = {
        name,
        goal_km: +goal || 500,
        invite_code: code,
        created_by: this.user.id,
        description: extra.description || null,
      };
    let { data, error } = await this.sb
      .from("clubs")
      .insert({
        ...base,
        sport: extra.sport || null,
        color: extra.color || null,
        icon: extra.icon || null,
        kind: extra.kind || null,
        city: extra.city || null,
      })
      .select()
      .single();
    if (
      (error &&
        /column|schema cache/i.test(error.message || "") &&
        ({ data, error } = await this.sb.from("clubs").insert(base).select().single()),
      error)
    )
      throw error;
    return (
      await this.sb.from("club_members").insert({ club_id: data.id, user_id: this.user.id, role: "admin" }),
      data
    );
  },
  async joinClub(code) {
    const { data } = await this.sb.rpc("join_club", { code: code.trim().toUpperCase() });
    if (!data) throw new Error("C\xF3digo n\xE3o encontrado");
    return data;
  },
  async club(id) {
    const { data: c } = await this.sb.from("clubs").select("*").eq("id", id).single(),
      { data: m } = await this.sb.from("club_members").select("user_id").eq("club_id", id),
      ids = (m || []).map((x) => x.user_id),
      since = new Date();
    (since.setDate(1), since.setHours(0, 0, 0, 0));
    const board = ids.length ? await this.leaderboard({ since, ids }) : [];
    return { c, members: ids.length, board, total: board.reduce((s, x) => s + Number(x.value), 0) };
  },
  async clubFull(id) {
    const { data: c, error } = await this.sb.from("clubs").select("*").eq("id", id).single();
    if (error) throw error;
    const { data: m } = await this.sb
        .from("club_members")
        .select("user_id, role, profiles(*)")
        .eq("club_id", id),
      mem = m || [],
      ids = mem.map((x) => x.user_id),
      month = new Date();
    (month.setDate(1), month.setHours(0, 0, 0, 0));
    const week = new Date(Game.weekStart(Date.now())),
      [board, wboard, acts] = ids.length
        ? await Promise.all([
            this.leaderboard({ since: month, ids }),
            this.leaderboard({ since: week, ids }),
            this.acts(
              this.sb
                .from("activities")
                .select("*")
                .in("user_id", ids)
                .or("flagged.is.null,flagged.eq.false")
                .order("start", { ascending: !1 })
                .limit(20),
            ),
          ])
        : [[], [], []],
      km = {};
    return (
      board.forEach((x) => (km[x.user_id] = Number(x.value))),
      {
        c,
        members: mem.map((x) => ({ ...x, km: km[x.user_id] || 0 })).sort((a, b) => b.km - a.km),
        board,
        wboard,
        acts,
        total: board.reduce((s, x) => s + Number(x.value), 0),
        admin: c.created_by === this.user.id,
      }
    );
  },
  async clubUpdate(id, f) {
    let { error } = await this.sb.from("clubs").update(f).eq("id", id);
    if (error && /column|schema cache/i.test(error.message || "")) {
      const b = { ...f };
      (["sport", "color", "icon", "kind", "city"].forEach((k) => delete b[k]),
        ({ error } = await this.sb.from("clubs").update(b).eq("id", id)));
    }
    if (error) throw error;
  },
  async clubLeave(id) {
    const { error } = await this.sb
      .from("club_members")
      .delete()
      .eq("club_id", id)
      .eq("user_id", this.user.id);
    if (error) throw error;
  },
  async followCounts(id) {
    const [a, b] = await Promise.all([
      this.sb.from("follows").select("*", { count: "exact", head: !0 }).eq("following", id),
      this.sb.from("follows").select("*", { count: "exact", head: !0 }).eq("follower", id),
    ]);
    let friends = 0;
    try {
      const [x, y] = await Promise.all([
          this.sb.from("follows").select("following").eq("follower", id),
          this.sb.from("follows").select("follower").eq("following", id),
        ]),
        Y = new Set((y.data || []).map((r) => r.follower));
      friends = (x.data || []).filter((r) => Y.has(r.following)).length;
    } catch {}
    return { followers: a.count || 0, following: b.count || 0, friends };
  },
  async storyRow() {
    const ids = await this.following();
    if (!ids.length) return [];
    const list = await this.acts(
        this.sb
          .from("activities")
          .select("id,user_id,sport,start,distance,duration")
          .in("user_id", ids)
          .gte("start", new Date(Date.now() - 3 * 864e5).toISOString())
          .order("start", { ascending: !1 })
          .limit(60),
      ),
      seen = new Set();
    return list.filter((a) => (seen.has(a.user_id) ? !1 : seen.add(a.user_id)));
  },
  async profilesMap(ids) {
    if (((ids = [...new Set(ids.filter(Boolean))]), !ids.length)) return {};
    const { data } = await this.sb.from("profiles").select("*").in("id", ids),
      M = {};
    return ((data || []).forEach((p) => (M[p.id] = p)), M);
  },
  async torchTick() {
    if (!(this._ttAt && Date.now() - this._ttAt < 3e4)) {
      this._ttAt = Date.now();
      try {
        await this.sb.rpc("torch_tick");
      } catch {}
    }
  },
  async torchReady(tid, aid) {
    const { data, error } = await this.sb.rpc("torch_ready", { tid, aid });
    if (error) throw error;
    return ((this._th = null), data);
  },
  async torchHolding(force) {
    if (!force && this._th && Date.now() - this._th.t < 6e4) return this._th.list;
    await this.torchTick();
    const { data } = await this.sb
        .from("torches")
        .select("*")
        .eq("holder", this.user.id)
        .gt("deadline", new Date().toISOString())
        .order("deadline"),
      list = data || [],
      pm = await this.profilesMap(list.map((t) => t.created_by));
    return (list.forEach((t) => (t.creator = pm[t.created_by])), (this._th = { t: Date.now(), list }), list);
  },
  async torchList() {
    const me = this.user.id;
    await this.torchTick();
    const [{ data: legs }, { data: hold }] = await Promise.all([
        this.sb.from("torch_legs").select("torch_id").eq("user_id", me).limit(300),
        this.sb.from("torches").select("id").eq("holder", me).limit(50),
      ]),
      ids = [...new Set([...(legs || []).map((x) => x.torch_id), ...(hold || []).map((x) => x.id)])];
    if (!ids.length) return [];
    const { data } = await this.sb
        .from("torches")
        .select("*")
        .in("id", ids)
        .order("passed_at", { ascending: !1 }),
      list = data || [],
      pm = await this.profilesMap(list.flatMap((t) => [t.holder, t.created_by]));
    return (
      list.forEach((t) => {
        ((t.holderP = pm[t.holder]), (t.creator = pm[t.created_by]));
      }),
      list
    );
  },
  async torchDetail(id) {
    await this.torchTick();
    const [{ data: t }, { data: legs }] = await Promise.all([
      this.sb.from("torches").select("*").eq("id", id).maybeSingle(),
      this.sb.from("torch_legs").select("*").eq("torch_id", id).order("created_at"),
    ]);
    if (!t) return null;
    const pm = await this.profilesMap([t.holder, t.created_by, ...(legs || []).map((l) => l.user_id)]);
    if (
      ((t.holderP = pm[t.holder]),
      (t.creator = pm[t.created_by]),
      (legs || []).forEach((l) => (l.p = pm[l.user_id])),
      t.returned_from)
    )
      try {
        t.returnedP = (await this.profilesMap([t.returned_from]))[t.returned_from];
      } catch {}
    return { t, legs: legs || [] };
  },
  async torchLight(aid, to) {
    const { data, error } = await this.sb.rpc("torch_light", { aid, to_user: to });
    if (error) throw error;
    return ((this._th = null), data);
  },
  async torchPass(tid, aid, to) {
    const { error } = await this.sb.rpc("torch_pass", { tid, aid: aid || null, to_user: to });
    if (error) throw error;
    this._th = null;
  },
  async followers() {
    const { data } = await this.sb.from("follows").select("follower").eq("following", this.user.id);
    return (data || []).map((x) => x.follower);
  },
  async friends() {
    const [a, b] = await Promise.all([this.following(), this.followers()]),
      B = new Set(b);
    return ((this._friends = new Set(a.filter((x) => B.has(x)))), [...this._friends]);
  },
  async friendState(id) {
    const [a, b] = await Promise.all([
        this.sb
          .from("follows")
          .select("follower", { count: "exact", head: !0 })
          .eq("follower", this.user.id)
          .eq("following", id),
        this.sb
          .from("follows")
          .select("follower", { count: "exact", head: !0 })
          .eq("follower", id)
          .eq("following", this.user.id),
      ]),
      iF = (a.count || 0) > 0,
      they = (b.count || 0) > 0;
    return { iFollow: iF, followsMe: they, friends: iF && they };
  },
  async followList(id, which) {
    if (which === "friends") {
      const [x, y] = await Promise.all([this.followList(id, "following"), this.followList(id, "followers")]),
        Y = new Set(y.map((p) => p.id));
      return x.filter((p) => Y.has(p.id));
    }
    const col = which === "followers" ? "follower" : "following",
      by = which === "followers" ? "following" : "follower",
      { data, error } = await this.sb
        .from("follows")
        .select(`${col}, created_at, p:profiles!follows_${col}_fkey(*)`)
        .eq(by, id)
        .order("created_at", { ascending: !1 })
        .limit(200);
    if (error) throw error;
    return (data || []).map((x) => x.p).filter(Boolean);
  },
  async notifications() {
    const me = this.user.id,
      out = [];
    await this.torchTick();
    const safe = (p) => p.then((r) => r).catch(() => ({ data: [] })),
      { data: mine } = await this.sb
        .from("activities")
        .select("id,title,sport")
        .eq("user_id", me)
        .order("start", { ascending: !1 })
        .limit(60),
      ids = (mine || []).map((a) => a.id),
      title = {};
    (mine || []).forEach((a) => (title[a.id] = a.title));
    const [fol, likes, cms, chal, zon] = await Promise.all([
      safe(
        this.sb
          .from("follows")
          .select("follower, created_at, p:profiles!follows_follower_fkey(*)")
          .eq("following", me)
          .order("created_at", { ascending: !1 })
          .limit(30),
      ),
      ids.length
        ? this.sb
            .from("likes")
            .select("activity_id, user_id, created_at, profiles(*)")
            .in("activity_id", ids)
            .neq("user_id", me)
            .limit(60)
            .then((r) =>
              r.error
                ? this.sb
                    .from("likes")
                    .select("activity_id, user_id, profiles(*)")
                    .in("activity_id", ids)
                    .neq("user_id", me)
                    .limit(60)
                : r,
            )
            .catch(() => ({ data: [] }))
        : { data: [] },
      ids.length
        ? safe(
            this.sb
              .from("comments")
              .select("activity_id, user_id, text, created_at, profiles(*)")
              .in("activity_id", ids)
              .neq("user_id", me)
              .order("created_at", { ascending: !1 })
              .limit(40),
          )
        : { data: [] },
      safe(
        this.sb
          .from("challenges")
          .select(
            "id, status, sport, days, created_at, starts_at, from_user, to_user, a:profiles!challenges_from_user_fkey(*), b:profiles!challenges_to_user_fkey(*)",
          )
          .or(`to_user.eq.${me},and(from_user.eq.${me},status.eq.active)`)
          .order("created_at", { ascending: !1 })
          .limit(20),
      ),
      safe(
        this.sb
          .from("zones")
          .select("id, area, owner, owner_name, captured_at")
          .eq("prev_owner", me)
          .neq("owner", me)
          .order("captured_at", { ascending: !1 })
          .limit(20),
      ),
    ]);
    ((fol.data || []).forEach((x) => x.p && out.push({ k: "follow", t: Date.parse(x.created_at), u: x.p })),
      (likes.data || []).forEach(
        (x) =>
          x.profiles &&
          out.push({
            k: "like",
            t: x.created_at ? Date.parse(x.created_at) : 0,
            u: x.profiles,
            act: x.activity_id,
            title: title[x.activity_id],
          }),
      ),
      (cms.data || []).forEach(
        (x) =>
          x.profiles &&
          out.push({
            k: "comment",
            t: Date.parse(x.created_at),
            u: x.profiles,
            act: x.activity_id,
            text: x.text,
            title: title[x.activity_id],
          }),
      ),
      (chal.data || []).forEach((x) => {
        x.to_user === me && x.a
          ? out.push({
              k: x.status === "pending" ? "chal" : "chalOn",
              t: Date.parse(x.status === "pending" ? x.created_at : x.starts_at || x.created_at),
              u: x.a,
              id: x.id,
              status: x.status,
            })
          : x.from_user === me &&
            x.b &&
            x.status === "active" &&
            out.push({ k: "chalOk", t: Date.parse(x.starts_at || x.created_at), u: x.b, id: x.id });
      }),
      (zon.data || []).forEach((x) =>
        out.push({
          k: "zone",
          t: Date.parse(x.captured_at),
          u: { id: x.owner, name: x.owner_name || "Algu\xE9m" },
          area: x.area,
        }),
      ));
    try {
      const { data: tl } = await this.sb
          .from("torch_legs")
          .select("torch_id, created_at, user_id")
          .eq("passed_to", me)
          .order("created_at", { ascending: !1 })
          .limit(20),
        pm = await this.profilesMap((tl || []).map((x) => x.user_id));
      (tl || []).forEach((x) =>
        out.push({
          k: "torch",
          t: Date.parse(x.created_at),
          u: pm[x.user_id] || { id: x.user_id, name: "Um amigo" },
          id: x.torch_id,
        }),
      );
    } catch {}
    try {
      const { data: tb } = await this.sb
          .from("torches")
          .select("id, passed_at, returned_from, last_event")
          .eq("holder", me)
          .eq("last_event", "return")
          .limit(10),
        pm = await this.profilesMap((tb || []).map((x) => x.returned_from));
      (tb || []).forEach((x) =>
        out.push({
          k: "torchBack",
          t: Date.parse(x.passed_at),
          u: pm[x.returned_from] || { id: x.returned_from, name: "Seu amigo" },
          id: x.id,
        }),
      );
    } catch {}
    return (out.sort((a, b) => b.t - a.t), out.slice(0, 60));
  },
  seenKey() {
    return "justgo_notif_seen_" + (this.user ? this.user.id : "");
  },
  unreadOf(list) {
    let seen = 0;
    try {
      seen = +localStorage.getItem(this.seenKey()) || 0;
    } catch {}
    return list.filter((n) => n.t > seen).length;
  },
  markSeen() {
    try {
      localStorage.setItem(this.seenKey(), String(Date.now()));
    } catch {}
    ((this.unread = 0), UI.bellBadge && UI.bellBadge());
  },
  async refreshNotifs(force) {
    if (!this.loggedIn() || (!force && this._nAt && Date.now() - this._nAt < 6e4)) return this._notifs || [];
    this._nAt = Date.now();
    try {
      ((this._notifs = await this.notifications()),
        (this.unread = this.unreadOf(this._notifs)),
        UI.bellBadge && UI.bellBadge());
    } catch (e) {
      console.error(e);
    }
    return this._notifs || [];
  },
  async challengeDetail(id) {
    const { data: c, error } = await this.sb
      .from("challenges")
      .select("*, a:profiles!challenges_from_user_fkey(*), b:profiles!challenges_to_user_fkey(*)")
      .eq("id", id)
      .single();
    if (error) throw error;
    let acts = [];
    if (c.status === "active" && c.starts_at) {
      let q = this.sb
        .from("activities")
        .select("id,user_id,sport,start,distance,duration,title,route,flagged")
        .in("user_id", [c.from_user, c.to_user])
        .gte("start", c.starts_at)
        .lte("start", c.ends_at)
        .eq("flagged", !1)
        .order("start", { ascending: !1 });
      (c.sport && (q = q.eq("sport", c.sport)), (acts = (await q).data || []));
    }
    return { c, acts };
  },
  async challenges() {
    const { data } = await this.sb
        .from("challenges")
        .select("*, a:profiles!challenges_from_user_fkey(*), b:profiles!challenges_to_user_fkey(*)")
        .or(`from_user.eq.${this.user.id},to_user.eq.${this.user.id}`)
        .order("created_at", { ascending: !1 })
        .limit(20),
      list = data || [];
    return (
      await Promise.all(
        list
          .filter((c) => c.status === "active" && c.starts_at)
          .map(async (c) => {
            let q = this.sb
              .from("activities")
              .select("user_id,distance")
              .in("user_id", [c.from_user, c.to_user])
              .gte("start", c.starts_at)
              .lte("start", c.ends_at)
              .eq("flagged", !1);
            c.sport && (q = q.eq("sport", c.sport));
            const { data: data2 } = await q;
            ((c.scores = {}),
              (data2 || []).forEach(
                (x) => (c.scores[x.user_id] = (c.scores[x.user_id] || 0) + x.distance / 1e3),
              ),
              (c.over = Date.now() > new Date(c.ends_at).getTime()));
          }),
      ),
      list
    );
  },
  async challenge(toId, sport, days) {
    await this.sb
      .from("challenges")
      .insert({ from_user: this.user.id, to_user: toId, sport, days: +days, status: "pending" });
  },
  async answerChallenge(id, ok) {
    const now = new Date(),
      end = new Date(),
      { data: c } = await this.sb.from("challenges").select("days").eq("id", id).single();
    (end.setDate(end.getDate() + (c ? c.days : 7)),
      await this.sb
        .from("challenges")
        .update(
          ok
            ? { status: "active", starts_at: now.toISOString(), ends_at: end.toISOString() }
            : { status: "declined" },
        )
        .eq("id", id));
  },
  async zonesNear(lat, lng, km) {
    const dl = km / 110.574,
      dg = km / (111.32 * Math.cos((lat * Math.PI) / 180)),
      { data, error } = await this.sb
        .from("zones")
        .select("id,owner,owner_name,poly,area,lat,lng,captured_at,prev_owner_name,steals")
        .gte("lat", lat - dl)
        .lte("lat", lat + dl)
        .gte("lng", lng - dg)
        .lte("lng", lng + dg)
        .order("area", { ascending: !1 })
        .limit(500);
    if (error) throw error;
    return data || [];
  },
  async addZone(z, name) {
    const { data, error } = await this.sb
      .from("zones")
      .insert({ ...z, owner: this.user.id, owner_name: name })
      .select()
      .single();
    return error
      ? (console.error(error), (this.zoneErr = error.message || String(error)), null)
      : ((this.zoneErr = null), data);
  },
  async stealZone(id, name) {
    const { data, error } = await this.sb.rpc("steal_zone", { zid: id, uname: name });
    return (error && console.error(error), error ? null : data);
  },
  async activateShield() {
    const { data, error } = await this.sb.rpc("activate_shield");
    if (error) throw error;
    return data;
  },
  async territoryOwners(hexes) {
    const out = {};
    for (let i = 0; i < hexes.length; i += 300) {
      const { data } = await this.sb
        .from("territory_owners")
        .select("*")
        .in("hex", hexes.slice(i, i + 300));
      (data || []).forEach((r) => (out[r.hex] = r));
    }
    return out;
  },
  async liveStart(sport) {
    const { data, error } = await this.sb
      .from("live_sessions")
      .insert({ user_id: this.user.id, name: Store.data.profile.name, sport, points: [], active: !0 })
      .select("id")
      .single();
    if (error) throw error;
    return (
      (this.liveId = data.id),
      `${location.origin}${location.pathname.replace(/[^/]*$/, "")}live.html?id=${data.id}`
    );
  },
  async liveUpdate(tr) {
    if (!this.liveId) return;
    const pts = tr.points
        .filter((_, i) => i % 3 === 0)
        .slice(-400)
        .map((p) => [p[0], p[1]]),
      last = tr.points[tr.points.length - 1];
    (last && pts.push([last[0], last[1]]),
      await this.sb
        .from("live_sessions")
        .update({
          points: pts,
          distance: Math.round(tr.distance),
          moving: Math.round(tr.moving / 1e3),
          updated_at: new Date().toISOString(),
        })
        .eq("id", this.liveId));
  },
  async liveStop() {
    this.liveId &&
      (await this.sb.from("live_sessions").update({ active: !1 }).eq("id", this.liveId),
      (this.liveId = null));
  },
};
window.Cloud = Cloud;
