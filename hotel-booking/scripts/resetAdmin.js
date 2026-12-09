const path = require("path");
require(path.join(__dirname, "../backend/node_modules/dotenv")).config({
  path: path.join(__dirname, "../backend/.env"),
});
const mongoose = require(path.join(__dirname, "../backend/node_modules/mongoose"));
const bcrypt = require(path.join(__dirname, "../backend/node_modules/bcryptjs"));

const adminEmail = (process.env.ADMIN_EMAIL || "admin@luxestay.com").trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminPassword || adminPassword.length < 8) {
  console.error("Set ADMIN_PASSWORD (>= 8 characters) in environment before running resetAdmin.js");
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI).then(async () => {
    const hashed = await bcrypt.hash(adminPassword, 12);
    const res = await mongoose.connection.collection("users").updateOne(
        { email: adminEmail },
        { $set: { password: hashed } }
    );
    console.log("Updated user password:", res);
    process.exit(0);
}).catch(console.error);
