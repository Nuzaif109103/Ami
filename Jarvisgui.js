const API_URL = "http://127.0.0.1:5000/api/chat";

const conversationEl = document.getElementById("conversation");
const inputEl = document.getElementById("input");
const sendBtn = document.getElementById("sendBtn");
const newChatBtn = document.getElementById("newChatBtn");
const micBtn = document.getElementById("micBtn");
const recordingIndicator = document.getElementById("recordingIndicator");
const copyBtn = document.getElementById("copyBtn");
const imageBtn = document.getElementById("imageBtn");
const uploadBtn = document.getElementById("uploadBtn");
// const loginTopBtn = document.getElementById("loginTopBtn"); // removed use
const modelSelector = document.getElementById("modelSelector");
let emptyStateEl = document.getElementById("emptyState");

let pending = false;
let recognition = null;
let lastResponse = "";
let ttsEnabled = false;
let isPremiumUser = localStorage.getItem("axiomPremium") === "true";

/* ========= CHAT SESSION STORAGE (LOCALSTORAGE) ========= */
let currentSessionId = null;
let sessions = {}; // { id: { id, title, messages: [{role,text,ts}], createdAt } }

function loadSessions() {
  try {
    const raw = localStorage.getItem("axiomSessions");
    sessions = raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error("Failed to load sessions", e);
    sessions = {};
  }
}

function saveSessions() {
  localStorage.setItem("axiomSessions", JSON.stringify(sessions));
}

function createNewSession(firstUserText) {
  const id = Date.now().toString();
  const title = firstUserText.slice(0, 40) || "New chat";
  sessions[id] = {
    id,
    title,
    messages: [],
    createdAt: new Date().toISOString(),
  };
  currentSessionId = id;
  saveSessions();
  renderSessionList();
}

function appendMessageToSession(role, text) {
  if (!currentSessionId) return;
  const session = sessions[currentSessionId];
  if (!session) return;
  session.messages.push({
    role,
    text,
    ts: Date.now(),
  });
  saveSessions();
}

/* ========= SIDEBAR TOGGLE ========= */
const sidebarToggle = document.querySelector(".ai-sidebar-toggle");
const sidebar = document.querySelector(".ai-sidebar");
const main = document.querySelector(".main");

if (sidebarToggle && sidebar) {
  sidebarToggle.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("is-open");
    if (main) {
      main.classList.toggle("sidebar-open", isOpen);
    }
  });
}

/* ========= SIDEBAR NAV (CHAT / PROJECTS / ANALYTICS / SETTINGS) ========= */
const chatBtn = document.getElementById("chatBtn");
const projectsBtn = document.getElementById("projectsBtn");
const analyticsBtn = document.getElementById("analyticsBtn");
const settingsBtn = document.getElementById("settingsBtn");
const chatHistoryList = document.getElementById("chatHistoryList");

function setActiveNav(activeBtn) {
  document.querySelectorAll(".ai-nav-item").forEach(btn => {
    btn.classList.remove("active");
  });
  if (activeBtn) activeBtn.classList.add("active");
}

function showChatView() {
  conversationEl.innerHTML = `
    <div id="emptyState" class="conversation-empty">
      Ask AXIOM anything – code, research, decisions.<br>
      <small style="color: var(--text-muted);">Voice + Analysis ready.</small>
    </div>
  `;
  emptyStateEl = document.getElementById("emptyState");
}

function showProjectsView() {
  conversationEl.innerHTML = `
    <div class="projects-section" style="padding: 40px 0; max-width: 800px; margin: 0 auto;">
      <h2 style="font-size: 28px; font-weight: 800; margin-bottom: 16px; background: linear-gradient(135deg, #38bdf8, #7c3aed); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">📁 Projects</h2>
      <p style="color: #94a3b8; font-size: 16px; margin-bottom: 32px;">Coming soon: Code projects, file management, and collaboration.</p>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px; margin-top: 32px;">
        <div style="background: rgba(56,189,248,0.1); padding: 24px; border-radius: 16px; border-left: 4px solid #38bdf8; backdrop-filter: blur(10px);">
          <h3 style="font-size: 18px; margin-bottom: 12px; color: #38bdf8;">🚀 New Project</h3>
          <p style="color: #94a3b8; margin-bottom: 16px;">Create code projects with Git integration.</p>
          <button onclick="createNewProject()" style="background: linear-gradient(135deg, #38bdf8, #0ea5e9); color: white; border: none; padding: 12px 24px; border-radius: 12px; cursor: pointer; font-weight: 600;">New Project</button>
        </div>
        <div style="background: rgba(16,185,129,0.1); padding: 24px; border-radius: 16px; border-left: 4px solid #10b981; backdrop-filter: blur(10px);">
          <h3 style="font-size: 18px; margin-bottom: 12px; color: #10b981;">👥 Collaboration</h3>
          <p style="color: #94a3b8; margin-bottom: 16px;">Real-time editing and team workspaces.</p>
          <span style="background: rgba(16,185,129,0.2); padding: 6px 12px; border-radius: 20px; font-size: 12px; color: #10b981;">Coming Soon</span>
        </div>
      </div>
    </div>
  `;
}

