import * as userService from "./user.service.js";

import { sendSuccess } from "../../utils/api-response.util.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import { USER_STATUSES } from "../../constants/user.constant.js";

// Lấy danh sách tài khoản
export async function getUsers(req, res) {
    const result = await userService.getUsers(
        req.validated.query
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy danh sách tài khoản thành công",
        data: result.data,
        pagination: result.pagination,
    });
}

// Lấy chi tiết tài khoản
export async function getUserById(req, res) {
    const { id } = req.validated.params;

    const result = await userService.getUserById(id);

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy chi tiết tài khoản thành công",
        data: result,
    });
}

// Khóa hoặc mở khóa tài khoản
export async function updateUserStatus(req, res) {
    const { id } = req.validated.params;
    const { status } = req.validated.body;

    const result = await userService.changeUserStatus(
        req.user.id,
        id,
        status
    );

    const message = result.status === USER_STATUSES.LOCKED
        ? "Khóa tài khoản thành công"
        : "Mở khóa tài khoản thành công";

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message,
        data: result,
    });
}

// Cập nhật thông tin tài khoản cá nhân
export async function updateMe(req, res) {
    const result = await userService.updateMe(
        req.user.id,
        req.validated.body
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Cập nhật thông tin tài khoản thành công",
        data: result,
    });
}

// Cập nhật ảnh đại diện cá nhân
export async function updateMyAvatar(req, res) {
    const result = await userService.updateMyAvatar(
        req.user.id,
        req.file.buffer
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Cập nhật ảnh đại diện thành công",
        data: result,
    });
}

// Xóa ảnh đại diện cá nhân
export async function deleteMyAvatar(req, res) {
    const result = await userService.deleteMyAvatar(
        req.user.id
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Xóa ảnh đại diện thành công",
        data: result,
    });
}