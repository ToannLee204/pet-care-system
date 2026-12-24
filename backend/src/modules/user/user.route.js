import express from "express";

import * as userController from "./user.controller.js";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    getUsersSchema,
    getUserByIdSchema,
    updateUserStatusSchema,
    updateMeSchema,
} from "./user.validation.js";

import {
    uploadSingleImage,
} from "../../middlewares/upload.middleware.js";

const router = express.Router();

// Yêu cầu đăng nhập đối với toàn bộ API của module User
router.use(authenticate);

// API quản lý thông tin cá nhân
// Cập nhật thông tin tài khoản cá nhân
router.patch(
    "/me",
    validate(updateMeSchema),
    userController.updateMe
);

// Cập nhật ảnh đại diện cá nhân
router.patch(
    "/me/avatar",
    uploadSingleImage("avatar"),
    userController.updateMyAvatar
);

// Xóa ảnh đại diện cá nhân
router.delete(
    "/me/avatar",
    userController.deleteMyAvatar
);

// API quản lý tài khoản dành cho Admin
// Lấy danh sách tài khoản
router.get(
    "/",
    authorize(USER_ROLES.ADMIN),
    validate(getUsersSchema),
    userController.getUsers
);

// Lấy chi tiết tài khoản
router.get(
    "/:id",
    authorize(USER_ROLES.ADMIN),
    validate(getUserByIdSchema),
    userController.getUserById
);

// Khóa hoặc mở khóa tài khoản
router.patch(
    "/:id/status",
    authorize(USER_ROLES.ADMIN),
    validate(updateUserStatusSchema),
    userController.updateUserStatus
);



export default router;