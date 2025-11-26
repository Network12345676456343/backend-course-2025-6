const http = require("http");
const fs = require("fs");
const path = require("path");
const express = require("express");
const multer = require("multer");
const { Command } = require("commander");

const program = new Command();

program
  .requiredOption("-h, --host <host>", "Server host")
  .requiredOption("-p, --port <port>", "Server port")
  .requiredOption("-c, --cache <cacheDir>", "Cache folder path");

program.parse(process.argv);
const opts = program.opts();

const HOST = opts.host;
const PORT = parseInt(opts.port);
const CACHE_DIR = path.resolve(opts.cache);
const DB_FILE = path.resolve("db.json");

if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function readDB() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}
function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CACHE_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    cb(null, Date.now() + "_" + Math.random().toString(36).slice(2) + ext);
  },
});
const upload = multer({ storage });

app.post("/register", upload.single("photo"), (req, res) => {
  const { inventory_name, description } = req.body;

  if (!inventory_name) {
    return res.status(400).json({ error: "Inventory name is required" });
  }

  const db = readDB();
  const id = Date.now().toString(36);

  const file = req.file ? req.file.filename : null;

  const item = {
    id,
    name: inventory_name,
    description: description || "",
    photo: file ? `/inventory/${id}/photo` : null,
    _photoFile: file,
  };

  db.items.push(item);
  writeDB(db);

  return res.status(201).json(item);
});

app.get("/inventory", (req, res) => {
  const db = readDB();
  res.status(200).json(db.items);
});

app.get("/inventory/:id", (req, res) => {
  const db = readDB();
  const item = db.items.find(i => i.id === req.params.id);

  if (!item) return res.status(404).send("Not found");

  res.status(200).json(item);
});

app.put("/inventory/:id", (req, res) => {
  const db = readDB();
  const item = db.items.find(i => i.id === req.params.id);

  if (!item) return res.status(404).send("Not found");

  const { name, description } = req.body;

  if (name) item.name = name;
  if (description) item.description = description;

  writeDB(db);
  res.status(200).json(item);
});

app.get("/inventory/:id/photo", (req, res) => {
  const db = readDB();
  const item = db.items.find(i => i.id === req.params.id);

  if (!item || !item._photoFile) return res.status(404).send("Not found");

  const filePath = path.join(CACHE_DIR, item._photoFile);

  if (!fs.existsSync(filePath)) return res.status(404).send("Not found");

  res.set("Content-Type", "image/jpeg");
  res.sendFile(filePath);
});

app.put("/inventory/:id/photo", upload.single("photo"), (req, res) => {
  const db = readDB();
  const item = db.items.find(i => i.id === req.params.id);

  if (!item) return res.status(404).send("Not found");

  if (!req.file) return res.status(400).json({ error: "Photo file required" });


  if (item._photoFile) {

