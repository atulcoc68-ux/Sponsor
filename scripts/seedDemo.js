const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const { pool, query } = require("../src/config/mysql");
const { connectMongo } = require("../src/config/mongo");
const { bootstrapApplication } = require("../src/config/bootstrap");
const Message = require("../src/services/models/Message");

const DEMO_ACCOUNTS = [
  {
    name: "CampusSponsor Admin",
    email: "admin@campussponsor.com",
    password: "Admin@123",
    role: "admin"
  },
  {
    name: "Tech Club",
    email: "club@iiitdmk.ac.in",
    password: "Club@123",
    role: "club"
  },
  {
    name: "TechCorp India",
    email: "sponsor@techcorp.com",
    password: "Sponsor@123",
    role: "company"
  }
];

async function ensureAccount(account) {
  const passwordHash = await bcrypt.hash(account.password, 10);
  const existing = await query("SELECT id FROM users WHERE email = ?", [account.email]);

  let userId;
  if (existing.length) {
    userId = existing[0].id;
    await query(
      "UPDATE users SET name = ?, password = ?, role = ? WHERE id = ?",
      [account.name, passwordHash, account.role, userId]
    );
  } else {
    const [result] = await pool.query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [account.name, account.email, passwordHash, account.role]
    );
    userId = result.insertId;
  }

  if (account.role === "club") {
    await pool.query(
      `INSERT INTO clubs (user_id, college_name, club_name, description, past_events, audience_size)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         college_name = VALUES(college_name),
         club_name = VALUES(club_name),
         description = VALUES(description),
         past_events = VALUES(past_events),
         audience_size = VALUES(audience_size)`,
      [
        userId,
        "IIITDM Kurnool",
        "Tech Club",
        "A student-led technology community organizing hackathons, workshops, and robotics events.",
        "Hosted three annual innovation festivals and multiple coding and robotics workshops.",
        500
      ]
    );
  }

  if (account.role === "company") {
    await pool.query(
      `INSERT INTO companies (user_id, company_name, industry, marketing_goals, budget_range)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         company_name = VALUES(company_name),
         industry = VALUES(industry),
         marketing_goals = VALUES(marketing_goals),
         budget_range = VALUES(budget_range)`,
      [
        userId,
        "TechCorp India",
        "Technology",
        "Increase campus reach, recruit engineering talent, and support student innovation.",
        "INR 50,000 - INR 1,00,000"
      ]
    );
  }

  return userId;
}

