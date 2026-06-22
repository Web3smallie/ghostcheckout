import dotenv from "dotenv";
dotenv.config({ path: ".env" });

import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 3001;
app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.json({ status: "GhostCheckout API running", version: "1.0.0" });
});

// Routes
import checkoutRoutes from "./routes/checkout";
import zkloginRoutes from "./routes/zklogin";
app.use("/api", checkoutRoutes);
app.use("/api/zklogin", zkloginRoutes);

app.listen(PORT, () => {
  console.log(`GhostCheckout API running on port ${PORT}`);
});

export default app;