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

function addImage(dataUrl, prompt) {
  const element = document.createElement("div");
  element.className = "msg ai image-result";
  const caption = document.createElement("p");
  caption.textContent = "Generated image: " + prompt;
  const image = document.createElement("img");
  image.src = dataUrl;
  image.alt = prompt;
  const save = document.createElement("a");
  save.href = dataUrl;
  save.download = "gizno-generated-image.png";
  save.textContent = "Save image";
  element.append(caption, image, save);
  messagesEl.appendChild(element);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function generateImage(prompt) {
  const loading = document.createElement("div");
  loading.className = "msg ai";
  loading.textContent = "Creating your image...";
  messagesEl.appendChild(loading);
  try {
    const response = await fetch("/api/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt })
    });
    const data = await response.json();
    loading.remove();
    if (!response.ok) {
      addAI("**Image generation error:** " + (data.error || response.statusText));
      return;
    }
    addImage(data.image, prompt);
  } catch (error) {
    loading.remove();
    addAI("**Image generation failed:** " + error.message);
  }
}

async function askAI(text) {
  const loading = document.createElement("div");
  loading.className = "msg ai";
  loading.textContent = /^A180\b/i.test(text)
    ? "Searching the web and thinking..."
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
    addAI("**Network error:** Make sure Giznoz is deployed with its API functions.");
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addUser(text);
  input.value = "";

  const imageCommand = /^(?:\/image|generate image|make an image|create an image)\b/i;
  if (imageCommand.test(text)) {
    const prompt = text.replace(imageCommand, "").trim();
    if (!prompt) {
      addAI("Tell me what image you want. Example: **/image** a futuristic city at sunset.");
      return;
    }
    generateImage(prompt);
    return;
  }

  history.push({ role: "user", content: text });
  askAI(text);
});
