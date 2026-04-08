import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import twilio from "twilio";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfig = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));

// Initialize Firebase Admin SDK
const app = admin.initializeApp({
  projectId: firebaseConfig.projectId,
});
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN 
  ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  app.post("/api/send-sos-sms", async (req, res) => {
    const { patientName, message, alertId } = req.body;

    if (!twilioClient) {
      console.warn("Twilio credentials missing. Skipping SMS.");
      return res.json({ success: true, message: "Twilio not configured" });
    }

    try {
      // Fetch all doctors and ASHA workers with phone numbers using Admin SDK
      const usersRef = db.collection("users");
      const querySnapshot = await usersRef.where("role", "in", ["doctor", "asha"]).get();
      
      const recipients = querySnapshot.docs
        .map(doc => doc.data())
        .filter(user => user.phoneNumber)
        .map(user => user.phoneNumber);

      if (recipients.length === 0) {
        console.log("No recipients with phone numbers found.");
        return res.json({ success: true, message: "No recipients found" });
      }

      const alertUrl = `${process.env.APP_URL || 'http://localhost:3000'}`;
      const smsBody = `EMERGENCY SOS: ${patientName} needs help! Message: ${message}. View details: ${alertUrl}`;

      const sendPromises = recipients.map(to => 
        twilioClient.messages.create({
          body: smsBody,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: to
        })
      );

      await Promise.all(sendPromises);
      console.log(`SMS sent to ${recipients.length} recipients.`);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error sending SMS:", error);
      res.status(500).json({ error: error.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
