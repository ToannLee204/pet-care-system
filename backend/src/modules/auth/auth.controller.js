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