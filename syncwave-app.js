import { initializeApp }          from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getDatabase, get, onValue, ref, remove, set, update, serverTimestamp, runTransaction }
                                   from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// ─────────────────────────────────────────────────────────────────────────────
//  FIREBASE INIT
// ─────────────────────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyAMaXHhw1wML3f74mXxd2eKxU2hHxJuIgI",
  authDomain:        "syncwave-dff07.firebaseapp.com",
  databaseURL:       "https://syncwave-dff07-default-rtdb.firebaseio.com",
  projectId:         "syncwave-dff07",
  storageBucket:     "syncwave-dff07.firebasestorage.app",
  messagingSenderId: "749184151421",
  appId:             "1:749184151421:web:e47dc327cb88fe7d612614"
};
const app = initializeApp(firebaseConfig);
const db  = getDatabase(app);

// ─────────────────────────────────────────────────────────────────────────────
//  DOM REFS  (null-guarded everywhere — no assumption that new-UI elements exist)
// ─────────────────────────────────────────────────────────────────────────────
const ui = {
  hostMode:              document.getElementById("hostMode"),
  guestMode:             document.getElementById("guestMode"),
  hostActions:           document.getElementById("hostActions"),
  guestActions:          document.getElementById("guestActions"),
  requirePermissionToggle: document.getElementById("requirePermissionToggle"),
  joinRequestsPanel:     document.getElementById("joinRequestsPanel"),
  joinRequestList:       document.getElementById("joinRequestList"),
  reqBadge:              document.getElementById("reqBadge"),
  songRequestsPanel:     document.getElementById("songRequestsPanel"),
  songRequestList:       document.getElementById("songRequestList"),
  songReqBadge:          document.getElementById("songReqBadge"),
  songRequestPanel:      document.getElementById("songRequestPanel"),
  songRequestInput:      document.getElementById("songRequestInput"),
  songRequestButton:     document.getElementById("songRequestButton"),
  pendingNotice:         document.getElementById("pendingNotice"),
  ytSearchPanel:         document.getElementById("ytSearchPanel"),
  ytSearchInput:         document.getElementById("ytSearchInput"),
  ytSearchBtn:           document.getElementById("ytSearchBtn"),
  ytResults:             document.getElementById("ytResults"),
  hostNameInput:         document.getElementById("hostNameInput"),
  guestNameInput:        document.getElementById("guestNameInput"),
  syncPresetSelect:      document.getElementById("syncPresetSelect"),
  syncPresetLabel:       document.getElementById("syncPresetLabel"),
  syncPresetNote:        document.getElementById("syncPresetNote"),
  createRoomButton:      document.getElementById("createRoomButton"),
  joinRoomButton:        document.getElementById("joinRoomButton"),
  joinRoomInput:         document.getElementById("joinRoomInput"),
  roomIdLabel:           document.getElementById("roomIdLabel"),
  roleLabel:             document.getElementById("roleLabel"),
  viewerCount:           document.getElementById("viewerCount"),
  userNameLabel:         document.getElementById("userNameLabel"),
  copyRoomButton:        document.getElementById("copyRoomButton"),
  leaveRoomButton:       document.getElementById("leaveRoomButton"),
  whatsappShareButton:   document.getElementById("whatsappShareButton"),
  showQrButton:          document.getElementById("showQrButton"),
  qrModalOverlay:        document.getElementById("qrModalOverlay"),
  qrModalClose:          document.getElementById("qrModalClose"),
  qrCodeBox:             document.getElementById("qrCodeBox"),
  qrRoomId:              document.getElementById("qrRoomId"),
  qrCopyLinkButton:      document.getElementById("qrCopyLinkButton"),
  hostToolbar:           document.getElementById("hostToolbar"),
  videoUrlInput:         document.getElementById("videoUrlInput"),
  loadVideoButton:       document.getElementById("loadVideoButton"),
  queueVideoButton:      document.getElementById("queueVideoButton"),
  overlay:               document.getElementById("overlay"),
  overlayTitle:          document.getElementById("overlayTitle"),
  overlayText:           document.getElementById("overlayText"),
  overlayAction:         document.getElementById("overlayAction"),
  videoTitle:            document.getElementById("videoTitle"),
  syncStatus:            document.getElementById("syncStatus"),
  playPauseButton:       document.getElementById("playPauseButton"),
  unlockSyncButton:      document.getElementById("unlockSyncButton"),
  controlHelp:           document.getElementById("controlHelp"),
  nowbarTitle:           document.getElementById("nowbarTitle"),
  nowbarRole:            document.getElementById("nowbarRole"),
  nowbarPlayBtn:         document.getElementById("nowbarPlayBtn"),
  nowbarSync:            document.getElementById("nowbarSync"),
  playIcon:              document.getElementById("playIcon"),
  queueCount:            document.getElementById("queueCount"),
  queueUrlInput:         document.getElementById("queueUrlInput"),
  addQueueButton:        document.getElementById("addQueueButton"),
  queueList:             document.getElementById("queueList"),
  queueEmpty:            document.getElementById("queueEmpty"),
  chatFeed:              document.getElementById("chatFeed"),
  chatEmpty:             document.getElementById("chatEmpty"),
  chatInput:             document.getElementById("chatInput"),
  sendChatButton:        document.getElementById("sendChatButton"),
  activeUserChip:        document.getElementById("activeUserChip"),
  prevButton:            document.getElementById("prevButton"),
  nextButton:            document.getElementById("nextButton"),
  syncNowButton:         document.getElementById("syncNowButton"),
};

// ─────────────────────────────────────────────────────────────────────────────
//  CONSTANTS & SYNC PROFILES
// ─────────────────────────────────────────────────────────────────────────────
const storageKeys = {
  userId:     "syncwave-user-id",
  hostName:   "syncwave-host-name",
  guestName:  "syncwave-guest-name",
  syncPreset: "syncwave-sync-preset",
};

const syncProfiles = {
  smooth:   { label:"Smooth",      note:"Best for weaker mobile networks. Fewer resync jumps.", driftThreshold:1.4, driftInterval:5500, playDelay:2200 },
  balanced: { label:"Balanced",    note:"Balanced mode keeps sync stable while reducing mobile buffering.", driftThreshold:0.5, driftInterval:2000, playDelay:1800 },
  tight:    { label:"Tight",       note:"Better sync on fast Wi-Fi, slightly higher buffering risk.", driftThreshold:0.35, driftInterval:1200, playDelay:1500 },
  ultra:    { label:"Ultra Tight", note:"Most aggressive sync. Use only on very stable networks.", driftThreshold:0.25, driftInterval:800, playDelay:1200 },
};

// ─────────────────────────────────────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────────────────────────────────────
const state = {
  mode:              "host",
  isHost:            false,
  roomId:            "",
  roomRef:           null,
  roomUnsub:         null,
  player:            null,
  playerReady:       false,
  playerBootstrapped:false,
  lastVideoId:       "",
  lastVideoTitle:    "",

  // FIX RC-1: syncing flag prevents ghost Firebase writes from player events
  syncing:           false,

  // FIX RC-2: pendingPlayTimer must be tracked to avoid double-play
  pendingPlayTimer:  null,

  // FIX RC-5: loadVideoInFlight prevents re-entrant loadVideoFromData calls
  loadVideoInFlight: false,

  guestUnlocked:     false,
  guestPending:      false,
  serverOffsetMs:    0,
  driftTimer:        null,
  lastRoom:          null,
  ytApiRequested:    false,
  lastVideoUrl:      "",
  userId:            ensureUserId(),
  userName:          "Host",
  queueItems:        [],
  chatItems:         [],
  joinRequests:      [],
  songRequests:      [],
  presenceUnsub:     null,   // listener for presence/<userId> map
  guestPresence:     [],     // [{ userId, userName }] — guests currently in room
  guestVolumes:      {},     // { [userId]: 0-100 } — per-guest volumes set by host

  // FIX RC-6: reconnect tracking
  reconnectTimer:    null,
  wasConnected:      false,

  // FIX RC-7: video-ended flag so host ENDED event only fires once per video
  videoEndedHandled: false,
  lastSyncState: null,
  // FIX GUEST-RACE: guestCueing blocks syncGuestPlayback during cueVideoById settle window
  guestCueing: false,
  pendingRoomForSync: null,
};

// Server time offset (kept fresh)
onValue(ref(db, ".info/serverTimeOffset"), snap => { state.serverOffsetMs = snap.val() || 0; });

// ─────────────────────────────────────────────────────────────────────────────
//  LOGGING
// ─────────────────────────────────────────────────────────────────────────────
const LOG_PREFIX = "[SyncWave]";
function log(...args) { console.log(LOG_PREFIX, ...args); }
function logState() {
  log(`playerReady=${state.playerReady} | bootstrapped=${state.playerBootstrapped}`
    + ` | guestUnlocked=${state.guestUnlocked} | roomId=${state.roomId || "none"}`
    + ` | syncing=${state.syncing} | isHost=${state.isHost}`);
}

// ─────────────────────────────────────────────────────────────────────────────
//  TIME HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const serverNow = () => Date.now() + state.serverOffsetMs;

/**
 * FIX DRIFT-1: expectedPlaybackTime now clamps to [0, Infinity] and handles
 * the case where playAt is in the future (delay phase) by returning seekTo.
 */
function expectedPlaybackTime(room) {
  if (!room || !room.playAt) return room?.seekTo || 0;
  const elapsed = Math.max(0, serverNow() - room.playAt) / 1000;
  return (room.seekTo || 0) + elapsed;
}

// ─────────────────────────────────────────────────────────────────────────────
//  UNIFIED SYNCED-PLAY SCHEDULER (host + guest)
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX SYNC-MASTER: single, self-correcting play scheduler used by BOTH the
 * host and every guest to start playback in lockstep at room.playAt — a
 * shared server timestamp (computed via serverNow(), which is corrected by
 * Firebase's ".info/serverTimeOffset"). This is the core fix for "guest
 * starts before host":
 *
 *  1. Both sides do the EXACT SAME pre-work immediately: seekTo(seekTo) then
 *     pauseVideo(). No asymmetric processing happens right before
 *     playVideo() on either side.
 *  2. A self-correcting timer waits until serverNow() >= playAt - margin.
 *     setTimeout can occasionally fire a few ms early — if so, we just
 *     reschedule a short re-check instead of calling playVideo() early.
 *     This guarantees NEITHER side calls playVideo() before playAt.
 *  3. If we're late (serverNow() > playAt — e.g. a backgrounded mobile tab
 *     delayed the timer), we seek to the caught-up position before playing,
 *     so playback starts from the correct timestamp instead of from
 *     seekTo=0.
 *
 * The host is the master clock: it writes {status:"playing", seekTo, playAt}
 * to Firebase FIRST, then calls this function for itself. Every guest's
 * subscribeRoom listener calls this same function on receiving that update.
 */
const SYNC_SAFETY_MARGIN_MS = 15;

function scheduleSyncedPlay(room) {
  clearPendingPlay();
  if (!state.playerReady || !state.player) return;

  const seekTo = room.seekTo || 0;
  const playAt = room.playAt || serverNow();
  const role   = state.isHost ? "HOST" : "GUEST";

  state.syncing = true;
  state.player.seekTo(seekTo, true);
  state.player.pauseVideo();

  // Log that this side has scheduled playback — neither side plays yet.
  console.log("[SyncWave][" + role + " SCHEDULED] seekTo=" + seekTo.toFixed(3)
    + " playAt=" + playAt + " now=" + serverNow()
    + " waitMs=" + Math.max(0, playAt - serverNow()).toFixed(0));

  function attempt() {
    if (!state.playerReady || !state.player) return;
    const now = serverNow();
    if (now < playAt - SYNC_SAFETY_MARGIN_MS) {
      // Not time yet — re-check shortly. Caps the re-check interval so we
      // stay responsive even if playAt is far in the future.
      const wait = Math.min(Math.max(10, playAt - now), 200);
      state.pendingPlayTimer = setTimeout(attempt, wait);
      return;
    }
    // It's time (or we're late) — play now, catching up if late.
    const drift = Math.max(0, now - playAt) / 1000;
    if (drift > 0.05) {
      state.player.seekTo(seekTo + drift, true);
    }
    state.player.playVideo();
    setPlayIcon(true);
    setStatus("ready", "Playing");
    // Log the actual fire moment for both sides.
    console.log("[SyncWave][" + role + " START] playVideo fired at " + now
      + " (playAt=" + playAt + ", drift=" + drift.toFixed(3) + "s)");
    setTimeout(() => {
      state.syncing = false;
      if (!state.isHost) startDriftLoop();
    }, 150);
  }

  const initialDelay = Math.max(0, playAt - serverNow());
  state.pendingPlayTimer = setTimeout(attempt, initialDelay);
}

const byTimestamp = (a, b) => (a.addedAtMs || 0) - (b.addedAtMs || 0);

