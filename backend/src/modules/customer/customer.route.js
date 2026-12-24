import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();
// Yêu cầu đăng nhập đối với toàn bộ API của module Customer
router.use(authenticate);

export default router;