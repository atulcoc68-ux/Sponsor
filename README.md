# CampusSponsor

CampusSponsor is a full-stack college event sponsorship platform that connects student clubs with companies. Clubs publish events and sponsorship tiers, admins moderate submissions, and companies browse opportunities and negotiate collaborations.

## Project report

See the [CampusSponsor Capstone Project Report](docs/CampusSponsor%20Capstone%20Project%20Report.pdf) for the architecture, requirements, database design, API reference, demo workflow, security review, and future work.

## Technology

- Node.js and Express serve the API and static frontend.
- MySQL stores accounts, profiles, events, sponsorship tiers, and collaborations.
- MongoDB stores chat messages, media records, and activity-log documents.
- JWT and bcryptjs provide authentication and password hashing.
- The frontend uses vanilla HTML, CSS, and JavaScript.
- CampusBot uses Groq, through both a Python terminal chatbot and the Express web endpoint.

## Run locally

1. Install Node.js, MySQL, MongoDB, and (for the terminal bot) Python.
2. Create a MySQL database named `campussponsor`.
3. Copy `.env.example` to `.env`, then set the MySQL and MongoDB connection details, a strong `JWT_SECRET`, and `GROQ_API_KEY` / `GROQ_MODEL`. Never commit `.env`.
4. Install dependencies and start the application:

```bash
npm install
npm start
```

The server creates the application tables at startup and serves the site at `http://localhost:4000`.

To load the optional demonstration data, run `node scripts/seedDemo.js` after both databases are available. The script creates or updates the demo accounts, events, collaboration, and chat messages; its demo passwords are not for production use.

To run the terminal chatbot, install the Python packages `groq` and `python-dotenv`, configure Groq variables in `.env`, and run `python chatbot.py`.

## Key pages

- `/index.html` — home
- `/register.html` and `/login.html` — account access
- `/browse-events.html` — discover approved events
- `/dashboard.html` — role-specific dashboard
- `/chat.html` — collaboration conversations
- `/admin.html` — event moderation and user management