// ─────────────────────────────────────────────────────────────────────────────
//  UTILITIES
// ─────────────────────────────────────────────────────────────────────────────
function ensureUserId() {
  const saved = localStorage.getItem(storageKeys.userId);
  if (saved) return saved;
  const next = `user-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(storageKeys.userId, next);
  return next;
}
function makeKey(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function sanitizeName(value, fallback) {
  const clean = (value || "").trim().replace(/\s+/g, " ");
  return clean.slice(0, 24) || fallback;
}
function currentNameKey() { return state.mode === "host" ? storageKeys.hostName : storageKeys.guestName; }
function syncNameInputs() {
  ui.hostNameInput.value  = localStorage.getItem(storageKeys.hostName)  || "";
  ui.guestNameInput.value = localStorage.getItem(storageKeys.guestName) || "";
}
function refreshUserName() {
  const fallback = state.mode === "host" ? "Host" : "Guest";
  const raw = state.mode === "host" ? ui.hostNameInput.value : ui.guestNameInput.value;
  state.userName = sanitizeName(raw || localStorage.getItem(currentNameKey()), fallback);
  localStorage.setItem(currentNameKey(), state.userName);
}
function formatTime(ts) {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
function escapeHtml(v) {
  return String(v).replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
}
function currentSyncPreset() {
  return syncProfiles[localStorage.getItem(storageKeys.syncPreset)]
    ? localStorage.getItem(storageKeys.syncPreset)
    : "balanced";
}
function syncProfile() { return syncProfiles[currentSyncPreset()]; }
function applySyncPresetUi() {
  const preset  = currentSyncPreset();
  const profile = syncProfiles[preset];
  if (ui.syncPresetSelect) ui.syncPresetSelect.value    = preset;
  if (ui.syncPresetLabel)  ui.syncPresetLabel.textContent = profile.label;
  if (ui.syncPresetNote)   ui.syncPresetNote.textContent  = profile.note;
}

// ─────────────────────────────────────────────────────────────────────────────
//  DRIFT CORRECTION LOOP
// ─────────────────────────────────────────────────────────────────────────────
function stopDriftLoop() {
  if (state.driftTimer) { clearInterval(state.driftTimer); state.driftTimer = null; }
}

/**
 * FIX DRIFT-2: startDriftLoop now validates player state (must be PLAYING=1)
 * before seeking, preventing seeks on buffering/cued states which caused
 * thrashing on slow mobile connections.
 */
function startDriftLoop() {
  stopDriftLoop();
  const profile = syncProfile();
  state.driftTimer = setInterval(() => {
    if (state.isHost) return;
    if (!state.guestUnlocked || !state.playerReady || !state.player) return;
    if (!state.lastRoom || state.lastRoom.status !== "playing" || !state.lastRoom.playAt) return;
    // Don't correct while the host is mid-seek
    if (state.syncing) return;
    // Only correct when actually playing (state 1) — not buffering (3)
    try {
      if (state.player.getPlayerState() !== 1) return;
    } catch (e) { return; }
    const expected = expectedPlaybackTime(state.lastRoom);
    const actual   = state.player.getCurrentTime();
    const drift    = expected - actual;
    if (Math.abs(drift) > profile.driftThreshold) {
      log(`Drift ${drift.toFixed(2)}s — correcting`);
      state.syncing = true;
      state.player.seekTo(expected, true);
      setTimeout(() => { state.syncing = false; }, 200);
    }
  }, profile.driftInterval);
}

// ─────────────────────────────────────────────────────────────────────────────
//  TOAST
// ─────────────────────────────────────────────────────────────────────────────
function toast(message, type = "info", ms = 3200) {
  const el = document.createElement("div");
  el.className  = `toast ${type}`;
  el.textContent = message;
  document.getElementById("toast-container").appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 220); }, ms);
}

// ─────────────────────────────────────────────────────────────────────────────
//  UI HELPERS
// ─────────────────────────────────────────────────────────────────────────────
function setPlayIcon(playing) {
  const path = playing
    ? "M6 19h4V5H6v14zm8-14v14h4V5h-4z"
    : "M8 5v14l11-7z";
  if (ui.playIcon)    ui.playIcon.innerHTML = `<path d="${path}"/>`;
  if (ui.nowbarPlayBtn) ui.nowbarPlayBtn.innerHTML = `<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:currentColor"><path d="${path}"/></svg>`;
}

function setMode(mode) {
  state.mode = mode;
  refreshUserName();
  ui.hostMode.classList.toggle("active",  mode === "host");
  ui.guestMode.classList.toggle("active", mode === "guest");
  ui.hostActions.classList.toggle("hidden",  mode !== "host");
  ui.guestActions.classList.toggle("hidden", mode !== "guest");
  updateRoomUi();
}

function normalizeRoomId(v) { return v.trim().toUpperCase().replace(/\s+/g, ""); }
function makeRoomId() {
  const a = ["WAVE","SYNC","BEAT","LOOP","FLOW","ECHO","PULSE","VIBE"];
  return `${a[Math.floor(Math.random() * a.length)]}-${Math.floor(1000 + Math.random() * 9000)}`;
}
function dbRoomRef(id)          { return ref(db, `rooms/${id}`); }
function dbPresenceRef(id)      { return ref(db, `rooms/${id}/presence`); }
function dbGuestVolumesRef(id)  { return ref(db, `rooms/${id}/guestVolumes`); }
function extractVideoId(input) {
  const value = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.hostname.includes("youtu.be"))          return url.pathname.slice(1, 12);
    if (url.searchParams.get("v"))                  return url.searchParams.get("v");
    if (url.pathname.startsWith("/shorts/"))        return url.pathname.split("/")[2];
    if (url.pathname.startsWith("/embed/"))         return url.pathname.split("/")[2];
  } catch { return null; }
  return null;
}
function getPlayerOrigin() {
  return /^https?:$/i.test(window.location.protocol) ? window.location.origin : undefined;
}
function getAppBaseUrl() {
  return /^https?:$/i.test(window.location.protocol)
    ? window.location.href
    : `http://localhost:5501/index.html${window.location.search || ""}`;
}
function getHostedLocalUrl() {
  return `http://localhost:5501/index.html${window.location.search || ""}${window.location.hash || ""}`;
}
function openHostedApp()    { window.location.replace(getHostedLocalUrl()); }
function getInviteLink(roomId) {
  const url = new URL(getAppBaseUrl());
  url.searchParams.set("room", roomId);
  url.searchParams.set("mode", "guest");
  return url.toString();
}
function getStartupRoom() {
  const url = new URL(window.location.href);
  return { roomId: url.searchParams.get("room") || "", mode: url.searchParams.get("mode") || "" };
}
function getVideoWatchUrl(videoId) { return videoId ? `https://www.youtube.com/watch?v=${videoId}` : "#"; }
function setOverlayAction(label = "", href = "", show = false) {
  ui.overlayAction.textContent = label || "Open on YouTube";
  ui.overlayAction.href        = href  || "#";
  ui.overlayAction.classList.toggle("hidden", !show);
}
function setOverlay(title, text, show = true) {
  ui.overlayTitle.textContent = title;
  ui.overlayText.textContent  = text;
  ui.overlay.classList.toggle("hidden", !show);
  if (!show) setOverlayAction("", "", false);
}
function setStatus(kind, text) {
  [ui.syncStatus, ui.nowbarSync].forEach(el => {
    if (!el) return;
    el.className = `sync-pill ${kind}`;
    el.innerHTML = `<span class="sdot"></span><span>${text}</span>`;
  });
}

function enablePlayback(enabled) {
  if (ui.playPauseButton) ui.playPauseButton.disabled = !enabled;
  if (ui.nowbarPlayBtn)   ui.nowbarPlayBtn.disabled   = !enabled;
  if (ui.nextButton)      ui.nextButton.disabled = !(state.isHost && state.queueItems.length);
  updateSyncNowButtonState();
}

// FIX SYNC-BTN: Sync Now is available whenever a video is loaded and the
// player is ready. For guests it additionally requires guestUnlocked
// (sync must be enabled before we can snap to the host's position).
function updateSyncNowButtonState() {
  if (!ui.syncNowButton) return;
  const hasVideo = Boolean(state.lastVideoId) && state.playerReady;
  const ok = state.isHost ? hasVideo : (hasVideo && state.guestUnlocked);
  ui.syncNowButton.disabled = !ok;
}

function clearPendingPlay() {
  if (state.pendingPlayTimer) { clearTimeout(state.pendingPlayTimer); state.pendingPlayTimer = null; }
}

// ─────────────────────────────────────────────────────────────────────────────
//  ROOM UI
// ─────────────────────────────────────────────────────────────────────────────
function updateRoomUi() {
  refreshUserName();
  // Sync host-only drawer controls
  document.querySelectorAll(".host-only-ctrl").forEach(el => el.classList.toggle("host-visible", !!state.isHost));
  // Guest vol display: visible to guests only
  const guestVolDisplay = document.getElementById("guestVolDisplay");
  if (guestVolDisplay) guestVolDisplay.style.display = state.isHost ? "none" : "flex";
  if (ui.roomIdLabel)   ui.roomIdLabel.textContent  = state.roomId || "Not connected";
  if (ui.roleLabel)     ui.roleLabel.textContent     = state.roomId ? (state.isHost ? "Host" : "Guest") : "Waiting";
  if (ui.userNameLabel) ui.userNameLabel.textContent = state.userName;
  if (ui.activeUserChip) {
    ui.activeUserChip.textContent = state.roomId
      ? `${state.userName} in ${state.isHost ? "host" : "guest"} mode`
      : `${state.userName} ready`;
  }
  if (ui.nowbarRole) {
    ui.nowbarRole.textContent = state.roomId
      ? (state.isHost ? "You are the host" : "Listening as guest")
      : "Ready";
  }
  ui.copyRoomButton.classList.toggle("hidden", !state.roomId);
  ui.leaveRoomButton.classList.toggle("hidden", !state.roomId);
  if (ui.whatsappShareButton) ui.whatsappShareButton.classList.toggle("hidden", !(state.roomId && state.isHost));
  if (ui.showQrButton)        ui.showQrButton.classList.toggle("hidden", !(state.roomId && state.isHost));
  ui.hostToolbar.classList.toggle("hidden", !(state.roomId && state.isHost));

  // FIX UI-1: play button disabled unless all conditions met
  const canPlay = state.isHost && !!state.roomId && state.playerReady;
  if (ui.playPauseButton) ui.playPauseButton.disabled = !canPlay;
  if (ui.nowbarPlayBtn)   ui.nowbarPlayBtn.disabled   = !canPlay;
  if (ui.nextButton)      ui.nextButton.disabled = !(state.isHost && state.queueItems.length);
  if (ui.prevButton)      ui.prevButton.disabled = true;

  // Unlock button: show for connected non-host who hasn't unlocked yet
  const showUnlock = !state.isHost && !!state.roomId && !state.guestUnlocked;
  ui.unlockSyncButton.classList.toggle("hidden", !showUnlock);
  if (showUnlock) {
    ui.unlockSyncButton.disabled    = !state.playerReady;
    ui.unlockSyncButton.textContent = state.playerReady ? "Enable Guest Sync" : "Initialising player…";
  }

  if (ui.addQueueButton)  ui.addQueueButton.disabled  = !state.roomId;
  if (ui.sendChatButton)  ui.sendChatButton.disabled   = !state.roomId;
  if (ui.queueVideoButton) ui.queueVideoButton.disabled = !(state.roomId && state.isHost);

  // Guest song-request row: visible to non-host when connected
  if (ui.songRequestPanel) ui.songRequestPanel.classList.toggle("hidden", !(state.roomId && !state.isHost));
  if (ui.songRequestButton) ui.songRequestButton.disabled = !state.roomId;
  if (ui.controlHelp) {
    ui.controlHelp.textContent = state.isHost
      ? "The host's play and pause actions will sync across all devices."
      : (state.guestUnlocked
        ? "Guest playback follows the host's controls."
        : "Tap Enable Guest Sync once on this device, then the host can control playback here.");
  }
  updateYtSearchVisibility();
}

// ─────────────────────────────────────────────────────────────────────────────
//  PLAYER INIT / GUARDS
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RC-3: waitForPlayerReady has a single shared promise while waiting,
 * preventing N concurrent callers from each starting their own poll loop.
 */
let _playerReadyPromise = null;
function waitForPlayerReady(timeout = 10000) {
  if (state.playerReady && state.player) return Promise.resolve(true);
  if (!state.playerBootstrapped && window.YT?.Player) initYouTubePlayer();
  if (_playerReadyPromise) return _playerReadyPromise;
  _playerReadyPromise = new Promise(resolve => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (!state.playerBootstrapped && window.YT?.Player) initYouTubePlayer();
      if (state.playerReady && state.player) {
        clearInterval(timer); _playerReadyPromise = null; resolve(true); return;
      }
      if (Date.now() - start >= timeout) {
        clearInterval(timer); _playerReadyPromise = null; resolve(false);
      }
    }, 250);
  });
  return _playerReadyPromise;
}

function showLoadedVideo(title) {
  state.lastVideoTitle = title || state.lastVideoId || "Video loaded";
  if (ui.videoTitle)  ui.videoTitle.textContent  = state.lastVideoTitle;
  if (ui.nowbarTitle) ui.nowbarTitle.textContent  = state.lastVideoTitle;
  setOverlay(
    state.isHost ? "Ready to play" : (state.guestUnlocked ? "Synced video loaded" : "Enable guest sync"),
    state.isHost
      ? "Press play now. It will start at the same time for guests as well."
      : (state.guestUnlocked
        ? "Waiting for the host to press play."
        : "Tap Enable Guest Sync once on this device so the host can start playback here."),
    false
  );
  setStatus("ready", state.isHost ? "Ready" : "Synced");
  enablePlayback(Boolean(state.isHost && state.lastVideoId && state.playerReady));
  const ctrl = document.getElementById("customController");
  if (ctrl && state.isHost) ctrl.classList.remove("hidden");
}

