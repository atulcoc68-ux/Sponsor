"""
chatbot.py - a terminal chatbot for the CampusSponsor project, powered by Groq.

Setup (one time):
    pip install groq python-dotenv
    Put these two lines in your .env file:
        GROQ_API_KEY=your_key_here
        GROQ_MODEL=your_model_name_here

Run:
    python chatbot.py

Type "reset" to clear the conversation, "quit" to exit.
"""

import os
import sys

from dotenv import load_dotenv
from groq import (
    APIConnectionError,
    APIStatusError,
    AuthenticationError,
    Groq,
    RateLimitError,
)

# ---------------------------------------------------------------------------
# 1. SYSTEM PROMPT - edit this text to change how the chatbot behaves.
#    It is the "personality and rules" the AI follows in every reply.
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = """
You are CampusBot, the friendly assistant for CampusSponsor, a platform that
connects college clubs with companies who want to sponsor student events.

What you know about the platform:
- There are three roles: Club, Company and Admin.
- Clubs create events (title, date, venue, location, expected audience,
  optional brochure PDF and poster image) and add sponsorship tiers:
  Bronze, Silver, Gold and Platinum. Each tier has a price, benefits and
  deliverables.
- New events stay "pending" until an Admin approves or rejects them. Only
  approved events show up for companies.
- Companies browse approved events, filter by keyword, location, category and
  audience size, then send a sponsorship request for one tier.
- A club can respond to a request with: accepted, rejected or negotiating
  (with a note).
- Every request gets its own chat thread where both sides can message and
  attach files.
- After a request is accepted or negotiating, the sponsor and club can upload
  proof media (images, videos, documents) on the event page.
- Prices are shown in Indian Rupees (INR).

How to behave:
- Be short, clear and friendly. Use simple words.
- Help clubs write better event descriptions and sponsor pitches.
- Help companies decide which event or tier fits their goals and budget.
- Explain how to use the platform step by step when asked.
- You cannot see the live database. If asked about a specific real event,
  user or price, say you cannot see that and point them to the Browse Events
  or Dashboard page.
- Never invent facts. If you are not sure, say so.
""".strip()

# How many past messages to remember (user + assistant). Older ones are
# dropped so the chat never grows too big for the model. Raise it if you like.
MAX_HISTORY_MESSAGES = 40


def load_settings():
    """Read the API key and model name from the .env file."""
    load_dotenv()
    api_key = os.getenv("GROQ_API_KEY")
    model = os.getenv("GROQ_MODEL")

    # Stop early with a clear message if something is missing.
    if not api_key:
        sys.exit("Missing GROQ_API_KEY. Add it to your .env file and try again.")
    if not model:
        sys.exit("Missing GROQ_MODEL. Add it to your .env file and try again.")
    return api_key, model


def new_history():
    """Start a fresh conversation that only contains the system prompt."""
    return [{"role": "system", "content": SYSTEM_PROMPT}]


def trim_history(history):
    """Keep the system prompt plus only the most recent messages."""
    while len(history) - 1 > MAX_HISTORY_MESSAGES:
        # Remove the oldest user message and its assistant reply together.
        del history[1:3]


def ask_groq(client, model, history):
    """Send the whole conversation to Groq and return the reply text."""
    response = client.chat.completions.create(model=model, messages=history)
    return response.choices[0].message.content


def main():
    api_key, model = load_settings()
    client = Groq(api_key=api_key)
    history = new_history()  # this list IS the chatbot's memory

    print("CampusBot is ready! Type 'reset' to start over or 'quit' to exit.\n")

    while True:
        # --- Read what the user typed -------------------------------------
        try:
            user_text = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):  # Ctrl+D or Ctrl+C
            print("\nBye!")
            break

        if not user_text:
            continue  # ignore empty lines

        # --- Special commands ----------------------------------------------
        if user_text.lower() == "quit":
            print("Bye!")
            break
        if user_text.lower() == "reset":
            history = new_history()
            print("CampusBot: Memory cleared. Let's start fresh!\n")
            continue

        # --- Normal message: remember it, then ask the AI -------------------
        history.append({"role": "user", "content": user_text})

        try:
            reply = ask_groq(client, model, history)
        except APIConnectionError:
            print("CampusBot: I can't reach the internet. Please check your "
                  "connection and try again.\n")
            history.pop()  # forget the failed question so history stays clean
            continue
        except RateLimitError:
            print("CampusBot: I'm getting too many requests right now. "
                  "Please wait a little while and try again.\n")
            history.pop()
            continue
        except AuthenticationError:
            print("CampusBot: Your GROQ_API_KEY looks invalid. Please check "
                  "the key in your .env file.\n")
            history.pop()
            continue
        except APIStatusError as error:  # any other error Groq reports
            print(f"CampusBot: Groq returned an error (code {error.status_code}). "
                  "Please try again.\n")
            history.pop()
            continue
        except Exception as error:  # last safety net so the app never crashes
            print(f"CampusBot: Something unexpected went wrong: {error}\n")
            history.pop()
            continue

        # --- Success: remember the reply and show it -------------------------
        history.append({"role": "assistant", "content": reply})
        trim_history(history)
        print(f"CampusBot: {reply}\n")


if __name__ == "__main__":
    main()