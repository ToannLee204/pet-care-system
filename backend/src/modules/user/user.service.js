import * as userRepository from "./user.repository.js";

import { AppError } from "../../errors/app.error.js";
import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

// Lấy danh sách tài khoản
export async function getUsers(query) {
    const { search, role, status } = query;

    const { limit, offset } = getPaginationOptions(query);

    const { rows, count } = await userRepository.findUsers({
        search,
        role,
        status,
        limit,
        offset,
    });

    return {
        data: rows,
        pagination: buildPagination(query, count),
    };
}