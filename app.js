const messagesEl = document.getElementById("messages");
const form = document.getElementById("input-form");
const input = document.getElementById("chat-input");
let history = [];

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
      } catch {
        button.textContent = "Copy unavailable";
      }
    });
    code.parentElement.appendChild(button);
  });
}

function addUser(text) {
  const element = document.createElement("div");
  element.className = "msg user";
  element.textContent = text;
  messagesEl.appendChild(element);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addAI(content) {
  const element = document.createElement("div");
  element.className = "msg ai markdown";
  renderMarkdown(element, content);
  messagesEl.appendChild(element);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function askAI(text) {
  const loading = document.createElement("div");
  loading.className = "msg ai";
  loading.textContent = /^\/search\b/i.test(text)
    ? "Searching DuckDuckGo and thinking..."
    : "Thinking...";
  messagesEl.appendChild(loading);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, history: history.slice(0, -1) })
    });
    const data = await response.json();
    loading.remove();

    if (!response.ok) {
      addAI("**Error:** " + (data.error || response.statusText));
      return;
    }

    const reply = data.reply || "Giznoz did not return a response.";
    history.push({ role: "assistant", content: reply });
    addAI(reply);
  } catch (error) {
    loading.remove();
    addAI("**Network error:** " + error.message);
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addUser(text);
  input.value = "";
  history.push({ role: "user", content: text });
  askAI(text);
});
