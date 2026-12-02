"use strict";

// Only the project URL and publishable key enter the browser bundle.
const quadCloud = (() => {
  const config = window.QUAD_CONFIG;
  const localDemo =
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
    new URLSearchParams(location.search).has("demo");
  if (!config || localDemo) return null;

  const callbackError = [location.search.slice(1), location.hash.slice(1)]
    .some((value) => new URLSearchParams(value).has("error"));
  const client = supabase.createClient(config.url, config.key);
  const photos = client.storage.from("quad-photos");
  const imageCache = new Map();
  let pageOffset = 0,
    timelineKey = "",
    preview,
    subscribedUser,
    channels = [],
    changed,
    identityChanged;
  let refreshTimer;
  const unwrap = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  async function previewState() {
    if (!preview) {
      const r = await fetch("/preview.json");
      if (!r.ok) throw Error("Could not load the campus preview.");
      preview = await r.json();
    }
    return preview;
  }

  async function subscribe(userId) {
    if (subscribedUser === userId) return;
    subscribedUser = userId;
    const old = channels;
    channels = [];
    await Promise.all(old.map((c) => client.removeChannel(c)));
    if (!userId || userId !== subscribedUser) return;
    await client.realtime.setAuth();
    if (userId !== subscribedUser) return;
    function notify() {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => changed?.(), 180);
    }
    for (const topic of ["quad:feed", "quad:user:" + userId]) {
      const channel = client
        .channel(topic, { config: { private: true } })
        .on("broadcast", { event: "changed" }, notify)
        .subscribe((status) => {
          if (status === "SUBSCRIBED") notify();
        });
      channels.push(channel);
    }
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY")
      setTimeout(
        () => window.dispatchEvent(new Event("quad-password-recovery")),
        0,
      );
    if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
      setTimeout(() => identityChanged?.(session?.user.id || null), 0);
    }
  });

  function friendlyProfileError(error) {
    if (error.code === "23505")
      return Error("That username is already taken. Choose another.");
    return error;
  }

  async function claim(handle, course, year) {
    const { error } = await client
      .from("quad_profiles")
      .insert({ handle: handle.trim().toLowerCase(), major: course, study_year: year });
    if (error) throw friendlyProfileError(error);
  }

  async function load(viewKind, viewKey) {
    const key = JSON.stringify([viewKind, viewKey]);
    if (timelineKey !== key) {
      timelineKey = key;
      pageOffset = 0;
    }
    const params = { view_kind: viewKind, view_key: viewKey, page_offset: pageOffset };
    const { session } = unwrap(await client.auth.getSession());
    if (!session) {
      imageCache.clear();
      await subscribe(null);
      return previewState();
    }
    const uid = session.user.id;
    const readTimeline = async () => unwrap(await client.rpc("quad_timeline", params));
    let snapshot = await readTimeline();
    if (!snapshot) {
      const metadata = session.user.user_metadata;
      if (/^[a-z0-9_]{3,30}$/.test(metadata.quad_handle || "") && metadata.quad_course && metadata.quad_year) {
        try {
          await claim(metadata.quad_handle);
        } catch (error) {
          if (!error.message.includes("already taken")) throw error;
        }
        snapshot = await readTimeline();
      }
      if (!snapshot)
        return { ...(await previewState()), needsProfile: true, identity: uid };
    }
    if (["recommended","newest","following"].includes(viewKind)) {
      snapshot.highlights = unwrap(await client.from("quad_highlights")
        .select("id,uid,created,expires,audience,author:quad_profiles(name,handle,avatar_path)")
        .order("id", { ascending: false }).limit(100));
    }
    if (viewKind === "profile" && Number(viewKey) !== snapshot.me) {
      snapshot.closeFriend = !!unwrap(await client.from("quad_close_friends").select("target")
        .eq("uid",snapshot.me).eq("target",Number(viewKey)).maybeSingle());
    }
    const paths = [
      ...new Set([...snapshot.posts.map((p) => p.image_path), ...(snapshot.highlights || []).map(h => h.author?.avatar_path), ...snapshot.people.flatMap(p => [p.avatar_path,p.banner_path])].filter(Boolean)),
    ];
    const missing = paths.filter(
      (path) =>
        !imageCache.has(path) || imageCache.get(path).until < Date.now(),
    );
    if (missing.length) {
      const signed = unwrap(await photos.createSignedUrls(missing, 3600));
      for (const file of signed)
        if (file.signedUrl)
          imageCache.set(file.path, {
            url: file.signedUrl,
            until: Date.now() + 3300000,
          });
    }
    for (const post of snapshot.posts)
      post.image = imageCache.get(post.image_path)?.url || "";
    for (const person of snapshot.people) {
      person.avatarUrl = imageCache.get(person.avatar_path)?.url;
      person.bannerUrl = imageCache.get(person.banner_path)?.url;
    }
    for (const h of snapshot.highlights || []) {
      if (h.author) h.author.avatarUrl = imageCache.get(h.author.avatar_path)?.url;
    }
    snapshot.identity = uid;
    snapshot.pageOffset = params.page_offset;
    snapshot.timelineKey = key;
    await subscribe(uid);
    return snapshot;
  }

  async function registrationDetails(email) {
    return unwrap(await client.rpc("quad_registration_details", { candidate_email: email.trim() }));
  }

  async function signup({ email, password, handle, course, year }) {
    if (!course.trim() || !year) throw Error("Enter your course and select your year level.");
    const { allowed } = await registrationDetails(email);
    if (!allowed) throw Error("Use a recognized STI campus email to register.");
    const data = unwrap(
      await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: location.origin + "/",
          data: {
            quad_handle: handle.toLowerCase().trim(),
            quad_course: course.trim(),
            quad_year: year,
          },
        },
      }),
    );
    return !data.session;
  }
  async function login({ email, password }) {
    unwrap(
      await client.auth.signInWithPassword({ email: email.trim(), password }),
    );
  }
  async function logout() {
    unwrap(await client.auth.signOut({ scope: "local" }));
    imageCache.clear();
    pageOffset = 0;
    timelineKey = "";
    await subscribe(null);
  }
  async function publish(d, identity) {
    let path = "";
    if (d.image) {
      const blob = await (await fetch(d.image)).blob();
      const ext = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      }[blob.type];
      if (!ext || blob.size > 5000000)
        throw Error("Choose a JPG, PNG, or WebP under 5 MB.");
      path = identity + "/" + crypto.randomUUID() + "." + ext;
      unwrap(
        await photos.upload(path, blob, {
          upsert: false,
          contentType: blob.type,
        }),
      );
    }
    const result = await client
      .from("quad_posts")
      .insert({ body: d.body.trim(), circle: d.circle, image_path: path });
    // A committed post protects its image from removal under the Storage policy.
    if (result.error && path) await photos.remove([path]);
    unwrap(result);
  }
  async function saveProfile(d, state) {
    const fields = { major: d.course.trim(), study_year: d.year, bio: d.bio };
    const previous = state.people.find(p => p.id === state.me);
    const added = [], replaced = [];
    try {
      for (const kind of ["avatar", "banner"]) {
        const file = d[kind];
        if (!file?.name) continue;
        const ext = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type];
        if (!ext || !file.size || file.size > 5000000)
          throw Error("Choose a JPG, PNG or WebP up to 5 MB.");
        const path = state.identity + "/profile/" + crypto.randomUUID() + "." + ext;
        unwrap(await photos.upload(path, file, { contentType: file.type }));
        added.push(path);
        const column = kind + "_path";
        fields[column] = path;
        if (previous[column]) replaced.push(previous[column]);
      }
      let change = client.from("quad_profiles").update(fields).eq("id", state.me);
      for (const col of ["avatar_path", "banner_path"]) {
        if (col in fields) change = change.eq(col, previous[col] || "");
      }
      if (!unwrap(await change.select("id")).length)
        throw Error("Your profile changed on another device. Reopen it and try again.");
    } catch (error) {
      if (added.length) await photos.remove(added);
      throw error;
    }
    if (replaced.length) await photos.remove(replaced);
  }
  async function storyPhoto(file) {
    if (!file?.name) return null;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5000000)
      throw Error("Choose a JPG, PNG or WebP up to 5 MB.");
    const image = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas");
      for (const size of [1200,900,600,400]) {
        const scale = Math.min(1,size/Math.max(image.width,image.height));
        canvas.width = Math.max(1,Math.round(image.width*scale));
        canvas.height = Math.max(1,Math.round(image.height*scale));
        canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
        const bytes = await (await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.78))).arrayBuffer();
        if (bytes.byteLength <= 245760)
          return "\\x" + Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,"0")).join("");
      }
      throw Error("Choose a smaller image.");
    } finally { image.close(); }
  }
  async function readHighlight(id) {
    const item = unwrap(await client.from("quad_highlights").select("body,photo").eq("id",id).maybeSingle());
    if (!item) throw Error("This highlight is no longer available.");
    if (item.photo) {
      const bytes = Uint8Array.from(item.photo.slice(2).match(/../g), h=>parseInt(h,16));
      const image = await new Promise((resolve,reject)=>{
        const reader = new FileReader();
        reader.onload = ()=>resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(new Blob([bytes],{type:"image/jpeg"}));
      });
      return {body:item.body,image};
    }
    return {body:item.body};
  }
  async function toggle(table, values, enabled) {
    if (!enabled) {
      unwrap(await client.from(table).delete().match(values));
      return;
    }
    const { error } = await client.from(table).insert(values);
    if (error && error.code !== "23505") throw error;
  }
  async function action(d, state) {
    if (d.action === "logout") return logout();
    if (!state.identity || !state.me)
      throw Error("Sign in with your verified student account first.");
    switch (d.action) {
      case "post":
        return publish(d, state.identity);
      case "profile":
        return saveProfile(d, state);
      case "new-highlight":
        return unwrap(await client.from("quad_highlights").insert({
          body:d.body.trim(),photo:await storyPhoto(d.photo),hours:Number(d.hours),audience:d.audience
        }));
      case "friend":
        if (d.active) return unwrap(await client.from("quad_close_friends").insert({target:d.target}));
        return unwrap(await client.from("quad_close_friends").delete().eq("uid",state.me).eq("target",d.target));
      case "manage-item": {
        const path = unwrap(await client.rpc("quad_manage_item",{kind:d.kind,item_id:d.id,operation:d.operation}));
        if (path) await photos.remove([path]);
        return;
      }
      case "reply":
        return unwrap(
          await client
            .from("quad_replies")
            .insert({ pid: d.pid, body: d.body }),
        );
      case "message":
        return unwrap(
          await client
            .from("quad_messages")
            .insert({ recipient: d.target, body: d.body }),
        );
      case "read":
        return unwrap(
          await client
            .from("quad_messages")
            .update({ seen: true })
            .eq("recipient", state.me)
            .eq("sender", d.target)
            .eq("seen", false),
        );
      case "like":
      case "save":
      case "repost":
        return toggle(
          "quad_reactions",
          { pid: d.pid, kind: d.action },
          d.active,
        );
      case "follow":
        return toggle("quad_follows", { target: d.target }, d.active);
      default:
        throw Error("Unknown action.");
    }
  }
  return {
    readHighlight,
    archived: async () => unwrap(await client.rpc("quad_archive_items")),
    callbackError,
    load,
    previewState,
    registrationDetails,
    signup,
    login,
    logout,
    claim,
    action,
    async resendVerification(email) {
      unwrap(await client.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: location.origin + "/" },
      }));
    },
    watch(onChange, onIdentity) {
      changed = onChange;
      identityChanged = onIdentity;
    },
    firstPage() {
      pageOffset = 0;
    },
    page(direction) {
      pageOffset = Math.max(0, pageOffset + direction * 50);
    },
    async reset(email) {
      unwrap(
        await client.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + "/",
        }),
      );
    },
    async setPassword(password) {
      unwrap(await client.auth.updateUser({ password }));
    },
  };
})();
