import express from "express";
import { sendSuccess } from "../utils/api-response.util.js";
import authRoutes from "../modules/auth/auth.route.js";
const router = express.Router();

router.get("/health", (req, res) => {
  return sendSuccess(res, {
    message: "Pet Care API đang hoạt động",
    data: {
      status: "OK",
    },
  });
});
// Authentication Routes
router.use("/auth", authRoutes);
export default router;