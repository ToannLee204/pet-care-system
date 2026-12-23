import express from "express";

import * as authController from "./auth.controller.js";

import { registerSchema } from "./auth.validation.js";

import { validate } from "../../middlewares/validate.middleware.js";

const router = express.Router();

// Đăng ký tài khoản khách hàng
router.post(
    "/register",
    validate(registerSchema),
    authController.register
);

export default router;