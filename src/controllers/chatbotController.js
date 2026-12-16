const Groq = require("groq-sdk");

const SYSTEM_PROMPT = `
You are CampusBot, the friendly assistant for CampusSponsor, a platform that
connects college clubs with companies who want to sponsor student events.

What you know about the platform:
- Three roles: Club, Company, and Admin.
- Clubs create events (title, date, venue, location, expected audience, optional brochure PDF and poster image) and add sponsorship tiers: Bronze, Silver, Gold, and Platinum.
- New events stay "pending" until an Admin approves or rejects them. Only approved events show up for companies.
- Companies browse approved events, filter by keyword, location, category, and audience size, then send a sponsorship request for one tier.
- A club can respond with: accepted, rejected, or negotiating (with a note).
- Every request gets its own chat thread with file attachments.
- After a request is accepted or negotiating, both sides can upload proof media on the event page.
- Prices are shown in Indian Rupees (INR).

How to behave:
- Be short, clear, and friendly. Use simple words.
- Help clubs write event descriptions and sponsor pitches, and help companies pick tiers.
- You cannot see the live database. If asked about a specific real event, user, or price, point them to Browse Events or Dashboard.
- Never invent facts.
`.trim();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

exports.chat = async (req, res) => {
  try {
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const trimmed = messages.slice(-20).map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: String(message.content || "")
    }));

    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...trimmed]
    });

    const reply = completion.choices[0]?.message?.content || "Sorry, I had no reply.";
    return res.json({ reply });
  } catch (error) {
    console.error("Chatbot error:", error.message);
    if (error.status === 401) {
      return res.status(500).json({ error: "Invalid GROQ_API_KEY on server." });
    }
    if (error.status === 429) {
      return res.status(429).json({ error: "Too many requests. Please wait a moment." });
    }
    return res.status(500).json({ error: "CampusBot could not respond right now." });
  }
};