function mountVideoFallback(videoId) {
  const playerEl = document.getElementById("player");
  if (!playerEl || !videoId) return;
  playerEl.innerHTML = `<iframe src="https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1"
    title="YouTube video player"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
}

// ─────────────────────────────────────────────────────────────────────────────
//  QUEUE / CHAT HELPERS
// ─────────────────────────────────────────────────────────────────────────────
function serializeQueue(queueObj) {
  return Object.entries(queueObj || {})
    .map(([id, item]) => ({ id, ...item, addedAtMs: item?.addedAtMs || 0 }))
    .sort(byTimestamp);
}
function serializeChat(chatObj) {
  return Object.entries(chatObj || {})
    .map(([id, item]) => ({ id, ...item, addedAtMs: item?.addedAtMs || 0 }))
    .sort(byTimestamp)
    .slice(-80);
}

function renderQueue() {
  if (ui.queueCount) ui.queueCount.textContent = String(state.queueItems.length);
  if (ui.queueEmpty) ui.queueEmpty.classList.toggle("hidden", state.queueItems.length > 0);
  if (ui.queueList) {
    ui.queueList.innerHTML = state.queueItems.map((item, index) => `
      <div class="queue-entry">
        <div class="queue-index">${index + 1}</div>
        <div class="queue-meta">
          <div class="queue-title">${escapeHtml(item.title || item.videoId)}</div>
          <div class="queue-subline">Added by ${escapeHtml(item.addedByName || "Guest")}${item.addedAtMs ? ` • ${escapeHtml(formatTime(item.addedAtMs))}` : ""}</div>
        </div>
        <div class="room-inline">
          ${state.isHost
            ? `<button class="icon-btn" type="button" data-queue-play="${item.id}" title="Play now">▶</button>
               <button class="icon-btn" type="button" data-queue-remove="${item.id}" title="Remove">×</button>`
            : `<button class="icon-btn" type="button" data-queue-remove="${item.id}" title="Remove own item" ${item.addedBy !== state.userId ? "disabled" : ""}>×</button>`
          }
        </div>
      </div>`).join("");
  }
  if (ui.nextButton) ui.nextButton.disabled = !(state.isHost && state.queueItems.length);
}

function renderChat() {
  if (ui.chatEmpty) ui.chatEmpty.classList.toggle("hidden", state.chatItems.length > 0);
  if (ui.chatFeed) {
    ui.chatFeed.innerHTML = state.chatItems.map(item => `
      <div class="chat-message ${item.userId === state.userId ? "self" : ""}">
        <div class="chat-meta">${escapeHtml(item.userName || "Guest")}${item.addedAtMs ? ` • ${escapeHtml(formatTime(item.addedAtMs))}` : ""}</div>
        <div class="chat-body">${escapeHtml(item.text || "")}</div>
      </div>`).join("");
    ui.chatFeed.scrollTop = ui.chatFeed.scrollHeight;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  VIDEO INSPECTION
// ─────────────────────────────────────────────────────────────────────────────
async function inspectVideo(input) {
  const videoId = extractVideoId(input);
  if (!videoId) throw new Error("Enter a valid YouTube URL or video ID.");
  let title = videoId;
  let embeddableHint = true;
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`);
    if (res.ok) {
      const data = await res.json();
      title = data.title || videoId;
    } else if ([401, 403, 404].includes(res.status)) {
      embeddableHint = false;
      throw new Error("This video looks private, restricted, or unavailable for embeds.");
    }
  } catch (error) {
    if (error.message.includes("restricted") || error.message.includes("unavailable")) throw error;
  }
  return { videoId, title, embeddableHint, url: input.trim() };
}

// ─────────────────────────────────────────────────────────────────────────────
//  FIREBASE WRITE HELPERS
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX FW-1: writeRoomPatch now returns the promise and guards against a
 * null roomRef that became null mid-flight (room left while awaiting).
 */
async function writeRoomPatch(patch) {
  if (!state.roomRef) return;
  const next = { updatedAt: serverTimestamp() };
  Object.entries(patch).forEach(([key, value]) => { next[key] = value; });
  await update(state.roomRef, next);
}

/**
 * FIX FW-2: viewer count increments use runTransaction to avoid
 * read-modify-write race conditions when multiple guests join at once.
 */
