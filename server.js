const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || "surpriselink-media";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.");
  process.exit(1);
}

// This secret key is used only on the server. Never expose it in public/app.js.
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024, files: 8 },
  fileFilter: (_, file, cb) => {
    const allowed = /^(image\/|video\/|audio\/)/.test(file.mimetype);
    cb(allowed ? null : new Error("Only image, video and audio files are allowed."), allowed);
  }
});

function publicBase(req) {
  return process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get("host")}`;
}

// Create a surprise. Free mode: activate immediately without payment.
app.post("/api/surprises", upload.array("media", 8), async (req, res) => {
  try {
    const { senderName, recipientName, recipientContact, message, revealDate } = req.body;
    if (!recipientName || !recipientContact || !message) {
      return res.status(400).json({ error: "Recipient name, contact and message are required." });
    }

    const id = crypto.randomBytes(18).toString("hex");
    const media = [];
    for (const file of (req.files || [])) {
      const ext = path.extname(file.originalname).slice(0, 12);
      const objectPath = `${id}/${crypto.randomBytes(16).toString("hex")}${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(SUPABASE_BUCKET)
        .upload(objectPath, file.buffer, {
          contentType: file.mimetype,
          upsert: false
        });
      if (uploadError) throw uploadError;
      media.push({ path: objectPath, type: file.mimetype, name: file.originalname });
    }

    const row = {
      id,
      sender_name: senderName || "Someone special",
      recipient_name: recipientName,
      recipient_contact: recipientContact,
      message,
      reveal_date: revealDate || null,
      media,
      status: "free_active"
    };

    const { error: insertError } = await supabase.from("surprises").insert(row);
    if (insertError) {
      // Remove uploaded files if the database insert fails.
      if (media.length) await supabase.storage.from(SUPABASE_BUCKET).remove(media.map(x => x.path));
      throw insertError;
    }

    res.json({
      id,
      status: "free_active",
      note: "Free mode is enabled. Your private reveal link is active.",
      revealUrl: `${publicBase(req)}/reveal/${id}`
    });
  } catch (error) {
    console.error("Create surprise failed:", error.message);
    res.status(500).json({ error: "Could not save your surprise. Check Supabase settings and try again." });
  }
});

// Demo-only payment endpoint. It intentionally DOES NOT activate a surprise.
app.post("/api/demo-payment", (req, res) => {
  res.status(501).json({ error: "Demo payments cannot activate surprises. Configure verified payment processing first." });
});

app.post("/api/payment/webhook", (req, res) => {
  res.status(501).json({ error: "Payment webhook is not configured." });
});

app.get("/api/surprises/:id", async (req, res) => {
  try {
    const { data: item, error } = await supabase
      .from("surprises")
      .select("id,sender_name,recipient_name,message,reveal_date,media,status")
      .eq("id", req.params.id)
      .maybeSingle();
    if (error) throw error;
    if (!item) return res.status(404).json({ error: "Surprise not found." });
    if (item.status !== "free_active" && item.status !== "paid_active") {
      return res.status(423).json({ locked: true, message: "This surprise is not available yet." });
    }

    const media = [];
    for (const file of (item.media || [])) {
      const { data, error: signError } = await supabase.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(file.path, 60 * 60);
      if (signError) throw signError;
      media.push({ url: data.signedUrl, type: file.type, name: file.name });
    }

    res.json({
      recipientName: item.recipient_name,
      senderName: item.sender_name,
      message: item.message,
      media,
      revealDate: item.reveal_date
    });
  } catch (error) {
    console.error("Read surprise failed:", error.message);
    res.status(500).json({ error: "Could not load this surprise. Please try again later." });
  }
});

app.get("/reveal/:id", (_, res) => {
  res.sendFile(path.join(__dirname, "public", "reveal.html"));
});

app.use((err, req, res, next) => {
  console.error("Request error:", err.message);
  res.status(400).json({ error: err.message || "Request failed." });
});

app.listen(PORT, () => console.log(`SurpriseLink running on port ${PORT}`));
