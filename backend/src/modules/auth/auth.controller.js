import * as authService from "./auth.service.js";

import { sendSuccess } from "../../utils/api-response.util.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";

/**
 * Đăng ký tài khoản khách hàng
 */
export async function register(req, res) {
    const data = req.validated.body;

    const result = await authService.register(data);

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Đăng ký tài khoản thành công",
        data: result,
    });
}

/**
 * Đăng nhập tài khoản
 */
export async function login(req, res) {
    const data = req.validated.body;

    const result = await authService.login(data);

    res.set("Cache-Control", "no-store");
    res.set("Pragma", "no-cache");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Đăng nhập thành công",
        data: result,
    });
}

/**
 * Lấy thông tin tài khoản hiện tại
 */
export async function getCurrentUser(req, res) {
    const result = await authService.getCurrentUser(req.user);

    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy thông tin tài khoản thành công",
        data: result,
    });
}

/**
 * Đổi mật khẩu tài khoản
 */
export async function changePassword(req, res) {
    const userId = req.user.id;
    const data = req.validated.body;

    await authService.changePassword(userId, data);

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Đổi mật khẩu thành công",
    });
}

// Đăng xuất
export function logout(req, res) {
    res.set("Cache-Control", "no-store");

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Đăng xuất thành công",
    });
}