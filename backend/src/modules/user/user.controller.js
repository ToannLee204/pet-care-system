import * as userService from "./user.service.js";

import { sendSuccess } from "../../utils/api-response.util.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";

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