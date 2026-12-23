import express from "express";

import * as userController from "./user.controller.js";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

const router = express.Router();

// Yêu cầu đăng nhập đối với toàn bộ API của module User
router.use(authenticate);

// API quản lý thông tin cá nhân


// API quản lý tài khoản dành cho Admin


export default router;