function showAnalyticsView() {
  conversationEl.innerHTML = `
    <div class="analytics-section" style="padding: 40px 0; max-width: 1000px; margin: 0 auto;">
      <h2 style="font-size: 28px; font-weight: 800; margin-bottom: 32px; background: linear-gradient(135deg, #38bdf8, #7c3aed); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">📊 Analytics</h2>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; margin-bottom: 40px;">
        <div style="background: rgba(16,185,129,0.2); padding: 32px; border-radius: 20px; text-align: center; backdrop-filter: blur(10px); border: 1px solid rgba(16,185,129,0.3);">
          <div style="font-size: 36px; font-weight: 800; color: #10b981; margin-bottom: 8px;">${Math.floor(Math.random() * 200) + 100}</div>
          <div style="font-size: 14px; color: #6b7280;">Messages Today</div>
        </div>
        <div style="background: rgba(56,189,248,0.2); padding: 32px; border-radius: 20px; text-align: center; backdrop-filter: blur(10px); border: 1px solid rgba(56,189,248,0.3);">
          <div style="font-size: 36px; font-weight: 800; color: #38bdf8; margin-bottom: 8px;">${(Math.random() * 15 + 85).toFixed(1)}%</div>
          <div style="font-size: 14px; color: #6b7280;">Model Accuracy</div>
        </div>
        <div style="background: rgba(245,158,11,0.2); padding: 32px; border-radius: 20px; text-align: center; backdrop-filter: blur(10px); border: 1px solid rgba(245,158,11,0.3);">
          <div style="font-size: 36px; font-weight: 800; color: #f59e0b; margin-bottom: 8px;">₹${Math.floor(Math.random() * 2000 + 1000)}</div>
          <div style="font-size: 14px; color: #6b7280;">Saved This Month</div>
        </div>
      </div>
    </div>
  `;
}

function showSettingsView() {
  conversationEl.innerHTML = `
    <div class="settings-section" style="padding: 40px 0; max-width: 800px; margin: 0 auto;">
      <h2 style="font-size: 28px; font-weight: 800; margin-bottom: 32px; background: linear-gradient(135deg, #38bdf8, #7c3aed); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">⚙️ Settings</h2>
      
      <div style="background: rgba(20,25,50,0.5); padding: 24px; border-radius: 16px; margin-bottom: 24px; border: 1px solid rgba(56,189,248,0.3); backdrop-filter: blur(10px);">
        <h3 style="font-size: 18px; margin-bottom: 12px; color: #38bdf8;">🤖 Model Preference</h3>
        <p>Current: <strong>${modelSelector ? modelSelector.value : "llama-3.1-8b-instant"}</strong></p>
        <p>Premium Status: <strong>${isPremiumUser ? "✅ PRO Active" : "❌ Upgrade Required"}</strong></p>
      </div>

      <div style="background: rgba(20,25,50,0.5); padding: 24px; border-radius: 16px; margin-bottom: 24px; border: 1px solid rgba(16,185,129,0.3); backdrop-filter: blur(10px);">
        <h3 style="font-size: 18px; margin-bottom: 12px; color: #10b981;">🎤 Voice Settings</h3>
        <label style="display: flex; align-items: center; gap: 12px; font-size: 15px;">
          <input type="checkbox" id="ttsToggle" ${ttsEnabled ? "checked" : ""}>
          Enable Text-to-Speech
        </label>
      </div>

      <div style="background: rgba(20,25,50,0.5); padding: 24px; border-radius: 16px; margin-bottom: 24px; border: 1px solid rgba(245,158,11,0.3); backdrop-filter: blur(10px);">
        <h3 style="font-size: 18px; margin-bottom: 12px; color: #f59e0b;">👤 Account</h3>
        <p>Plan: <strong>${isPremiumUser ? "Premium PRO" : "Free"}</strong></p>
        ${
          !isPremiumUser
            ? `<button onclick="upgradePremium('799', null)" style="background: linear-gradient(135deg, #38bdf8, #0ea5e9); color: white; border: none; padding: 12px 24px; border-radius: 12px; cursor: pointer; font-weight: 600; margin-top: 12px;">Upgrade to PRO ₹799</button>`
            : ""
        }
      </div>
    </div>
  `;
}

