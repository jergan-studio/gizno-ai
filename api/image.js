module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Use POST." }); }
  const apiKey = process.env.POLLINATIONS_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "POLLINATIONS_API_KEY is missing from Vercel environment variables." });
  try {
    const { prompt = "" } = req.body || {};
    if (typeof prompt !== "string" || !prompt.trim()) return res.status(400).json({ error: "Image prompt is required." });
    if (prompt.length > 1000) return res.status(400).json({ error: "Keep image prompts under 1000 characters." });
    const url = "https://gen.pollinations.ai/image/" + encodeURIComponent(prompt.trim()) + "?model=flux";
    const response = await fetch(url, { headers: { Authorization: "Bearer " + apiKey } });
    if (!response.ok) return res.status(response.status).json({ error: "Image provider returned HTTP " + response.status + "." });
    const type = response.headers.get("content-type") || "image/jpeg";
    if (!type.startsWith("image/")) return res.status(502).json({ error: "Image provider did not return an image." });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 4 * 1024 * 1024) return res.status(413).json({ error: "Generated image is too large to display." });
    return res.status(200).json({ image: "data:" + type + ";base64," + bytes.toString("base64") });
  } catch (error) { console.error("Giznoz image error:", error); return res.status(500).json({ error: error.message || "Image generation failed." }); }
};