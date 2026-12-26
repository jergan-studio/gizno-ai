const messagesEl = document.getElementById("messages");
const form = document.getElementById("input-form");
const input = document.getElementById("chat-input");
const chatListEl = document.getElementById("chat-list");
const memoryInput = document.getElementById("memory-input");
const memoryStatus = document.getElementById("memory-status");

const CHATS_KEY = "giznoz_chats_v1";
const ACTIVE_KEY = "giznoz_active_chat_v1";
const MEMORY_KEY = "giznoz_memory_v1";
let chats = loadJson(CHATS_KEY, []);
let activeChatId = localStorage.getItem(ACTIVE_KEY);
let memory = localStorage.getItem(MEMORY_KEY) || "";

function loadJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch { return fallback; }
}
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function saveChats() {
  localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
}
function currentChat() {
  return chats.find(chat => chat.id === activeChatId);
}
function ensureChat() {
  let chat = currentChat();
  if (!chat) {
    chat = { id: makeId(), title: "New chat", messages: [], updatedAt: Date.now() };
    chats.unshift(chat);
    activeChatId = chat.id;
    localStorage.setItem(ACTIVE_KEY, activeChatId);
    saveChats();
  }
  return chat;
}
function renderMarkdown(target, content) {
  const safeHtml = window.marked
    ? window.marked.parse(content, { breaks: true, gfm: true })
    : content.replace(/[&<>]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[char]));
  target.innerHTML = window.DOMPurify ? window.DOMPurify.sanitize(safeHtml) : safeHtml;
  target.querySelectorAll("a").forEach(link => {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
  target.querySelectorAll("pre code").forEach(code => {
    const button = document.createElement("button");
    button.className = "copy-code";
    button.type = "button";
    button.textContent = "Copy";
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = "Copied!";
        setTimeout(() => button.textContent = "Copy", 1200);
      } catch { button.textContent = "Copy unavailable"; }
    });
    code.parentElement.appendChild(button);
  });
}
function addMessageToScreen(role, content) {
  const element = document.createElement("div");
  element.className = role === "user" ? "msg user" : "msg ai markdown";
  if (role === "user") element.textContent = content;
  else renderMarkdown(element, content);
  messagesEl.appendChild(element);
}
function renderActiveChat() {
  const chat = ensureChat();
  messagesEl.innerHTML = "";
  chat.messages.forEach(message => addMessageToScreen(message.role, message.content));
  messagesEl.scrollTop = messagesEl.scrollHeight;
  document.getElementById("clear-chat").disabled = chat.messages.length === 0;
  renderChatList();
}
function renderChatList() {
  chatListEl.innerHTML = "";
  chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  chats.forEach(chat => {
    const row = document.createElement("div");
    row.className = "chat-entry";
    const open = document.createElement("button");
    open.className = "chat-open" + (chat.id === activeChatId ? " active" : "");
    open.textContent = chat.title || "New chat";
    open.title = open.textContent;
    open.addEventListener("click", () => {
      activeChatId = chat.id;
      localStorage.setItem(ACTIVE_KEY, activeChatId);
      renderActiveChat();
    });
    const remove = document.createElement("button");
    remove.className = "chat-delete";
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Delete chat";
    remove.addEventListener("click", () => {
      if (!confirm("Delete this chat? This cannot be undone.")) return;
      chats = chats.filter(item => item.id !== chat.id);
      if (activeChatId === chat.id) activeChatId = chats[0]?.id || null;
      if (activeChatId) localStorage.setItem(ACTIVE_KEY, activeChatId);
      else localStorage.removeItem(ACTIVE_KEY);
      saveChats();
      renderActiveChat();
    });
    row.append(open, remove);
    chatListEl.appendChild(row);
  });
}
function createChat() {
  const chat = { id: makeId(), title: "New chat", messages: [], updatedAt: Date.now() };
  chats.unshift(chat);
  activeChatId = chat.id;
  localStorage.setItem(ACTIVE_KEY, activeChatId);
  saveChats();
  renderActiveChat();
  input.focus();
}
function saveMessage(role, content) {
  const chat = ensureChat();
  chat.messages.push({ role, content });
  if (chat.title === "New chat" && role === "user") {
    chat.title = content.replace(/^\/search\s*/i, "").slice(0, 38) || "New chat";
  }
  chat.updatedAt = Date.now();
  saveChats();
  renderChatList();
}
async function askAI(text) {
  const loading = document.createElement("div");
  loading.className = "msg ai";
  loading.textContent = /^\/search\b/i.test(text) ? "Searching DuckDuckGo and thinking..." : "Thinking...";
  messagesEl.appendChild(loading);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  try {
    const chat = ensureChat();
    const history = chat.messages.slice(0, -1).map(({ role, content }) => ({ role, content }));
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, history, memory })
    });
    const responseText = await response.text();
    let data;
    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      console.error("Giznoz API returned non-JSON:", response.status, responseText.slice(0, 500));
      throw new Error(
        response.status >= 500
          ? "Giznoz's server returned an error (HTTP " + response.status + "). Check the Vercel function logs."
          : "The server returned an unexpected response (HTTP " + response.status + ")."
      );
    }
    loading.remove();
    if (!response.ok) {
      const errorText = "**Error:** " + (data.error || response.statusText || ("HTTP " + response.status));
      addMessageToScreen("assistant", errorText);
      saveMessage("assistant", errorText);
      return;
    }
    const reply = data.reply || "Giznoz did not return a response.";
    addMessageToScreen("assistant", reply);
    saveMessage("assistant", reply);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  } catch (error) {
    loading.remove();
    const errorText = "**Network error:** " + error.message;
    addMessageToScreen("assistant", errorText);
    saveMessage("assistant", errorText);
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMessageToScreen("user", text);
  saveMessage("user", text);
  input.value = "";
  askAI(text);
});
document.getElementById("new-chat").addEventListener("click", createChat);
document.getElementById("clear-chat").addEventListener("click", () => {
  const chat = currentChat();
  if (!chat || !chat.messages.length) return;
  if (!confirm("Delete all messages in this chat?")) return;
  chat.messages = [];
  chat.title = "New chat";
  chat.updatedAt = Date.now();
  saveChats();
  renderActiveChat();
});
document.getElementById("sidebar-toggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});
document.getElementById("save-memory").addEventListener("click", () => {
  memory = memoryInput.value.trim().slice(0, 5000);
  localStorage.setItem(MEMORY_KEY, memory);
  memoryInput.value = memory;
  memoryStatus.textContent = "Memory saved on this device.";
  setTimeout(() => memoryStatus.textContent = "", 2200);
});
memoryInput.value = memory;
if (!chats.length) createChat();
else {
  if (!chats.some(chat => chat.id === activeChatId)) activeChatId = chats[0].id;
  localStorage.setItem(ACTIVE_KEY, activeChatId);
  renderActiveChat();
}