/* Sidebar nav click bindings */
if (chatBtn) {
  chatBtn.addEventListener("click", () => {
    setActiveNav(chatBtn);
    showChatView();
  });
}
if (projectsBtn) {
  projectsBtn.addEventListener("click", () => {
    setActiveNav(projectsBtn);
    showProjectsView();
  });
}
if (analyticsBtn) {
  analyticsBtn.addEventListener("click", () => {
    setActiveNav(analyticsBtn);
    showAnalyticsView();
  });
}
if (settingsBtn) {
  settingsBtn.addEventListener("click", () => {
    setActiveNav(settingsBtn);
    showSettingsView();
  });
}

/* ========= CHAT HISTORY RENDERING ========= */
function renderSessionList() {
  if (!chatHistoryList) return;
  chatHistoryList.innerHTML = "";

  const ids = Object.keys(sessions).sort((a, b) =>
    sessions[b].createdAt.localeCompare(sessions[a].createdAt)
  );

  ids.forEach(id => {
    const sess = sessions[id];
    const btn = document.createElement("button");
    btn.className =
      "chat-history-item" + (id === currentSessionId ? " active" : "");
    btn.textContent = sess.title || "Untitled chat";
    btn.onclick = () => loadSession(id);
    chatHistoryList.appendChild(btn);
  });
}

function loadSession(id) {
  const session = sessions[id];
  if (!session) return;
  currentSessionId = id;

  conversationEl.innerHTML = "";
  emptyStateEl = null;

  session.messages.forEach(msg => {
    addMessage(msg.role, msg.text);
  });

  renderSessionList();
}

function createNewProject() {
  addMessage(
    "assistant",
    "🚀 New project creation coming soon! Stay tuned for Git integration and real-time collaboration."
  );
}

/* ========= TEXT-TO-SPEECH + AVATAR ========= */
const avatarEl = document.getElementById("axiomAvatar");
const synth = window.speechSynthesis;
let speakingUtterance = null;

function speakText(text) {
  if (!synth || !text || !ttsEnabled) return;
  if (synth.speaking) synth.cancel();

  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 1.02;
  utter.pitch = 1.0;
  utter.lang = "en-US";

  utter.onstart = () => {
    if (avatarEl) avatarEl.classList.add("speaking");
  };
  utter.onend = utter.onerror = () => {
    if (avatarEl) avatarEl.classList.remove("speaking");
  };

  speakingUtterance = utter;
  synth.speak(utter);
}

/* ========= BASIC CHAT RENDER ========= */
function addMessage(role, text) {
  if (emptyStateEl && role !== "error") {
    emptyStateEl.remove();
    emptyStateEl = null;
  }

  const row = document.createElement("div");
  row.className = "message-row " + (role === "user" ? "user" : "assistant");

  const bubble = document.createElement("div");
  bubble.className =
    "message-bubble " + (role === "user" ? "user" : "assistant");
  bubble.textContent = text;

  row.appendChild(bubble);
  conversationEl.appendChild(row);
  conversationEl.scrollTop = conversationEl.scrollHeight;

  if (role === "assistant") {
    lastResponse = text;
  }

  if (currentSessionId && role !== "error") {
    appendMessageToSession(role, text);
  }
}