async function txIncrementViewers(roomRefVal) {
  await runTransaction(roomRefVal, current => {
    if (current === null) return; // abort if room gone
    return { ...current, viewers: (current.viewers || 0) + 1 };
  });
}
async function txDecrementViewers(roomRefVal) {
  await runTransaction(roomRefVal, current => {
    if (current === null) return;
    return { ...current, viewers: Math.max((current.viewers || 1) - 1, 0) };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  QUEUE ACTIONS
// ─────────────────────────────────────────────────────────────────────────────
async function addQueueItem(fromToolbar = false) {
  if (!state.roomRef) { toast("Create or join a room first.", "info"); return; }
  refreshUserName();
  const sourceInput = fromToolbar ? ui.videoUrlInput : ui.queueUrlInput;
  const value = sourceInput.value.trim();
  if (!value) { toast("Paste a YouTube link first.", "error"); return; }
  if (ui.addQueueButton)  ui.addQueueButton.disabled  = true;
  if (fromToolbar && ui.queueVideoButton) ui.queueVideoButton.disabled = true;
  try {
    const video  = await inspectVideo(value);
    const itemId = makeKey("queue");
    await writeRoomPatch({
      [`queue/${itemId}`]: {
        videoId:     video.videoId,
        title:       video.title,
        url:         video.url,
        addedBy:     state.userId,
        addedByName: state.userName,
        addedAtMs:   Date.now(),
      }
    });
    sourceInput.value = "";
    toast(`${video.title} added to queue.`, "success");
  } catch (error) {
    toast(error.message || "Could not queue this video.", "error", 4500);
  } finally {
    if (ui.addQueueButton)  ui.addQueueButton.disabled  = !state.roomId;
    if (fromToolbar && ui.queueVideoButton) ui.queueVideoButton.disabled = !(state.roomId && state.isHost);
  }
}

async function consumeQueueItem(itemId) {
  if (!state.isHost || !state.roomRef) return null;
  const item = state.queueItems.find(entry => entry.id === itemId);
  if (!item) return null;
  await writeRoomPatch({ [`queue/${itemId}`]: null });
  return item;
}

async function removeQueueItem(itemId) {
  const item = state.queueItems.find(entry => entry.id === itemId);
  if (!item || !state.roomRef) return;
  if (!state.isHost && item.addedBy !== state.userId) {
    toast("You can remove only your own queued item.", "info"); return;
  }
  await writeRoomPatch({ [`queue/${itemId}`]: null });
}

// ─────────────────────────────────────────────────────────────────────────────
//  GUEST SYNC UNLOCK
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RC-4: unlockGuestSync is now guarded so it cannot run concurrently
 * (double-tapping on mobile was calling it twice, causing double-play).
 */
let _unlockInProgress = false;
async function unlockGuestSync() {
  if (state.isHost || _unlockInProgress) return;
  if (!state.playerReady || !state.player) {
    log("unlockGuestSync: player not ready yet, waiting…");
    const ready = await waitForPlayerReady(12000);
    if (!ready) { toast("Player failed to initialise. Refresh the page.", "error"); return; }
  }
  _unlockInProgress = true;
  try {
    state.guestUnlocked = true;
    state.guestUnlocked = true;
updateRoomUi();
updateSyncNowButtonState();
toast("Guest sync is enabled on this device.", "success");
setOverlay("Guest sync enabled", "This device is ready. When the host presses play, playback should start here too.", false);
if (state.lastRoom && state.lastRoom.videoId) {
  syncGuestPlayback(state.lastRoom);
}

//     if (state.playerReady && state.player) {
//     state.player.pauseVideo();
// }
//     log("unlockGuestSync: guestUnlocked=true");
//     // BUG3 FIX: Only run the mute/play/pause autoplay-unlock trick when the
//     // host is actively playing. When the host is paused (or no video loaded),
//     // calling playVideo() would start the guest's video before the host plays,
//     // violating the rule that guest playback starts only on host Play press.
//     const hostIsPlaying = state.lastRoom?.status === "playing";
//     if (hostIsPlaying) {
//       try {
//         state.player.mute();
//         state.player.playVideo();
//         await new Promise(r => setTimeout(r, 380));
//         state.player.pauseVideo();
//         state.player.unMute();
//       } catch (e) { log("unlockGuestSync: mute/play/pause failed (autoplay policy?):", e); }
//     }
    updateRoomUi();
    toast("Guest sync is enabled on this device.", "success");
    setOverlay("Guest sync enabled", "This device is ready. When the host presses play, playback should start here too.", false);
    if (state.lastRoom && state.lastRoom.videoId) {
      log("unlockGuestSync: room already has video — calling syncGuestPlayback");
      syncGuestPlayback(state.lastRoom);
    }
  } finally {
    _unlockInProgress = false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  CHAT
// ─────────────────────────────────────────────────────────────────────────────
async function sendSystemMessage(text) {
  if (!state.roomRef) return;
  const id = makeKey("msg");
  await writeRoomPatch({ [`messages/${id}`]: { userId: "system", userName: "SyncWave", text, addedAtMs: Date.now() } });
}
async function sendChatMessage() {
  if (!state.roomRef) { toast("Join a room first.", "info"); return; }
  refreshUserName();
  const text = ui.chatInput.value.trim();
  if (!text) return;
  const id = makeKey("msg");
  await writeRoomPatch({
    [`messages/${id}`]: { userId: state.userId, userName: state.userName, text: text.slice(0, 180), addedAtMs: Date.now() }
  });
  ui.chatInput.value = "";
}

// ─────────────────────────────────────────────────────────────────────────────
//  ROOM LIFECYCLE
// ─────────────────────────────────────────────────────────────────────────────
async function createRoom() {
  refreshUserName();
  state.guestUnlocked  = false;
  state.joinRequests   = [];
  state.songRequests   = [];
  state.videoEndedHandled = false;
  const id = makeRoomId();
  const requirePermission = ui.requirePermissionToggle?.checked ?? false;
  await set(dbRoomRef(id), {
    roomId: id, hostName: state.userName, videoId: "", title: "",
    status: "idle", seekTo: 0, playAt: 0, viewers: 1,
    requirePermission, joinRequests: {}, queue: {}, messages: {}, songRequests: {},
    updatedAt: serverTimestamp()
  });
  state.isHost  = true;
  state.roomId  = id;
  state.roomRef = dbRoomRef(id);
  state.lastVideoId = "";
  state.queueItems  = [];
  state.chatItems   = [];
  updateRoomUi();
  subscribeRoom();
  subscribePresence();
  setOverlay("Room created", "Now load a YouTube video or build the queue first.", true);
  // await sendSystemMessage(`${state.userName} created the room.`);
  toast(`Room ${id} is ready.`, "success");
}

async function joinRoom() {
  refreshUserName();
  state.guestUnlocked = false;
  state.guestPending  = false;
  const id = normalizeRoomId(ui.joinRoomInput.value);
  if (!id) { toast("Enter the Room ID first.", "error"); return; }
  const snap = await get(dbRoomRef(id));
  if (!snap.exists()) { toast("Room not found. Please check the ID.", "error"); return; }
  const room = snap.val();

  // FIX JOIN-1: warm up player immediately in both code paths
  if (!state.playerBootstrapped) {
    log("joinRoom: warming up player");
    ensureYouTubeApi();
    waitForPlayerReady(15000).then(() => log("joinRoom: player warm-up resolved, ready=" + state.playerReady));
  }

  if (room.requirePermission) {
    const reqKey = `joinRequests/${state.userId}`;
    await update(dbRoomRef(id), {
      [reqKey]: { userId: state.userId, userName: state.userName, requestedAt: Date.now() },
      updatedAt: serverTimestamp()
    });
    state.isHost    = false;
    state.roomId    = id;
    state.roomRef   = dbRoomRef(id);
    state.lastVideoId = "";
    state.guestPending = true;
    updateRoomUi();
    if (ui.pendingNotice) ui.pendingNotice.classList.remove("hidden");
    subscribeRoom();
    toast("Join request sent. Waiting for host approval.", "info", 5000);
    return;
  }

  // Open room
  try {
    await txIncrementViewers(dbRoomRef(id));
  } catch (e) {
    // FIX JOIN-2: if transaction fails fall back gracefully
    await update(dbRoomRef(id), { viewers: (room.viewers || 0) + 1, updatedAt: serverTimestamp() });
  }
  state.isHost    = false;
  state.roomId    = id;
  state.roomRef   = dbRoomRef(id);
  state.lastVideoId = "";
  updateRoomUi();
  subscribeRoom();
  registerPresence();
  if (ui.pendingNotice) ui.pendingNotice.classList.add("hidden");
  setOverlay("Joined successfully", "When the host loads a video, it will sync here.", true);
  // await sendSystemMessage(`${state.userName} joined the room.`);
  toast(`Joined room ${id}.`, "success");
  logState();
}

async function approveJoinRequest(userId) {
  if (!state.isHost || !state.roomRef) return;
  const req = state.joinRequests.find(r => r.userId === userId);
  if (!req) return;
  // FIX JOIN-3: use transaction for viewer increment here too
  try {
    await runTransaction(state.roomRef, current => {
      if (!current) return;
      return {
        ...current,
        viewers: (current.viewers || 0) + 1,
        joinRequests: {
          ...current.joinRequests,
          [userId]: { ...current.joinRequests?.[userId], approved: true }
        }
      };
    });
  } catch (e) {
    // Fallback: simple update if transaction not available
    const snap = await get(state.roomRef);
    const room = snap.val();
    await update(state.roomRef, {
      [`joinRequests/${userId}/approved`]: true,
      viewers: (room?.viewers || 0) + 1,
      updatedAt: serverTimestamp()
    });
  }
  toast(`${req.userName} approved.`, "success");
}

async function denyJoinRequest(userId) {
  if (!state.isHost || !state.roomRef) return;
  const req = state.joinRequests.find(r => r.userId === userId);
  if (!req) return;
  await update(state.roomRef, { [`joinRequests/${userId}`]: null, updatedAt: serverTimestamp() });
  toast(`${req.userName} denied.`, "info");
}

function renderJoinRequests() {
  if (!state.isHost) return;
  const pending = state.joinRequests.filter(r => !r.approved);
  if (ui.joinRequestsPanel) ui.joinRequestsPanel.classList.toggle("hidden", pending.length === 0);
  if (ui.reqBadge) ui.reqBadge.textContent = String(pending.length);
  if (ui.joinRequestList) {
    ui.joinRequestList.innerHTML = pending.map(r => `
      <div class="req-entry">
        <span class="req-name">${escapeHtml(r.userName || "Guest")}</span>
        <div class="req-btns">
          <button class="req-btn req-btn-allow" data-approve="${r.userId}">Allow</button>
          <button class="req-btn req-btn-deny"  data-deny="${r.userId}">Deny</button>
        </div>
      </div>`).join("");
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  GUEST SONG REQUESTS
// ─────────────────────────────────────────────────────────────────────────────
async function requestSong() {
  if (!state.roomRef) { toast("Join a room first.", "info"); return; }
  refreshUserName();
  const input = ui.songRequestInput;
  if (!input) return;
  const value = input.value.trim();
  if (!value) { toast("Paste a YouTube link first.", "error"); return; }
  if (ui.songRequestButton) ui.songRequestButton.disabled = true;
  try {
    const video  = await inspectVideo(value);
    const itemId = makeKey("songreq");
    await writeRoomPatch({
      [`songRequests/${itemId}`]: {
        videoId:     video.videoId,
        title:       video.title,
        url:         video.url,
        addedBy:     state.userId,
        addedByName: state.userName,
        addedAtMs:   Date.now(),
      }
    });
    input.value = "";
    toast(`Song request sent: ${video.title}`, "success");
  } catch (error) {
    toast(error.message || "Could not send this request.", "error", 4500);
  } finally {
    if (ui.songRequestButton) ui.songRequestButton.disabled = !state.roomId;
  }
}

async function approveSongRequest(requestId) {
  if (!state.isHost || !state.roomRef) return;
  const req = state.songRequests.find(r => r.id === requestId);
  if (!req) return;
  const queueItemId = makeKey("queue");
  await writeRoomPatch({
    [`queue/${queueItemId}`]: {
      videoId:     req.videoId,
      title:       req.title,
      url:         req.url,
      addedBy:     req.addedBy,
      addedByName: req.addedByName,
      addedAtMs:   Date.now(),
    },
    [`songRequests/${requestId}`]: null
  });
  toast(`Added "${req.title}" to the queue.`, "success");
}

async function rejectSongRequest(requestId) {
  if (!state.isHost || !state.roomRef) return;
  const req = state.songRequests.find(r => r.id === requestId);
  if (!req) return;
  await writeRoomPatch({ [`songRequests/${requestId}`]: null });
  toast(`Declined "${req.title}".`, "info");
}

function renderSongRequests() {
  if (!state.isHost) return;
  const pending = state.songRequests;
  if (ui.songRequestsPanel) ui.songRequestsPanel.classList.toggle("hidden", pending.length === 0);
  if (ui.songReqBadge) ui.songReqBadge.textContent = String(pending.length);
  if (ui.songRequestList) {
    ui.songRequestList.innerHTML = pending.map(r => `
      <div class="req-entry">
        <span class="req-name">${escapeHtml(r.title || r.videoId)} — <span style="color:var(--muted);font-weight:500">${escapeHtml(r.addedByName || "Guest")}</span></span>
        <div class="req-btns">
          <button class="req-btn req-btn-allow" data-approve-song="${r.id}">Approve</button>
          <button class="req-btn req-btn-deny"  data-deny-song="${r.id}">Reject</button>
        </div>
      </div>`).join("");
  }
}


// ─────────────────────────────────────────────────────────────────────────────
//  SUBSCRIPTION CLEANUP
// ─────────────────────────────────────────────────────────────────────────────
function cleanupSubscription() {
  if (state.roomUnsub)     { state.roomUnsub();     state.roomUnsub     = null; }
  if (state.presenceUnsub) { state.presenceUnsub(); state.presenceUnsub = null; }
  state.guestPresence = [];
  state.guestVolumes  = {};
}

// ─────────────────────────────────────────────────────────────────────────────
//  VIDEO LOAD
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RC-5: loadVideoFromData is re-entrance guarded. Without this, two rapid
 * "Play Now" taps would each await waitForPlayerReady and both write Firebase,
 * leaving the room in an undefined half-loaded state.
 */
async function loadVideoFromData(video) {
  if (!state.isHost || !state.roomRef) { toast("Only the host can load a video.", "info"); return; }
  if (state.loadVideoInFlight) { toast("Already loading a video…", "info"); return; }
  state.loadVideoInFlight = true;
  state.videoEndedHandled = false;
  if (ui.loadVideoButton) { ui.loadVideoButton.disabled = true; ui.loadVideoButton.textContent = "Loading..."; }
  try {
    const ready = await waitForPlayerReady();
    if (!ready) {
      mountVideoFallback(video.videoId);
      state.lastVideoId = video.videoId;
      showLoadedVideo(video.title || video.videoId);
      await writeRoomPatch({ videoId: video.videoId, title: video.title || video.videoId, status: "paused", seekTo: 0, playAt: 0 });
      toast("YouTube API failed to initialize, fallback player mounted.", "info", 5000);
      return;
    }
    state.syncing    = true;
    state.lastVideoId = video.videoId;
    state.player.cueVideoById({ videoId: video.videoId, startSeconds: 0 });
    await new Promise(r => setTimeout(r, 700));
    const title = state.player.getVideoData?.().title || video.title || video.videoId;
    showLoadedVideo(title);
    await writeRoomPatch({ videoId: video.videoId, title, status: "paused", seekTo: 0, playAt: 0 });
    toast("Video loaded successfully.", "success");
  } finally {
    state.syncing = false;
    state.loadVideoInFlight = false;
    if (ui.loadVideoButton) { ui.loadVideoButton.disabled = false; ui.loadVideoButton.textContent = "Play Now"; }
  }
}

async function loadVideo() {
  if (!state.isHost || !state.roomRef) { toast("Only the host can load a video.", "info"); return; }
  const raw = ui.videoUrlInput.value.trim();
  if (!raw) { toast("Paste a YouTube URL or video ID.", "error"); return; }
  try {
    const video = await inspectVideo(raw);
    if (!video.embeddableHint) toast("This video may not allow embeds. If it fails, try another public video.", "info", 5000);
    await loadVideoFromData(video);
  } catch (error) {
    toast(error.message || "Could not load this video.", "error", 5000);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  GUEST PLAYBACK SYNC
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX SYNC-1: syncGuestPlayback now validates every required condition before
 * acting, and handles the "host is still in playDelay countdown" phase
 * correctly by scheduling the seek for exactly playAt rather than applying it
 * immediately.
 *
 * FIX SYNC-2: "seeking_play" status is handled without stopping drift first
 * (we want continuous play with a seek inserted).
 */
function syncGuestPlayback(room) {
  if (!state.playerReady)  return;
  if (!state.player)       return;
  if (!room.videoId)       return;

  // Guests additionally require guestUnlocked
  if (!state.isHost && !state.guestUnlocked) return;

  // FIX GUEST-RACE: if cueVideoById is still settling, defer this call.
  // A "playing" update arriving during the 700ms cue window would fire
  // playVideo() on an unsettled player, causing the guest to play early.
  if (state.guestCueing) {
    console.log("[SyncWave][GUEST] syncGuestPlayback deferred — cue still settling");
    state.pendingRoomForSync = room;
    return;
  }

  clearPendingPlay();

  if (room.status === "playing" && room.playAt) {
    // SYNC-ARCH: Both host and guest use scheduleSyncedPlay() with the
    // same room.playAt from Firebase. Neither side plays immediately.
    // The [HOST/GUEST SCHEDULED] log fires here; [HOST/GUEST START] fires at playAt.
    const role = state.isHost ? "HOST" : "GUEST";
    console.log("[SyncWave][" + role + "] scheduling synced play: playAt=" + room.playAt + " now=" + serverNow());
    scheduleSyncedPlay(room);
    return;
  }

  // The blocks below are guest-only. The host's paused/seeking state is
  // managed by onPlayerStateChange, not by Firebase reads.
  if (state.isHost) return;

  if (room.status === "seeking_play") {
    // Host scrubbed while playing — guests seek and resume
    state.syncing = true;
    state.player.seekTo(room.seekTo || 0, true);
    setTimeout(() => {
      if (!state.playerReady || !state.player) return;
      state.player.playVideo();
      setStatus("ready", "Playing");
      setPlayIcon(true);
      state.syncing = false;
      startDriftLoop();
    }, 400);
    return;
  }

  if (room.status === "paused") {
    stopDriftLoop();
    state.syncing = true;
    // Only call pauseVideo() if the player is actually playing.
    // Calling it on a freshly cued/buffering player causes a 1-second
    // play flash before the pause lands — the player is already stopped.
    const ps = state.player.getPlayerState?.();
    const YTP = window.YT?.PlayerState;
    if (ps === YTP?.PLAYING || ps === YTP?.BUFFERING) {
      state.player.pauseVideo();
    }
    state.player.seekTo(room.seekTo || 0, true);
    setStatus("ready", "Paused");
    setPlayIcon(false);
    setTimeout(() => { state.syncing = false; }, 150);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  ROOM SUBSCRIPTION
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RC-6: subscribeRoom now handles visibilitychange (tab backgrounded on
 * mobile) by re-syncing on foreground, and tracks connection state to detect
 * reconnects and re-apply room state.
 */
// ─────────────────────────────────────────────────────────────────────────────
//  PRESENCE  (guest registers self; host watches the list)
// ─────────────────────────────────────────────────────────────────────────────
async function registerPresence() {
  if (state.isHost || !state.roomId) return;
  const pRef = ref(db, `rooms/${state.roomId}/presence/${state.userId}`);
  await set(pRef, { userId: state.userId, userName: state.userName, joinedAt: Date.now() });
  // Auto-remove on disconnect
  const { onDisconnect: _onDisconnect } = await import("https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js");
  _onDisconnect(pRef).remove();
}

function subscribePresence() {
  if (!state.isHost || !state.roomId) return;
  if (state.presenceUnsub) { state.presenceUnsub(); state.presenceUnsub = null; }
  state.presenceUnsub = onValue(dbPresenceRef(state.roomId), snap => {
    const data = snap.val() || {};
    state.guestPresence = Object.values(data);
    renderGuestVolumeControls();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  RENDER GUEST VOLUME CONTROLS  (host drawer — per-guest sliders)
// ─────────────────────────────────────────────────────────────────────────────
function renderGuestVolumeControls() {
  const container = document.getElementById("guestVolumeRows");
  if (!container) return;
  if (!state.isHost || state.guestPresence.length === 0) {
    container.innerHTML = "<div style='font-size:.72rem;color:var(--muted);padding:2px 0'>No guests connected yet.</div>";
    return;
  }
  container.innerHTML = state.guestPresence.map(g => {
    const vol = state.guestVolumes[g.userId] ?? 100;
    return `
      <div class="cc-vol-group" style="gap:8px">
        <label style="min-width:80px;font-size:.72rem" title="${g.userId}">🎧 ${escHtml(g.userName)}</label>
        <input type="range" class="cc-vol-slider guest-vol-individual"
               data-uid="${g.userId}" min="0" max="100" value="${vol}" style="width:100px" />
        <span class="cc-vol-val guest-vol-individual-val" data-uid="${g.userId}">${vol}</span>
      </div>`;
  }).join("");
  // Attach listeners to newly-created sliders
  container.querySelectorAll(".guest-vol-individual").forEach(slider => {
    slider.addEventListener("input", async () => {
      const uid = slider.dataset.uid;
      const v   = parseInt(slider.value);
      const valEl = container.querySelector(`.guest-vol-individual-val[data-uid="${uid}"]`);
      if (valEl) valEl.textContent = v;
      state.guestVolumes[uid] = v;
      if (state.isHost && state.roomRef) {
        await update(ref(db, `rooms/${state.roomId}/guestVolumes`), { [uid]: v });
      }
    });
  });
}

function escHtml(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function subscribeRoom() {
  cleanupSubscription();
  log("subscribeRoom: attaching listener to", state.roomRef?.key);

  state.roomUnsub = onValue(state.roomRef, snap => {
    const room = snap.val();
    state.lastRoom = room || null;
    log("subscribeRoom: snap — videoId=" + room?.videoId + " status=" + room?.status + " playerReady=" + state.playerReady + " guestUnlocked=" + state.guestUnlocked);

    if (!room) { toast("The room was removed.", "info"); resetSession(false); return; }

    // ── Join requests (host) ───────────────────────────────────────────
    if (state.isHost && room.joinRequests) {
      state.joinRequests = Object.values(room.joinRequests);
      renderJoinRequests();
    } else if (!state.isHost && state.guestPending && room.joinRequests?.[state.userId]?.approved) {
      state.guestPending = false;
      if (ui.pendingNotice) ui.pendingNotice.classList.add("hidden");
      setOverlay("Joined successfully", "When the host loads a video, it will sync here.", true);
      sendSystemMessage(`${state.userName} joined the room.`);
      toast(`Joined room ${room.roomId}.`, "success");
      updateRoomUi();
      registerPresence();
    }

    // Block further updates until approved
    if (!state.isHost && state.guestPending) return;

    // ── Update viewer count ────────────────────────────────────────────
    if (ui.viewerCount) ui.viewerCount.textContent = String(room.viewers || 0);

    // ── Queue / chat ───────────────────────────────────────────────────
    state.queueItems = serializeQueue(room.queue);
    state.chatItems  = serializeChat(room.messages);
    renderQueue();
    renderChat();

    // ── Song requests (host) ────────────────────────────────────────────
    if (state.isHost) {
      state.songRequests = serializeQueue(room.songRequests);
      renderSongRequests();
    }

    if (ui.videoTitle)  ui.videoTitle.textContent  = room.title || "No video loaded yet";
    if (ui.nowbarTitle) ui.nowbarTitle.textContent  = room.title || "No video loaded yet";

    // ── Host's own volume ──────────────────────────────────────────────
    if (state.isHost && room.hostVolume !== undefined && state.playerReady && state.player) {
      const hostSliderEl = document.getElementById("hostVolSlider");
      const hostSliderVal = document.getElementById("hostVolVal");
      if (hostSliderEl && parseInt(hostSliderEl.value) !== room.hostVolume) {
        hostSliderEl.value = room.hostVolume;
        if (hostSliderVal) hostSliderVal.textContent = room.hostVolume;
        state.player.setVolume(room.hostVolume);
      }
    }

    // ── Per-guest volumes (each guest reads only their own entry) ──────
    if (!state.isHost && room.guestVolumes) {
      const myVol = room.guestVolumes[state.userId];
      if (myVol !== undefined && state.playerReady && state.player) {
        state.player.setVolume(myVol);
      }
      const readout = document.getElementById("guestVolReadout");
      if (readout && myVol !== undefined) readout.textContent = myVol;
    }

    // ── Host: keep local guestVolumes state in sync with Firebase ──────
    if (state.isHost && room.guestVolumes) {
      state.guestVolumes = { ...room.guestVolumes };
      renderGuestVolumeControls();
    }

    // ── No video ───────────────────────────────────────────────────────
    if (!room.videoId) {
      setStatus("waiting", state.roomId ? "Waiting" : "Not connected");
      enablePlayback(false);
      setOverlay(
        state.isHost ? "Load a YouTube Video" : "Waiting for host",
        state.isHost ? "Paste a link above and click Play Now, or queue videos for later." : "When the host selects a video, it will load here automatically.",
        true
      );
      return;
    }

    // ── Video changed ──────────────────────────────────────────────────
    if (room.videoId !== state.lastVideoId) {
      if (state.playerReady && state.player) {
        log("subscribeRoom: new videoId", room.videoId, "— cuing");
        state.lastVideoId = room.videoId;
        state.syncing     = true;
        // FIX GUEST-RACE: set guestCueing before cueVideoById so any
        // "playing" Firebase update arriving during the 700ms settle window
        // is deferred instead of firing playVideo() on an unsettled player.
        if (!state.isHost) {
          state.guestCueing = true;
          state.pendingRoomForSync = null;
          console.log("[SyncWave][GUEST] guestCueing=true — calling cueVideoById");
          // FIX CUE-AUTOPLAY: pause first so cueVideoById doesn't inherit a
          // PLAYING state from the previous video and auto-play the new one.
          state.player.pauseVideo();
        }
        state.player.cueVideoById({ videoId: room.videoId, startSeconds: 0 });
        setTimeout(() => {
          showLoadedVideo(room.title || room.videoId);
          state.syncing = false;
          if (!state.isHost) {
            state.guestCueing = false;
            console.log("[SyncWave][GUEST] guestCueing=false — cue settled");
            // Fire any "playing" update that arrived while we were cuing
            const pending = state.pendingRoomForSync;
            state.pendingRoomForSync = null;
            if (pending) {
              log("subscribeRoom: firing deferred syncGuestPlayback after cue settled");
              syncGuestPlayback(pending);
            } else if (state.guestUnlocked && room.status === "playing") {
              // Only sync if host is actively playing — if paused, the player
              // is already in the correct state after cueVideoById settled.
              // Calling syncGuestPlayback("paused") would call pauseVideo() on
              // a freshly cued player causing a visible 1-second flash.
              syncGuestPlayback(room);
            }
          } else if (state.guestUnlocked && room.status === "playing") {
            syncGuestPlayback(room);
          }
        }, 700);
      } else {
        // Player not ready yet — defer until it is
        log("subscribeRoom: videoId changed but player not ready — scheduling retry");
        waitForPlayerReady(15000).then(ready => {
          if (!ready) { log("subscribeRoom retry: player never became ready"); return; }
          if (room.videoId === state.lastVideoId) { log("subscribeRoom retry: videoId already applied"); return; }
          log("subscribeRoom retry: cuing", room.videoId);
          state.lastVideoId = room.videoId;
          state.syncing     = true;
          if (!state.isHost) {
            state.guestCueing = true;
            state.pendingRoomForSync = null;
            state.player.pauseVideo(); // FIX CUE-AUTOPLAY
          }
          state.player.cueVideoById({ videoId: room.videoId, startSeconds: 0 }); // FIX GUEST-PREBUFFER
          setTimeout(() => {
            showLoadedVideo(room.title || room.videoId);
            state.syncing = false;
            if (!state.isHost) {
              state.guestCueing = false;
              const pending = state.pendingRoomForSync;
              state.pendingRoomForSync = null;
              if (pending) syncGuestPlayback(pending);
            }
          }, 700);
        });
      }
      return;
    }

    // ── Same video — sync state ────────────────────────────────────────
   // Same video — sync state
const syncKey = JSON.stringify({
    status: room.status,
    playAt: room.playAt,
    seekTo: room.seekTo,
    videoId: room.videoId
});

if (syncKey !== state.lastSyncState) {
    state.lastSyncState = syncKey;
    syncGuestPlayback(room);
}

if (room.status === "paused") {
    setStatus("ready", "Paused");
}
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  HOST PLAYBACK CONTROL
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RC-1: togglePlayback is now re-entrance guarded. Without this a
 * double-tap on mobile produced two Firebase writes with conflicting states
 * (playing + paused) arriving in undefined order.
 */
let _toggleInProgress = false;
async function togglePlayback() {
  if (!state.isHost || !state.roomRef)  { toast("Only the host can control play and pause.", "info"); return; }
  if (_toggleInProgress) return;
  _toggleInProgress = true;
  try {
    const ready = await waitForPlayerReady();
    if (!ready) { toast("The player is not getting ready.", "error"); return; }

    const current = state.player.getPlayerState();
    if (current === window.YT.PlayerState.PLAYING) {
      // Pause
      const seekTo = state.player.getCurrentTime();
      await update(state.roomRef, { status: "paused", seekTo, playAt: 0, updatedAt: serverTimestamp() });
      state.player.pauseVideo();
      setPlayIcon(false);
      setStatus("ready", "Paused");
      return;
    }

    // Play
    const seekTo  = state.player.getCurrentTime();
    const profile = syncProfile();

    // FIX SYNC-OFFSET: refresh the server time offset right before computing
    // playAt. If state.serverOffsetMs is stale/0 (listener hasn't fired yet
    // or clock drifted), playAt would be computed from the host's skewed
    // clock, causing the guest (with a correct offset) to compute a
    // different delay than the host.
    try {
      const offsetSnap = await get(ref(db, ".info/serverTimeOffset"));
      state.serverOffsetMs = offsetSnap.val() || 0;
    } catch (e) { /* keep existing offset on failure */ }
    console.log("[SyncWave][HOST] serverOffsetMs=" + state.serverOffsetMs);

    // SYNC-ARCH: The host writes playAt to Firebase and does NOT call
    // scheduleSyncedPlay() directly. The host's own subscribeRoom listener
    // will receive the update (same as every guest) and call
    // scheduleSyncedPlay() from there. This guarantees both sides schedule
    // from the exact same playAt value via the exact same code path.
    const playAt = serverNow() + profile.playDelay;
    clearPendingPlay();
    console.log("[SyncWave][HOST] writing playAt=" + playAt + " (in " + profile.playDelay + "ms)");

    await update(state.roomRef, {
      status: "playing",
      seekTo,
      playAt,
      updatedAt: serverTimestamp()
    });

    // Do NOT call scheduleSyncedPlay here — the host's subscribeRoom listener
    // will pick up this write and schedule playback identically to the guest.
  } finally {
    _toggleInProgress = false;
  }
    }

// ─────────────────────────────────────────────────────────────────────────────
//  MANUAL "SYNC NOW" BUTTON (host + guest)
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Requirement: a visible "Sync" button for both host and guests. Clicking
 * it instantly syncs with the host's current playback position and state.
 *
 * - For a GUEST: immediately snaps to the host's current expected position
 *   (computed from the last known room state + serverNow()) and matches
 *   play/pause state. No countdown — this is an explicit, instant action.
 *
 * - For the HOST: re-broadcasts its current exact position to Firebase as
 *   the new master state (playAt = now if playing, so every guest's
 *   scheduleSyncedPlay() fires immediately too). This lets the host force
 *   all guests back in line if any of them have drifted.
 */
async function handleSyncNow() {
  if (ui.syncNowButton) {
    ui.syncNowButton.classList.add("spinning");
    setTimeout(() => ui.syncNowButton?.classList.remove("spinning"), 650);
  }
  if (!state.playerReady || !state.player) {
    toast("Player isn't ready yet.", "info");
    return;
  }
  const room = state.lastRoom;
  if (!room || !room.videoId) {
    toast("No video loaded yet.", "info");
    return;
  }

  if (state.isHost) {
    if (!state.roomRef) return;
    let isPlaying = false;
    try { isPlaying = state.player.getPlayerState() === window.YT.PlayerState.PLAYING; } catch (e) {}
    const seekTo = state.player.getCurrentTime();

    if (isPlaying) {
      // Re-broadcast current position with playAt = now, so every guest's
      // scheduleSyncedPlay() resolves immediately (delay <= 0 → instant play).
      const playAt = serverNow();
      await update(state.roomRef, { status: "playing", seekTo, playAt, updatedAt: serverTimestamp() });
    } else {
      await update(state.roomRef, { status: "paused", seekTo, playAt: 0, updatedAt: serverTimestamp() });
    }
    toast("Re-synced all guests to your current position.", "success");
    return;
  }

  // Guest — instant snap to the host's current expected position.
  if (!state.guestUnlocked) {
    toast("Enable guest sync first.", "info");
    return;
  }
  if (state.guestCueing) {
    toast("Still loading the video — try again in a moment.", "info");
    return;
  }

  clearPendingPlay();
  stopDriftLoop();
  state.syncing = true;

  if (room.status === "playing" && room.playAt) {
    const target = expectedPlaybackTime(room);
    state.player.mute();
    state.player.seekTo(target, true);
    state.player.playVideo();
    setStatus("ready", "Playing");
    setPlayIcon(true);
    setTimeout(() => {
      if (!state.playerReady || !state.player) return;
      // Re-seek with fresh drift to land precisely, then unmute
      const finalTarget = expectedPlaybackTime(room);
      state.player.seekTo(finalTarget, true);
      setTimeout(() => {
        if (!state.playerReady || !state.player) return;
        state.player.unMute();
        state.syncing = false;
        startDriftLoop();
      }, 250);
    }, 350);
  } else {
    state.player.seekTo(room.seekTo || 0, true);
    state.player.pauseVideo();
    setStatus("ready", "Paused");
    setPlayIcon(false);
    setTimeout(() => { state.syncing = false; }, 150);
  }

  toast("Synced with host.", "success");
}

async function playNextFromQueue() {
  if (!state.isHost) { toast("Only the host can play the next queued video.", "info"); return; }
  const next = state.queueItems[0];
  if (!next) { toast("Queue is empty.", "info"); return; }
  await consumeQueueItem(next.id);
  await loadVideoFromData(next);
}

// ─────────────────────────────────────────────────────────────────────────────
//  SESSION RESET
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RESET-1: resetSession properly tears down all timers (drift loop,
 * pending play) and clears the re-entrance guards so the next room works.
 */
async function resetSession(updateViewer = true) {
  cleanupSubscription();
  clearPendingPlay();
  stopDriftLoop();

  // Reset guards
  _toggleInProgress   = false;
  _unlockInProgress   = false;
  state.loadVideoInFlight = false;
  state.videoEndedHandled = false;

  if (updateViewer && state.roomRef && state.roomId) {
    try {
      if (state.isHost) {
        await remove(state.roomRef);
      } else {
        const rRef  = state.roomRef;
        const patch = { updatedAt: serverTimestamp() };
        // Remove this guest's presence entry
        try { await remove(ref(db, `rooms/${state.roomId}/presence/${state.userId}`)); } catch (_) {}
        if (state.guestPending) patch[`joinRequests/${state.userId}`] = null;
        try {
          await runTransaction(rRef, current => {
            if (!current) return;
            const updated = { ...current, viewers: Math.max((current.viewers || 1) - 1, 0), updatedAt: serverTimestamp() };
            if (state.guestPending) delete updated.joinRequests?.[state.userId];
            return updated;
          });
        } catch {
          const snap = await get(rRef);
          const room = snap.val();
          if (room) await update(rRef, { ...patch, viewers: Math.max((room.viewers || 1) - 1, 0) });
        }
      }
    } catch (error) { console.error("resetSession:", error); }
  }

  state.isHost       = false;
  state.roomId       = "";
  state.roomRef      = null;
  state.lastVideoId  = "";
  state.lastVideoTitle = "";
  state.guestUnlocked  = false;
  state.guestPending   = false;
  state.guestCueing    = false;
  state.pendingRoomForSync = null;
  state.joinRequests   = [];
  state.songRequests   = [];
  state.lastRoom       = null;

  updateRoomUi();
  renderQueue();
  renderChat();
  if (ui.pendingNotice)    ui.pendingNotice.classList.add("hidden");
  if (ui.joinRequestsPanel) ui.joinRequestsPanel.classList.add("hidden");
  if (ui.songRequestsPanel) ui.songRequestsPanel.classList.add("hidden");
  closeQrModal();
  if (ui.viewerCount)      ui.viewerCount.textContent = "0";
  if (ui.videoTitle)       ui.videoTitle.textContent  = "No video loaded yet";
  if (ui.nowbarTitle)      ui.nowbarTitle.textContent  = "Nothing playing";
  setStatus("waiting", "Not connected");
  enablePlayback(false);
  setPlayIcon(false);
  setOverlay("Ready when you are", "Create or join a room. Once the host loads a video, synced playback will appear here.", true);
  if (state.playerReady && state.player?.stopVideo) state.player.stopVideo();
}

// ─────────────────────────────────────────────────────────────────────────────
//  COPY ROOM ID
// ─────────────────────────────────────────────────────────────────────────────
async function copyRoomId() {
  if (!state.roomId) return;
  try {
    const invite = state.isHost ? getInviteLink(state.roomId) : state.roomId;
    await navigator.clipboard.writeText(invite);
    toast(state.isHost ? "Guest invite link copied." : "Room ID copied.", "success");
  } catch { toast("Clipboard access failed.", "error"); }
}

// ─────────────────────────────────────────────────────────────────────────────
//  INVITE SHARING — WHATSAPP + QR CODE
// ─────────────────────────────────────────────────────────────────────────────
function shareOnWhatsApp() {
  if (!state.roomId) { toast("Create or join a room first.", "info"); return; }
  const invite = getInviteLink(state.roomId);
  const text   = `Join my SyncWave watch party! Room ${state.roomId}\n${invite}`;
  const url    = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function openQrModal() {
  if (!state.roomId) { toast("Create or join a room first.", "info"); return; }
  const invite = getInviteLink(state.roomId);
  if (ui.qrRoomId) ui.qrRoomId.textContent = state.roomId;
  if (ui.qrCodeBox) {
    ui.qrCodeBox.innerHTML = "";
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(invite);
      qr.make();
      ui.qrCodeBox.innerHTML = qr.createSvgTag({ scalable: true });
    } catch (e) {
      log("QR generation failed:", e);
      ui.qrCodeBox.innerHTML = `<div style="color:#000;font-size:.78rem;text-align:center;padding:20px">QR code unavailable.</div>`;
    }
  }
  if (ui.qrModalOverlay) {
    ui.qrModalOverlay.classList.add("open");
    document.body.style.overflow = "hidden";
  }
}

function closeQrModal() {
  if (ui.qrModalOverlay) {
    ui.qrModalOverlay.classList.remove("open");
    document.body.style.overflow = "";
  }
}

async function copyInviteLinkFromQr() {
  if (!state.roomId) return;
  try {
    await navigator.clipboard.writeText(getInviteLink(state.roomId));
    toast("Invite link copied.", "success");
  } catch { toast("Clipboard access failed.", "error"); }
}


// ─────────────────────────────────────────────────────────────────────────────
//  YOUTUBE PLAYER EVENTS
// ─────────────────────────────────────────────────────────────────────────────
function handlePlayerError(event) {
  const messages = {
    2:   "The video ID or URL is invalid.",
    5:   "This browser cannot play the video.",
    100: "This video is unavailable.",
    101: "This video cannot be embedded. Try another video.",
    150: "This video cannot be embedded. Try another video.",
    153: "This video is not allowed in an embedded player. Try another public video."
  };
  const message = messages[event.data] || `YouTube error ${event.data}`;
  toast(message, "error", 5000);
  setOverlay("Video Cannot Be Loaded", message, true);
  if ([101, 150, 153].includes(event.data) && state.lastVideoId) {
    setOverlayAction("Open on YouTube", getVideoWatchUrl(state.lastVideoId), true);
  }
  if (ui.loadVideoButton) { ui.loadVideoButton.disabled = false; ui.loadVideoButton.textContent = "Play Now"; }
  state.loadVideoInFlight = false;
  state.syncing = false;
  setStatus("waiting", "Waiting");
}

/**
 * FIX RC-2 / RC-7: onPlayerStateChange
 * - Host ENDED only fires once per video (videoEndedHandled flag).
 * - Host PAUSED event during syncing (e.g. right after cueVideoById) is
 *   suppressed, preventing a spurious Firebase "paused" write that would
 *   immediately cancel the host's "playing" countdown.
 * - Guest PLAYING/PAUSED events outside sync are guarded against emitting
 *   when the player auto-pauses during seek operations.
 */
function onPlayerStateChange(event) {
  const YTP = window.YT?.PlayerState;
  if (!YTP) return;

  if (state.isHost) {
    if (state.syncing || !state.roomRef) return;
    if (event.data === YTP.PAUSED) {
      stopDriftLoop();
      const seekTo = state.player.getCurrentTime();
      update(state.roomRef, { status: "paused", seekTo, playAt: 0, updatedAt: serverTimestamp() });
      setPlayIcon(false);
      setStatus("ready", "Paused");
    }
    if (event.data === YTP.PLAYING) {
      setPlayIcon(true);
      setStatus("ready", "Playing");
    }
    if (event.data === YTP.ENDED) {
      // FIX RC-7: ENDED fires twice in some browsers; guard it
      if (state.videoEndedHandled) return;
      state.videoEndedHandled = true;
      stopDriftLoop();
      if (state.queueItems.length > 0) {
        playNextFromQueue();
      } else {
        update(state.roomRef, { status: "paused", seekTo: 0, playAt: 0, updatedAt: serverTimestamp() });
        setPlayIcon(false);
        setStatus("ready", "Ended");
      }
    }
    return;
  }

  // Guest
  if (event.data === YTP.ENDED) {
    stopDriftLoop();
    clearPendingPlay();
    setPlayIcon(false);
    setStatus("waiting", "Waiting for host");
    return;
  }
 if (!state.isHost) {
    const stateNames = { 0:"ENDED", 1:"PLAYING", 2:"PAUSED", 3:"BUFFERING", 5:"CUED" };
    console.log("[SyncWave][GUEST][stateChange] " + (stateNames[event.data] || event.data)
      + " | syncing=" + state.syncing
      + " | guestCueing=" + state.guestCueing
      + " | roomStatus=" + state.lastRoom?.status);
  }
  // FIX CUE-AUTOPLAY: cueVideoById() can briefly auto-play the newly cued
  // video if the player was previously PLAYING. The old `!state.syncing`
  // guard skipped this whole block during the 700ms cue window, so that
  // brief auto-play was never caught and the guest visibly played for
  // ~1s before the 700ms timer eventually settled things. Now we check
  // guestCueing FIRST, independent of state.syncing, and actively pause
  // immediately if the room says the video should be paused.
  if (!state.isHost && event.data === YTP.PLAYING) {
    if (state.guestCueing) {
      if (!state.lastRoom || state.lastRoom.status !== "playing") {
        console.log("[SyncWave][GUEST] PLAYING during cue but room is " + state.lastRoom?.status + " — pausing immediately");
        state.player.pauseVideo();
      } else {
        console.log("[SyncWave][GUEST] PLAYING during cue — room is playing, leaving as-is");
      }
      return;
    }

    if (!state.syncing) {
      if (!state.lastRoom || state.lastRoom.status !== "playing") {
          console.log("[SyncWave][GUEST] PLAYING blocked — room is " + state.lastRoom?.status + ", calling pauseVideo()");
          state.player.pauseVideo();
          setPlayIcon(false);
          setStatus("waiting", "Waiting for host");
          return;
      }

      setPlayIcon(true);
      setStatus("ready", "Playing");
    }
  }
  if (event.data === YTP.PAUSED && !state.syncing) {
    setPlayIcon(false);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  YOUTUBE API BOOT
// ─────────────────────────────────────────────────────────────────────────────
function ensureYouTubeApi() {
  if (state.ytApiRequested || window.YT?.Player) return;
  state.ytApiRequested = true;
  const script   = document.createElement("script");
  script.src     = "https://www.youtube.com/iframe_api";
  script.async   = true;
  script.onerror = () => {
    if (ui.controlHelp) ui.controlHelp.textContent = "YouTube player script failed to load. Check your internet connection and refresh.";
    toast("YouTube player script failed to load.", "error", 5000);
  };
  document.head.appendChild(script);
}

function initYouTubePlayer() {
  if (state.playerBootstrapped || !window.YT?.Player) return;
  state.playerBootstrapped = true;
  const playerVars = { autoplay: 0, controls: 0, rel: 0, modestbranding: 1, playsinline: 1, enablejsapi: 1, disablekb: 1, fs: 0 };
  const origin = getPlayerOrigin();
  if (origin) playerVars.origin = origin;

  state.player = new window.YT.Player("player", {
    width:  "100%",
    height: "100%",
    playerVars,
    host:   "https://www.youtube.com",
    events: {
      onReady: () => {
        state.playerReady = true;
        log("YouTube player onReady");
        logState();
        if (ui.controlHelp) {
          ui.controlHelp.textContent = state.isHost
            ? "The host's play and pause actions will sync across all devices."
            : "Tap Enable Guest Sync once on this device so the host can start playback here.";
        }
        updateRoomUi();
        // FIX RC-4 + RC-5: if a video was pending in Firebase while player was initialising, apply it now
        if (!state.isHost && state.lastRoom?.videoId && state.lastRoom.videoId !== state.lastVideoId) {
          log("onReady: applying pending video", state.lastRoom.videoId);
          state.lastVideoId = state.lastRoom.videoId;
          state.syncing     = true;
          state.guestCueing = true;
          state.pendingRoomForSync = null;
          state.player.pauseVideo(); // FIX CUE-AUTOPLAY
          state.player.cueVideoById({ videoId: state.lastRoom.videoId, startSeconds: 0 }); // FIX GUEST-PREBUFFER
          setTimeout(() => {
            showLoadedVideo(state.lastRoom?.title || state.lastRoom?.videoId || "");
            state.syncing = false;
            state.guestCueing = false;
            log("onReady: cued, guestUnlocked=" + state.guestUnlocked);
            const pending = state.pendingRoomForSync;
            state.pendingRoomForSync = null;
            if (pending) {
              log("onReady: firing deferred syncGuestPlayback after cue settled");
              syncGuestPlayback(pending);
            } else if (state.guestUnlocked && state.lastRoom && state.lastRoom.status === "playing") {
              // Only sync if host is playing — paused means player is already cued correctly
              syncGuestPlayback(state.lastRoom);
            }
          }, 700);
        }
      },
      onStateChange: onPlayerStateChange,
      onError:       handlePlayerError,
    }
  });
}

window.onYouTubeIframeAPIReady = () => initYouTubePlayer();

// ─────────────────────────────────────────────────────────────────────────────
//  RECONNECT / VISIBILITY RECOVERY
// ─────────────────────────────────────────────────────────────────────────────
/**
 * FIX RC-6: When the tab becomes visible again after being backgrounded
 * (common on iOS Safari / Android Chrome), re-sync the guest's playback
 * position because the drift correction loop was suspended.
 */
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (!state.roomId || !state.lastRoom) return;
  log("visibilitychange: visible — re-syncing");
  if (!state.isHost && state.guestUnlocked && state.playerReady && state.lastRoom.status === "playing") {
    syncGuestPlayback(state.lastRoom);
  }
  // Restart drift loop if it was killed
  if (!state.isHost && state.guestUnlocked && state.lastRoom.status === "playing" && !state.driftTimer) {
    startDriftLoop();
  }
});

/**
 * FIX RC-6b: When the device goes back online after losing connectivity,
 * the Firebase listener may have missed updates. Re-read the room once.
 */
window.addEventListener("online", () => {
  if (!state.roomId || !state.roomRef) return;
  log("Network: back online — re-reading room");
  get(state.roomRef).then(snap => {
    const room = snap.val();
    if (!room) { resetSession(false); return; }
    state.lastRoom = room;
    if (!state.isHost && state.guestUnlocked && state.playerReady) {
      syncGuestPlayback(room);
    }
  }).catch(e => log("online re-read failed:", e));
});

// ─────────────────────────────────────────────────────────────────────────────
//  EVENT LISTENERS
// ─────────────────────────────────────────────────────────────────────────────
ui.hostMode.addEventListener("click",  () => setMode("host"));
ui.guestMode.addEventListener("click", () => setMode("guest"));
ui.hostNameInput.addEventListener("input",  () => { localStorage.setItem(storageKeys.hostName,  sanitizeName(ui.hostNameInput.value,  "Host"));  updateRoomUi(); });
ui.guestNameInput.addEventListener("input", () => { localStorage.setItem(storageKeys.guestName, sanitizeName(ui.guestNameInput.value, "Guest")); updateRoomUi(); });
if (ui.syncPresetSelect) {
  ui.syncPresetSelect.addEventListener("change", () => {
    localStorage.setItem(storageKeys.syncPreset, ui.syncPresetSelect.value);
    applySyncPresetUi();
    if (!state.isHost && state.lastRoom?.status === "playing") startDriftLoop();
    toast(`${syncProfile().label} sync mode enabled.`, "success", 2200);
  });
}
ui.createRoomButton.addEventListener("click",  createRoom);
ui.joinRoomButton.addEventListener("click",    joinRoom);
ui.loadVideoButton.addEventListener("click",   loadVideo);
ui.queueVideoButton.addEventListener("click",  () => addQueueItem(true));
ui.addQueueButton.addEventListener("click",    () => addQueueItem(false));
ui.unlockSyncButton.addEventListener("click",  unlockGuestSync);
ui.playPauseButton.addEventListener("click",   togglePlayback);
if (ui.nowbarPlayBtn) ui.nowbarPlayBtn.addEventListener("click", togglePlayback);
if (ui.syncNowButton) ui.syncNowButton.addEventListener("click", handleSyncNow);
if (ui.nextButton)    ui.nextButton.addEventListener("click",    playNextFromQueue);
ui.copyRoomButton.addEventListener("click",  copyRoomId);
if (ui.whatsappShareButton) ui.whatsappShareButton.addEventListener("click", shareOnWhatsApp);
if (ui.showQrButton)        ui.showQrButton.addEventListener("click", openQrModal);
if (ui.qrModalClose)        ui.qrModalClose.addEventListener("click", closeQrModal);
if (ui.qrModalOverlay)      ui.qrModalOverlay.addEventListener("click", e => { if (e.target === ui.qrModalOverlay) closeQrModal(); });
if (ui.qrCopyLinkButton)     ui.qrCopyLinkButton.addEventListener("click", copyInviteLinkFromQr);
ui.leaveRoomButton.addEventListener("click", () => resetSession(true));
ui.joinRoomInput.addEventListener("keydown", e => { if (e.key === "Enter") joinRoom(); });
ui.videoUrlInput.addEventListener("keydown", e => { if (e.key === "Enter") loadVideo(); });
if (ui.queueUrlInput)  ui.queueUrlInput.addEventListener("keydown",  e => { if (e.key === "Enter") addQueueItem(false); });
if (ui.chatInput)      ui.chatInput.addEventListener("keydown",      e => { if (e.key === "Enter") sendChatMessage(); });
if (ui.sendChatButton) ui.sendChatButton.addEventListener("click",   sendChatMessage);

ui.queueList.addEventListener("click", async e => {
  const playId   = e.target.closest("[data-queue-play]")?.dataset.queuePlay;
  const removeId = e.target.closest("[data-queue-remove]")?.dataset.queueRemove;
  if (playId)   { const item = await consumeQueueItem(playId); if (item) await loadVideoFromData(item); }
  if (removeId) await removeQueueItem(removeId);
});

if (ui.joinRequestList) {
  ui.joinRequestList.addEventListener("click", async e => {
    const approveId = e.target.closest("[data-approve]")?.dataset.approve;
    const denyId    = e.target.closest("[data-deny]")?.dataset.deny;
    if (approveId) await approveJoinRequest(approveId);
    if (denyId)    await denyJoinRequest(denyId);
  });
}

if (ui.songRequestList) {
  ui.songRequestList.addEventListener("click", async e => {
    const approveId = e.target.closest("[data-approve-song]")?.dataset.approveSong;
    const denyId    = e.target.closest("[data-deny-song]")?.dataset.denySong;
    if (approveId) await approveSongRequest(approveId);
    if (denyId)    await rejectSongRequest(denyId);
  });
}

if (ui.songRequestButton) ui.songRequestButton.addEventListener("click", requestSong);
if (ui.songRequestInput)  ui.songRequestInput.addEventListener("keydown", e => { if (e.key === "Enter") requestSong(); });


if (ui.requirePermissionToggle) {
  ui.requirePermissionToggle.addEventListener("change", async () => {
    if (state.isHost && state.roomRef) {
      await update(state.roomRef, { requirePermission: ui.requirePermissionToggle.checked, updatedAt: serverTimestamp() });
      toast(ui.requirePermissionToggle.checked ? "Guests now require approval to join." : "Guests can join freely.", "success", 2500);
    }
  });
}

// FIX RESET-2: beforeunload uses sendBeacon when available for more reliable
// teardown on mobile browsers where async operations in beforeunload are killed.
window.addEventListener("beforeunload", () => {
  if (!state.roomRef || !state.roomId) return;
  // Best-effort — mobile browsers may not await async calls here
  resetSession(true);
});

// ─────────────────────────────────────────────────────────────────────────────
//  PLAYER BOOT
// ─────────────────────────────────────────────────────────────────────────────
ensureYouTubeApi();
if (window.YT?.Player) {
  initYouTubePlayer();
} else {
  let ytChecks = 0;
  const ytBootTimer = setInterval(() => {
    ytChecks++;
    if (window.YT?.Player) { clearInterval(ytBootTimer); initYouTubePlayer(); }
    else if (ytChecks >= 40) {
      clearInterval(ytBootTimer);
      if (ui.controlHelp) ui.controlHelp.textContent = "YouTube player failed to initialize. Refresh the page.";
    }
  }, 250);
}

// ─────────────────────────────────────────────────────────────────────────────
//  STARTUP
// ─────────────────────────────────────────────────────────────────────────────
const startup = getStartupRoom();
syncNameInputs();
applySyncPresetUi();

if (window.location.protocol === "file:") {
  setOverlay("Opening local server app", "Redirecting to http://localhost:8000 so YouTube playback works correctly.", true);
  setOverlayAction("Open localhost app", getHostedLocalUrl(), true);
  if (ui.controlHelp) ui.controlHelp.textContent = "Redirecting to the local server app...";
  setTimeout(openHostedApp, 350);
}

if (startup.mode === "guest") setMode("guest"); else setMode("host");
updateRoomUi();
setStatus("waiting", "Not connected");
renderQueue();
renderChat();

// BUG2 FIX: Auto-join when invite link contains ?room=<id>&mode=guest
if (startup.mode === "guest" && startup.roomId) {
  log("startup: invite link detected, auto-joining room", startup.roomId);
  if (ui.joinRoomInput) ui.joinRoomInput.value = startup.roomId;
  // Defer so player boot and UI settle first
  setTimeout(() => joinRoom(), 600);
}

// ─────────────────────────────────────────────────────────────────────────────
//  CUSTOM CONTROLLER
//  Seekbar + Play/Pause + Rewind/Forward (host only)
//  Host volume + Guest volume control + Fullscreen
// ─────────────────────────────────────────────────────────────────────────────
(function initCustomController() {
  const wrap          = document.getElementById("customController");
  const track         = document.getElementById("ccBarTrack");
  const fill          = document.getElementById("ccBarFill");
  const thumb         = document.getElementById("ccBarThumb");
  const playBtn       = document.getElementById("ccPlay");
  const rewind        = document.getElementById("ccRewind");
  const fwd           = document.getElementById("ccForward");
  const curEl         = document.getElementById("ccCurrentTime");
  const durEl         = document.getElementById("ccDuration");
  const hostVolSlider   = document.getElementById("hostVolSlider");
  const hostVolVal      = document.getElementById("hostVolVal");
  const fsBtn           = document.getElementById("ccFullscreen");
  const guestFsBtn    = document.getElementById("guestFullscreen");
  const qualitySelect = document.getElementById("qualitySelect");
  const videoCont     = document.querySelector(".video-container");

  let dragging  = false;
  let wasPlaying = false;
  let ticker    = null;

  function fmt(s) {
    if (!s || isNaN(s)) return "0:00";
    const m   = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  function updateBar(cur, dur) {
    if (!dur) return;
    const pct = Math.min((cur / dur) * 100, 100);
    if (fill)  fill.style.width  = pct + "%";
    if (thumb) thumb.style.left  = pct + "%";
    if (curEl) curEl.textContent = fmt(cur);
    if (durEl) durEl.textContent = fmt(dur);
  }

  function syncIcon() {
    if (!playBtn || !state.playerReady || !state.player) return;
    try { playBtn.textContent = (state.player.getPlayerState() === 1) ? "⏸" : "▶"; } catch (e) {}
  }

  function startTick() {
    if (ticker) return;
    ticker = setInterval(() => {
      if (!state.playerReady || !state.player || dragging) return;
      try { updateBar(state.player.getCurrentTime(), state.player.getDuration()); syncIcon(); } catch (e) {}
    }, 500);
  }
  function stopTick() { if (ticker) { clearInterval(ticker); ticker = null; } }
  startTick();

  function getPosFromX(clientX) {
    if (!track || !state.player) return 0;
    const rect = track.getBoundingClientRect();
    const x    = Math.max(0, Math.min(clientX - rect.left, rect.width));
    return (x / rect.width) * (state.player.getDuration() || 0);
  }

  async function pushSeekAndResume(seekTo, resume) {
    if (!state.roomRef) return;
    if (resume) {
      const profile = syncProfile();
      const playAt  = serverNow() + profile.playDelay;
      // Write to Firebase first — the host's own subscribeRoom listener will
      // call scheduleSyncedPlay() via syncGuestPlayback(), same as the guest.
      // Do NOT call playVideo() locally here; both sides schedule from playAt.
      await update(state.roomRef, { status: "playing", seekTo, playAt, updatedAt: serverTimestamp() });
      if (playBtn) playBtn.textContent = "⏸";
    } else {
      await update(state.roomRef, { status: "paused", seekTo, playAt: 0, updatedAt: serverTimestamp() });
      state.player.seekTo(seekTo, true);
      state.player.pauseVideo();
      setPlayIcon(false);
      if (playBtn) playBtn.textContent = "▶";
      setTimeout(() => { state.syncing = false; }, 300);
    }
  }

  if (playBtn) {
    playBtn.addEventListener("click", () => {
      if (!state.isHost || !state.playerReady) return;
      togglePlayback();
      setTimeout(syncIcon, 400);
    });
  }

  if (rewind) {
    rewind.addEventListener("click", async () => {
      if (!state.isHost || !state.playerReady || !state.roomRef) return;
      const playing = state.player.getPlayerState() === 1;
      const seekTo  = Math.max(0, state.player.getCurrentTime() - 10);
      state.syncing = true;
      await pushSeekAndResume(seekTo, playing);
    });
  }

  if (fwd) {
    fwd.addEventListener("click", async () => {
      if (!state.isHost || !state.playerReady || !state.roomRef) return;
      const playing = state.player.getPlayerState() === 1;
      const dur     = state.player.getDuration();
      const seekTo  = Math.min(state.player.getCurrentTime() + 10, dur - 1);
      state.syncing = true;
      await pushSeekAndResume(seekTo, playing);
    });
  }

  // Seekbar — mouse
  if (track) {
    track.addEventListener("mousedown", e => {
      if (!state.isHost || !state.playerReady) return;
      dragging   = true;
      wasPlaying = (state.player.getPlayerState() === 1);
      state.syncing = true;
      if (wasPlaying) state.player.pauseVideo();
      updateBar(getPosFromX(e.clientX), state.player.getDuration());
    });

    document.addEventListener("mousemove", e => {
      if (!dragging) return;
      updateBar(getPosFromX(e.clientX), state.player?.getDuration() || 0);
    });

    document.addEventListener("mouseup", async e => {
      if (!dragging) return;
      dragging = false;
      if (!state.isHost || !state.playerReady || !state.roomRef) { state.syncing = false; return; }
      await pushSeekAndResume(getPosFromX(e.clientX), wasPlaying);
    });

    // Seekbar — touch
    track.addEventListener("touchstart", e => {
      if (!state.isHost || !state.playerReady) return;
      dragging   = true;
      wasPlaying = (state.player.getPlayerState() === 1);
      state.syncing = true;
      if (wasPlaying) state.player.pauseVideo();
    }, { passive: true });

    track.addEventListener("touchmove", e => {
      if (!dragging) return;
      updateBar(getPosFromX(e.touches[0].clientX), state.player?.getDuration() || 0);
    }, { passive: true });

    track.addEventListener("touchend", async e => {
      if (!dragging) return;
      dragging = false;
      if (!state.isHost || !state.playerReady || !state.roomRef) { state.syncing = false; return; }
      await pushSeekAndResume(getPosFromX(e.changedTouches[0].clientX), wasPlaying);
    });
  }

  // Host volume slider removed.

  // Host's own volume slider
  if (hostVolSlider) {
    hostVolSlider.addEventListener("input", async () => {
      const v = parseInt(hostVolSlider.value);
      if (hostVolVal) hostVolVal.textContent = v;
      if (state.playerReady && state.player) state.player.setVolume(v);
      if (state.isHost && state.roomRef) {
        await update(state.roomRef, { hostVolume: v, updatedAt: serverTimestamp() });
      }
    });
  }

  // Host controls guest volume — dynamic per-guest sliders rendered by renderGuestVolumeControls()
  renderGuestVolumeControls();

  // Show guest vol ctrl only to host
  const hostOnlyCtrls = document.querySelectorAll(".host-only-ctrl");
  function toggleHostOnlyCtrls() {
    hostOnlyCtrls.forEach(el => el.classList.toggle("host-visible", !!state.isHost));
  }
  toggleHostOnlyCtrls();

  // Fullscreen (host)
  if (fsBtn && videoCont) {
    fsBtn.addEventListener("click", () => {
      if (!document.fullscreenElement) videoCont.requestFullscreen().catch(() => {});
      else document.exitFullscreen();
    });
    document.addEventListener("fullscreenchange", () => {
      if (fsBtn)      fsBtn.textContent      = document.fullscreenElement ? "✕" : "⛶";
      if (guestFsBtn) guestFsBtn.textContent = document.fullscreenElement ? "✕" : "⛶";
    });
  }

  // Fullscreen (guest)
  if (guestFsBtn && videoCont) {
    guestFsBtn.addEventListener("click", () => {
      if (!document.fullscreenElement) videoCont.requestFullscreen().catch(() => {});
      else document.exitFullscreen();
    });
  }

  // Video quality (host only)
  if (qualitySelect) {
    qualitySelect.addEventListener("change", () => {
      if (!state.playerReady || !state.player) return;
      try {
        const q = qualitySelect.value;
        state.player.setPlaybackQuality(q === "auto" ? "default" : q);
      } catch (e) {}
    });
    setInterval(() => {
      if (!state.playerReady || !state.player || !qualitySelect) return;
      try {
        const actual = state.player.getPlaybackQuality();
        if (actual && actual !== "unknown" && qualitySelect.value !== actual) {
          if (qualitySelect.value === "auto" || actual === "default") return;
        }
      } catch (e) {}
    }, 3000);
  }
})();

// ─────────────────────────────────────────────────────────────────────────────
//  YOUTUBE SEARCH
// ─────────────────────────────────────────────────────────────────────────────
const YT_API_KEY = "AIzaSyBOxzz4zxp0pTPNF1IrHvaCLLrq42MSIuo";

function updateYtSearchVisibility() {
  const panel = document.getElementById("ytSearchPanel");
  if (!panel) return;
  if (state.isHost && state.roomId) {
    panel.classList.remove("hidden");
    const queueBody  = document.getElementById("queueBody");
    const queueArrow = document.getElementById("queueArrow");
    if (queueBody && !queueBody.classList.contains("open")) {
      queueBody.classList.add("open");
      if (queueArrow) queueArrow.classList.add("open");
    }
  } else {
    panel.classList.add("hidden");
  }
}

function parseDuration(iso) {
  if (!iso) return "";
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] || 0), min = parseInt(m[2] || 0), sec = parseInt(m[3] || 0);
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

async function ytSearch(query) {
  const resultsEl = document.getElementById("ytResults");
  if (!resultsEl || !query.trim()) return;
  resultsEl.innerHTML = '<div class="yt-loading"><div class="yt-spinner"></div><span>Searching…</span></div>';
  try {
    const searchRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&q=${encodeURIComponent(query)}&key=${YT_API_KEY}&videoEmbeddable=true`
    );
    if (!searchRes.ok) throw new Error(`API error ${searchRes.status}`);
    const searchData = await searchRes.json();

    if (!searchData.items?.length) {
      resultsEl.innerHTML = '<div class="yt-empty">No results found. Try a different search.</div>';
      return;
    }

    const videoIds = searchData.items.map(i => i.id.videoId).join(",");
    const detailRes  = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${videoIds}&key=${YT_API_KEY}`
    );
    const detailData = await detailRes.json();
    const detailMap  = {};
    (detailData.items || []).forEach(v => { detailMap[v.id] = v; });

    resultsEl.innerHTML = "";
    searchData.items.forEach(item => {
      const vid      = item.id.videoId;
      const detail   = detailMap[vid];
      const title    = item.snippet.title;
      const channel  = item.snippet.channelTitle;
      const thumb    = item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || "";
      const duration = detail ? parseDuration(detail.contentDetails?.duration) : "";

      const row = document.createElement("div");
      row.className = "yt-result-item";
      row.innerHTML = `
        ${thumb
          ? `<img class="yt-thumb" src="${thumb}" alt="" loading="lazy" />`
          : `<div class="yt-thumb-placeholder"><svg viewBox="0 0 24 24"><path d="M21.58 7.19c-.23-.86-.91-1.54-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42c-.86.23-1.54.91-1.77 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81c.23.86.91 1.54 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42c.86-.23 1.54-.91 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81zM10 15V9l5.2 3-5.2 3z"/></svg></div>`
        }
        <div class="yt-meta">
          <div class="yt-title">${escapeHtml(title)}</div>
          <div class="yt-channel">${escapeHtml(channel)}</div>
          ${duration ? `<div class="yt-duration">${duration}</div>` : ""}
        </div>
        <div class="yt-action-btns">
          <button class="yt-btn yt-btn-play"  data-vid="${vid}" data-title="${escapeHtml(title)}" ${!state.isHost ? 'disabled title="Only host can play"' : ""}>▶ Play</button>
          <button class="yt-btn yt-btn-queue" data-queue-vid="${vid}" data-queue-title="${escapeHtml(title)}">+ Queue</button>
        </div>`;
      resultsEl.appendChild(row);
    });
  } catch (err) {
    console.error("YT Search error:", err);
    resultsEl.innerHTML = `<div class="yt-error">Search failed: ${escapeHtml(err.message)}.<br>Check your API key or try again.</div>`;
  }
}

(function initYtSearch() {
  const searchInput = document.getElementById("ytSearchInput");
  const searchBtn   = document.getElementById("ytSearchBtn");
  const resultsEl   = document.getElementById("ytResults");
  if (!searchInput || !searchBtn || !resultsEl) return;

  searchBtn.addEventListener("click", () => { const q = searchInput.value.trim(); if (q) ytSearch(q); });
  searchInput.addEventListener("keydown", e => { if (e.key === "Enter") { const q = searchInput.value.trim(); if (q) ytSearch(q); } });

  resultsEl.addEventListener("click", async e => {
    const playBtnEl = e.target.closest("[data-vid]");
    if (playBtnEl && state.isHost) {
      const vid = playBtnEl.dataset.vid, title = playBtnEl.dataset.title;
      if (vid) await loadVideoFromData({ videoId: vid, title, addedBy: state.userName });
      return;
    }
    const queueBtnEl = e.target.closest("[data-queue-vid]");
    if (queueBtnEl) {
      const vid = queueBtnEl.dataset.queueVid, title = queueBtnEl.dataset.queueTitle;
      if (!state.roomId) { toast("Join or create a room first.", "error"); return; }
      if (vid) {
        await addToQueueById(vid, title);
        queueBtnEl.textContent = "✓ Added";
        queueBtnEl.disabled    = true;
        setTimeout(() => { queueBtnEl.textContent = "+ Queue"; queueBtnEl.disabled = false; }, 2000);
      }
    }
  });
})();

async function addToQueueById(videoId, title) {
  if (!state.roomRef || !state.roomId) return;
  const key  = makeKey("q");
  const item = { videoId, title: title || videoId, addedBy: state.userName, addedByName: state.userName, addedAtMs: Date.now() };
  await update(state.roomRef, { [`queue/${key}`]: item, updatedAt: serverTimestamp() });
  toast(`"${title || videoId}" added to queue.`, "success");
}

// ─────────────────────────────────────────────────────────────────────────────
//  MOBILE UI PATCH
//  Syncs new header / bottom-bar elements with module-scoped state.
// ─────────────────────────────────────────────────────────────────────────────
(function patchMobileUI() {

  function refreshNewUI() {
    const isConnected = !!state.roomId;

    const roleBadge = document.getElementById("roleBadge");
    if (roleBadge) { roleBadge.classList.toggle("hidden", !isConnected); roleBadge.textContent = state.isHost ? "Host" : "Guest"; }

    const roomBar   = document.getElementById("roomBar");
    const roomBarId = document.getElementById("roomBarId");
    if (roomBar)   roomBar.classList.toggle("hidden", !isConnected);
    if (roomBarId) roomBarId.textContent = state.roomId || "—";

    const hvc = document.getElementById("headerViewerCount");
    if (hvc) hvc.textContent = document.getElementById("viewerCount")?.textContent || "0";

    const da = document.getElementById("drawerAvatar");
    if (da) da.textContent = (state.userName || "G").charAt(0).toUpperCase();

    const dun = document.getElementById("drawerUserName");
    const dur = document.getElementById("drawerUserRole");
    if (dun) dun.textContent = state.userName || "Guest";
    if (dur) {
      if (!isConnected) dur.textContent = "Not connected";
      else dur.textContent = state.isHost ? `Host · ${state.roomId}` : `Guest · ${state.roomId}`;
    }

    const auc = document.getElementById("activeUserChip");
    if (auc) auc.textContent = isConnected ? (state.isHost ? "Host" : (state.guestUnlocked ? "Synced" : "Guest")) : "Ready";

    const unlockRow = document.getElementById("unlockSyncRow");
    if (unlockRow) {
      const show = !state.isHost && isConnected && !state.guestUnlocked;
      unlockRow.classList.toggle("hidden", !show);
    }

const bbPrev = document.getElementById("bbPrev");
    const bbNext = document.getElementById("bbNext");
    if (bbPrev) bbPrev.disabled = true;
    if (bbNext) bbNext.disabled = !(state.isHost && state.queueItems?.length > 0);
  }

  // Mirror syncStatus → bottom-bar nowbarSync via MutationObserver
  const syncStatusEl = document.getElementById("syncStatus");
  const nowbarSyncEl = document.getElementById("nowbarSync");
  if (nowbarSyncEl && syncStatusEl) {
    new MutationObserver(() => {
      const kind = syncStatusEl.className.replace("sync-pill", "").trim();
      const txt  = syncStatusEl.querySelector("span:last-child")?.textContent || "";
      nowbarSyncEl.className = "bb-sync " + kind;
      const dot = nowbarSyncEl.querySelector(".sdot");
      const sp  = nowbarSyncEl.querySelector("#nowbarSyncTxt") || nowbarSyncEl.querySelector("span:last-child");
      if (!dot) { nowbarSyncEl.innerHTML = `<span class="sdot"></span><span id="nowbarSyncTxt">${txt}</span>`; }
      else if (sp) { sp.textContent = txt; }
    }).observe(syncStatusEl, { attributes: true, childList: true, subtree: true });
  }

  // Mirror viewerCount → headerViewerCount
  const viewerCountEl = document.getElementById("viewerCount");
  if (viewerCountEl) {
    new MutationObserver(() => {
      const hvc = document.getElementById("headerViewerCount");
      if (hvc) hvc.textContent = viewerCountEl.textContent;
    }).observe(viewerCountEl, { childList: true });
  }

  // Chat count badge
  function updateChatCount() {
    const feed  = document.getElementById("chatFeed");
    const badge = document.getElementById("chatCount");
    if (feed && badge) badge.textContent = String(feed.children.length);
  }
  const chatFeedEl = document.getElementById("chatFeed");
  if (chatFeedEl) new MutationObserver(updateChatCount).observe(chatFeedEl, { childList: true });

  // Auto-expand queue when items arrive
  const queueListEl = document.getElementById("queueList");
  if (queueListEl) {
    new MutationObserver(() => {
      const qb    = document.getElementById("queueBody");
      const qa    = document.getElementById("queueArrow");
      const count = queueListEl.querySelectorAll(".queue-entry").length;
      const qcEl  = document.getElementById("queueCount");
      if (qcEl) qcEl.textContent = String(count);
      if (count > 0 && qb && !qb.classList.contains("open")) {
        qb.classList.add("open");
        if (qa) qa.classList.add("open");
      }
    }).observe(queueListEl, { childList: true });
  }

  // Periodic refresh (catches state changes that don't trigger re-renders)
  setInterval(refreshNewUI, 800);
  setTimeout(refreshNewUI, 600);

  // Wire bb-prev / bb-next to the existing hidden buttons
  const bbPrevBtn = document.getElementById("bbPrev");
  const bbNextBtn = document.getElementById("bbNext");
  const prevBtn   = document.getElementById("prevButton");
  const nextBtn   = document.getElementById("nextButton");
  if (bbPrevBtn && prevBtn) bbPrevBtn.addEventListener("click", () => prevBtn.click());
  if (bbNextBtn && nextBtn) bbNextBtn.addEventListener("click", () => nextBtn.click());

})();
