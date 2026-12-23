import express from "express";

import * as authController from "./auth.controller.js";

import {
    registerSchema,
    loginSchema,
} from "./auth.validation.js";

import { validate } from "../../middlewares/validate.middleware.js";

const router = express.Router();

// Đăng ký tài khoản
router.post(
    "/register",
    validate(registerSchema),
    authController.register
);

// Đăng nhập tài khoản
router.post(
    "/login",
    validate(loginSchema),
    authController.login
);

export default router;