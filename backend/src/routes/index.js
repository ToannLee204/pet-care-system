import express from "express";
import { sendSuccess } from "../utils/api-response.util.js";
import authRoutes from "../modules/auth/auth.route.js";
import userRoutes from "../modules/user/user.route.js";
import customerRoutes from "../modules/customer/customer.route.js";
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
// Quản lý tài khoản
router.use("/users", userRoutes);
// Quản lý khách hàng
router.use("/customers", customerRoutes);
export default router;