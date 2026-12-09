/**
 * Run this script from the ROOT hotel-booking/ folder:
 * node scripts/createAdmin.js
 */

const path = require("path");
require(path.join(__dirname, "../backend/node_modules/dotenv")).config({
  path: path.join(__dirname, "../backend/.env"),
});

const mongoose = require(
  path.join(__dirname, "../backend/node_modules/mongoose"),
);
const bcrypt = require(
  path.join(__dirname, "../backend/node_modules/bcryptjs"),
);

const MONGO_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/hotel_booking";

// Define schema inline to avoid import issues
const userSchema = new mongoose.Schema(
  {
    clerkId: { type: String, unique: true, sparse: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    avatar: { type: String, default: "" },
    phone: { type: String, default: "" },
  },
  { timestamps: true },
);

const User = mongoose.model("User", userSchema);

async function createAdmin() {
  try {
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@luxestay.com").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword || adminPassword.length < 8) {
      throw new Error("Set ADMIN_PASSWORD (>= 8 characters) in environment before running createAdmin.js");
    }

    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected to MongoDB\n");

    const existing = await User.findOne({ email: adminEmail });

    if (existing) {
      existing.role = "admin";
      await existing.save();
      console.log("✅ Existing user updated to admin role.");
    } else {
      const hashed = await bcrypt.hash(adminPassword, 12);
      await User.create({
        name: "Admin User",
        email: adminEmail,
        password: hashed,
        role: "admin",
      });
      console.log("✅ Admin user created!");
    }

    console.log("\n📋 Admin Account:");
    console.log(`   Email: ${adminEmail}`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("\n❌ Error:", err.message);
    console.error("\nMake sure:");
    console.error('  1. You ran "npm install" inside the backend/ folder');
    console.error(
      '  2. MongoDB is running (run "mongod" in a separate terminal)',
    );
    console.error(
      "  3. backend/.env exists (copy from backend/.env.example)\n",
    );
    process.exit(1);
  }
}

createAdmin();