async function ensureEvent(clubId, event) {
  const existing = await query("SELECT id FROM events WHERE title = ?", [event.title]);
  let eventId;

  if (existing.length) {
    eventId = existing[0].id;
    await pool.query(
      `UPDATE events
       SET club_id = ?, description = ?, category = ?, event_date = ?, venue = ?, location = ?,
           audience = ?, approval_status = ?
       WHERE id = ?`,
      [
        clubId,
        event.description,
        event.category,
        event.eventDate,
        event.venue,
        event.location,
        event.audience,
        event.approvalStatus,
        eventId
      ]
    );
  } else {
    const [result] = await pool.query(
      `INSERT INTO events
       (club_id, title, description, category, event_date, venue, location, audience, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clubId,
        event.title,
        event.description,
        event.category,
        event.eventDate,
        event.venue,
        event.location,
        event.audience,
        event.approvalStatus
      ]
    );
    eventId = result.insertId;
  }

  const tierIds = {};
  for (const tier of event.tiers) {
    const existingTier = await query(
      "SELECT id FROM tiers WHERE event_id = ? AND name = ?",
      [eventId, tier.name]
    );

    if (existingTier.length) {
      await pool.query(
        "UPDATE tiers SET price = ?, benefits = ?, deliverables = ? WHERE id = ?",
        [tier.price, tier.benefits, tier.deliverables, existingTier[0].id]
      );
      tierIds[tier.name] = existingTier[0].id;
    } else {
      const [result] = await pool.query(
        "INSERT INTO tiers (event_id, name, price, benefits, deliverables) VALUES (?, ?, ?, ?, ?)",
        [eventId, tier.name, tier.price, tier.benefits, tier.deliverables]
      );
      tierIds[tier.name] = result.insertId;
    }
  }

  return { eventId, tierIds };
}

async function ensureCollaboration(eventId, companyId, goldTierId) {
  const existing = await query(
    "SELECT id FROM collaborations WHERE event_id = ? AND company_id = ?",
    [eventId, companyId]
  );
  const initialMessage =
    "We would like to sponsor at the Gold tier and explore a dedicated hiring engagement.";
  const negotiationNote =
    "We can offer a dedicated hiring stall if you can stretch the budget to ₹60,000.";

  let collaborationId;
  if (existing.length) {
    collaborationId = existing[0].id;
    await pool.query(
      `UPDATE collaborations
       SET tier_id = ?, status = 'negotiating', message = ?, negotiation_note = ?
       WHERE id = ?`,
      [goldTierId, initialMessage, negotiationNote, collaborationId]
    );
  } else {
    const [result] = await pool.query(
      `INSERT INTO collaborations
       (event_id, company_id, tier_id, status, message, negotiation_note)
       VALUES (?, ?, ?, 'negotiating', ?, ?)`,
      [eventId, companyId, goldTierId, initialMessage, negotiationNote]
    );
    collaborationId = result.insertId;
  }

  return collaborationId;
}

async function seedMessages(collaborationId, clubId, companyId) {
  const chatId = `collab-${collaborationId}`;
  await Message.deleteMany({ chatId });

  await Message.insertMany([
    {
      chatId,
      collaborationId,
      senderId: companyId,
      receiverId: clubId,
      message:
        "Hi Team! TechCorp is interested in the Gold tier for TechNova 2026. We especially value the branding and hiring opportunities."
    },
    {
      chatId,
      collaborationId,
      senderId: clubId,
      receiverId: companyId,
      message:
        "Thanks for your interest. We can include a dedicated hiring stall at the venue if the Gold sponsorship is increased to ₹60,000."
    },
    {
      chatId,
      collaborationId,
      senderId: companyId,
      receiverId: clubId,
      message:
        "That works for our recruitment team. Could you send the final stall layout and campaign schedule before we accept?"
    }
  ]);
}

function printSummary() {
  console.log("\nCampusSponsor Demo Credentials");
  console.table([
    { Role: "Admin", Email: "admin@campussponsor.com", Password: "Admin@123" },
    { Role: "Club", Email: "club@iiitdmk.ac.in", Password: "Club@123" },
    { Role: "Company", Email: "sponsor@techcorp.com", Password: "Sponsor@123" }
  ]);

  console.log("\nBrowser Demo Steps");
  console.log("A. Admin approves Robotics Expo 2026");
  console.log("  1. Log in as admin@campussponsor.com.");
  console.log("  2. Open http://localhost:4000/admin.html.");
  console.log("  3. In Pending Events, click Approve beside Robotics Expo 2026.");
  console.log("  4. Optionally open Browse Events to confirm the approved event is public.");

  console.log("\nB. Company browses and sponsors an event");
  console.log("  1. Log out, then log in as sponsor@techcorp.com.");
  console.log("  2. Open http://localhost:4000/browse-events.html.");
  console.log("  3. Open TechNova 2026 Hackathon.");
  console.log("  4. Choose the Gold tier and send a sponsorship request.");
  console.log("  5. The demo request already exists in Negotiating status.");

  console.log("\nC. Club and Company negotiate and accept");
  console.log("  1. In the Company session, open Dashboard or the collaboration chat.");
  console.log("  2. Log out and log in as club@iiitdmk.ac.in.");
  console.log("  3. Open Dashboard and the TechNova collaboration.");
  console.log("  4. Review the negotiation messages and click Accept (or set the final accepted status).");
  console.log("  5. Log back in as the Company and verify the accepted deal in chat.");
}

async function main() {
  try {
    await bootstrapApplication();
    await connectMongo();

    const adminId = await ensureAccount(DEMO_ACCOUNTS[0]);
    const clubId = await ensureAccount(DEMO_ACCOUNTS[1]);
    const companyId = await ensureAccount(DEMO_ACCOUNTS[2]);

    const event1 = {
      title: "TechNova 2026 Hackathon",
      description:
        "A 24-hour inter-college innovation challenge focused on AI, fintech, and sustainable technology.",
      category: "Hackathon",
      eventDate: "2026-03-15",
      venue: "Central Auditorium",
      location: "IIITDM Kurnool",
      audience: 500,
      approvalStatus: "approved",
      tiers: [
        {
          name: "Bronze",
          price: 15000,
          benefits: "Logo on the event website and one social-media mention.",
          deliverables: "Digital logo placement and one sponsor acknowledgement post."
        },
        {
          name: "Silver",
          price: 30000,
          benefits: "Bronze benefits plus banner placement and two social-media mentions.",
          deliverables: "Event banner placement, two sponsor posts, and attendee reach report."
        },
        {
          name: "Gold",
          price: 50000,
          benefits: "Silver benefits plus a recruiting booth and keynote introduction.",
          deliverables: "Hiring booth, keynote mention, branded judging role, and lead list."
        },
        {
          name: "Platinum",
          price: 100000,
          benefits: "Gold benefits plus title branding, prime booth access, and a workshop slot.",
          deliverables: "Title sponsor logo, premium booth, 45-minute workshop, and finalists showcase."
        }
      ]
    };

    const event2 = {
      title: "Robotics Expo 2026",
      description:
        "A showcase for student-built robots, autonomous systems, and applied research demonstrations.",
      category: "Robotics",
      eventDate: "2026-06-20",
      venue: "Innovation and Robotics Lab",
      location: "IIITDM Kurnool",
      audience: 300,
      approvalStatus: "pending",
      tiers: [
        {
          name: "Bronze",
          price: 20000,
          benefits: "Logo placement, event guide listing, and social-media recognition.",
          deliverables: "Digital logo placement and one sponsor post."
        },
        {
          name: "Silver",
          price: 40000,
          benefits: "Bronze benefits plus a demo-zone booth and judging participation.",
          deliverables: "Branded booth, sponsor banner, judging role, and attendance summary."
        }
      ]
    };

    const techNova = await ensureEvent(clubId, event1);
    const roboticsExpo = await ensureEvent(clubId, event2);
    const collaborationId = await ensureCollaboration(
      techNova.eventId,
      companyId,
      techNova.tierIds.Gold
    );
    await seedMessages(collaborationId, clubId, companyId);

    console.log("\nDemo seed completed successfully.");
    console.table({
      Admin: { id: adminId, email: DEMO_ACCOUNTS[0].email },
      Club: { id: clubId, email: DEMO_ACCOUNTS[1].email },
      Company: { id: companyId, email: DEMO_ACCOUNTS[2].email },
      TechNovaEvent: { id: techNova.eventId, status: "approved" },
      RoboticsExpoEvent: { id: roboticsExpo.eventId, status: "pending" },
      Collaboration: { id: collaborationId, status: "negotiating" }
    });
    printSummary();
  } finally {
    await mongoose.disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Demo seed failed:", error);
  process.exitCode = 1;
});