/* ========= PREMIUM MODAL ========= */
function showPremiumModal(price) {
  const modal = document.createElement("div");
  modal.className = "premium-modal";
  modal.innerHTML = `
    <div class="premium-box">
      <button class="close-btn" onclick="this.closest('.premium-modal').remove()">×</button>
      <div class="premium-title">👑 PREMIUM REQUIRED</div>
      <div class="premium-subtitle">Unlock ${
        price === "799" ? "AXIOM 2.10" : "AXIOM 3.10"
      }</div>
      <div class="premium-plans">
        <div class="premium-plan">
          <div class="plan-name">PRO</div>
          <div class="plan-price">₹799<span>/yr</span></div>
          <ul class="plan-features">
            <li>AXIOM 2.10 (Llama 3.3 70B)</li>
            <li>Priority responses</li>
            <li>Unlimited images</li>
          </ul>
          <button class="upgrade-btn" onclick="upgradePremium('799', this.closest('.premium-modal'))">UPGRADE ₹799</button>
        </div>
        <div class="premium-plan plan-pro">
          <div class="plan-name">PRO MAX</div>
          <div class="plan-price">₹6,599<span>/yr</span></div>
          <ul class="plan-features">
            <li>AXIOM 3.10 (Llama 4 Scout)</li>
            <li>All PRO features</li>
            <li>10x Faster API</li>
            <li>Priority support</li>
          </ul>
          <button class="upgrade-btn" onclick="upgradePremium('6599', this.closest('.premium-modal'))">UPGRADE ₹6,599</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function upgradePremium(planPrice, modal) {
  localStorage.setItem("axiomPremium", "true");
  localStorage.setItem("axiomPlan", planPrice);
  isPremiumUser = true;
  if (modal) modal.remove();
  addMessage(
    "assistant",
    `🎉 Premium ${planPrice === "799" ? "PRO" : "PRO MAX"} activated! Welcome to elite AI!`
  );
}

/* ========= SEND MESSAGE ========= */
async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text || pending) return;

  if (!currentSessionId) {
    createNewSession(text);
  }

  addMessage("user", text);
  pending = true;
  inputEl.value = "";

  try {
    const selectedModel = modelSelector
      ? modelSelector.value
      : "llama-3.1-8b-instant";

    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        model: selectedModel,
      }),
    });

    if (!res.ok) {
      const errorData = await res.text();
      throw new Error(`Server ${res.status}: ${errorData}`);
    }

    const data = await res.json();
    const reply = data.replyText || data.reply || data.answer || "…";

    addMessage("assistant", reply);
    speakText(reply);
  } catch (err) {
    console.error("Chat error:", err);
    addMessage("error", `❌ ${err.message}`);
  } finally {
    pending = false;
  }
}

/* ========= EVENTS ========= */
sendBtn.onclick = sendMessage;
inputEl.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

if (newChatBtn) {
  newChatBtn.onclick = () => {
    currentSessionId = null;
    showChatView();
  };
}

/* ========= VOICE ========= */
if ("webkitSpeechRecognition" in window) {
  recognition = new webkitSpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onresult = e => {
    const transcript = e.results[0][0].transcript;
    inputEl.value = transcript;
    addMessage("user", `🎤 "${transcript}"`);
    sendMessage();
  };

  recognition.onerror = () => {
    micBtn.classList.remove("active", "tts-on");
    recordingIndicator.classList.remove("show");
  };

  recognition.onend = () => {
    micBtn.classList.remove("active");
    recordingIndicator.classList.remove("show");
  };
}

micBtn.onclick = () => {
  if (!recognition) return;

  const isActive = micBtn.classList.contains("active");
  const isTTS = micBtn.classList.contains("tts-on");

  if (isActive) {
    recognition.stop();
  } else if (isTTS) {
    ttsEnabled = false;
    micBtn.classList.remove("tts-on");
    micBtn.classList.add("active");
    recordingIndicator.classList.add("show");
    recognition.start();
  } else {
    ttsEnabled = true;
    micBtn.classList.add("tts-on");
    micBtn.title = "TTS ON - Click to Record";
  }
};

/* ========= COPY LAST RESPONSE ========= */
copyBtn.onclick = () => {
  if (!lastResponse) return;
  navigator.clipboard.writeText(lastResponse).then(() => {
    copyBtn.style.background = "#10b981";
    setTimeout(() => (copyBtn.style.background = ""), 1000);
  });
};

/* ========= MODEL SELECTOR DROPDOWN ========= */
const modelSwitcher = document.getElementById("modelSwitcher");
const modelMenu = document.getElementById("modelMenu");
const currentModel = document.getElementById("currentModel");

if (modelSwitcher && modelMenu && currentModel) {
  modelSwitcher.addEventListener("click", e => {
    e.stopPropagation();
    modelMenu.classList.toggle("open");
  });

  document.querySelectorAll(".model-item").forEach(item => {
    item.addEventListener("click", e => {
      e.stopPropagation();
      const value = item.dataset.value;
      const premiumPrice = item.dataset.premium;

      if (premiumPrice && !isPremiumUser) {
        showPremiumModal(premiumPrice);
        modelMenu.classList.remove("open");
        return;
      }

      modelSelector.value = value;
      currentModel.textContent = item.textContent
        .replace(/\(.*\)/, "")
        .trim();
      modelMenu.classList.remove("open");

      if (premiumPrice) {
        addMessage(
          "assistant",
          "🔥 Premium model activated! Enjoy superior performance."
        );
      }
    });
  });

  document.addEventListener("click", () => {
    modelMenu.classList.remove("open");
  });
}

/* ========= SETTINGS TTS TOGGLE ========= */
document.addEventListener("change", e => {
  if (e.target.id === "ttsToggle") {
    ttsEnabled = e.target.checked;
    micBtn.classList.toggle("tts-on", ttsEnabled);
  }
});

/* ========= INIT ========= */
inputEl.focus();
loadSessions();
renderSessionList();
showChatView();
console.log("🚀 AXIOM FULLY LOADED with chat history + sidebar + premium (no login)");
