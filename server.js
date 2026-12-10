const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, "data");
const UPLOADS = path.join(__dirname, "public", "uploads");
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(UPLOADS));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOADS),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 12);
    cb(null, crypto.randomBytes(16).toString("hex") + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 40 * 1024 * 1024, files: 8 },
  fileFilter: (_, file, cb) => {
    const allowed = /^(image\/|video\/|audio\/)/.test(file.mimetype);
    cb(allowed ? null : new Error("Only image, video and audio files are allowed."), allowed);
  }
});

const dbFile = path.join(DATA, "messages.json");
function readMessages() {
  try { return JSON.parse(fs.readFileSync(dbFile, "utf8")); }
  catch { return {}; }
}
function writeMessages(data) {
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
}
function publicBase(req) {
  return process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get("host")}`;
}

// Create a surprise. FREE MODE: activate immediately without payment.
app.post("/api/surprises", upload.array("media", 8), (req, res) => {
  const { senderName, recipientName, recipientContact, message, revealDate } = req.body;
  if (!recipientName || !recipientContact || !message) {
    return res.status(400).json({ error: "Recipient name, contact and message are required." });
  }
  const id = crypto.randomBytes(18).toString("hex");
  const media = (req.files || []).map(f => ({
    url: `/uploads/${f.filename}`,
    type: f.mimetype,
    name: f.originalname
  }));
  const all = readMessages();
  all[id] = {
    id, senderName: senderName || "Someone special", recipientName,
    recipientContact, message, revealDate: revealDate || null, media,
    status: "free_active", paymentReference: null,
    createdAt: new Date().toISOString()
  };
  writeMessages(all);
  res.json({
    id,
    status: "free_active",
    note: "Free mode is enabled. Your private reveal link is active.",
    revealUrl: `${publicBase(req)}/reveal/${id}`
  });
});

// Demo-only payment endpoint. It intentionally DOES NOT activate a surprise.
app.post("/api/demo-payment", (req, res) => {
  res.status(501).json({
    error: "Demo payments cannot activate surprises. Configure Chapa or Telebirr server-side verification first."
  });
});

// Provider webhook placeholder. Do not trust browser payment success.
// Implement signature verification and provider transaction lookup here.
app.post("/api/payment/webhook", (req, res) => {
  res.status(501).json({
    error: "Payment webhook is not configured. Verify provider signature and transaction status before activation."
  });
});

app.get("/api/surprises/:id", (req, res) => {
  const item = readMessages()[req.params.id];
  if (!item) return res.status(404).json({ error: "Surprise not found." });
  if (item.status !== "free_active" && item.status !== "paid_active") {
    return res.status(423).json({ locked: true, message: "This surprise is not available yet." });
  }
  res.json({
    recipientName: item.recipientName,
    senderName: item.senderName,
    message: item.message,
    media: item.media,
    revealDate: item.revealDate
  });
});

app.get("/reveal/:id", (_, res) => {
  res.sendFile(path.join(__dirname, "public", "reveal.html"));
});

app.listen(PORT, () => console.log(`SurpriseLink running on http://localhost:${PORT}`));
