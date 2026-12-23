import express from "express";

import * as authController from "./auth.controller.js";

import {
    registerSchema,
    loginSchema,
    changePasswordSchema,
} from "./auth.validation.js";

import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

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

// Lấy thông tin tài khoản hiện tại
router.get(
    "/me",
    authenticate,
    authController.getCurrentUser
);

// Đổi mật khẩu
router.patch(
    "/change-password",
    authenticate,
    validate(changePasswordSchema),
    authController.changePassword
);

// Đăng xuất
router.post(
    "/logout",
    authenticate,
    authController.logout
);

export default router;