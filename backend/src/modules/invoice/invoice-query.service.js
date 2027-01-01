import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    AppError,
} from "../../errors/app.error.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import * as authRepository from "../auth/auth.repository.js";

import * as invoiceQueryRepository from "./invoice-query.repository.js";

// Xác định phạm vi hóa đơn tài khoản hiện tại được phép truy cập
async function resolveInvoiceScope(user) {
    // Quản trị viên được xem toàn bộ hóa đơn
    if (user.role === USER_ROLES.ADMIN) {
        return {
            type: "ALL",
        };
    }

    // Nhân viên chỉ được xem hóa đơn thuộc lịch mình phụ trách
    if (user.role === USER_ROLES.STAFF) {
        const employee =
            await authRepository.findActiveEmployeeByUserId(
                user.id
            );

        // Chỉ cho phép truy cập khi hồ sơ nhân viên còn hoạt động
        if (employee) {
            return {
                type: "EMPLOYEE",
                employeeId: employee.id,
            };
        }
    }

    // Từ chối các trường hợp không đủ quyền truy cập
    throw new AppError(
        "Bạn không có quyền xem hóa đơn.",
        HTTP_STATUS.FORBIDDEN
    );
}

// Lấy danh sách hóa đơn theo quyền truy cập của ADMIN hoặc STAFF
export async function getInvoices(user, query) {
    // Xác định phạm vi hóa đơn được phép truy cập
    const scope = await resolveInvoiceScope(user);

    // Lấy thông tin phân trang đã được chuẩn hóa
    const {
        limit,
        offset,
    } = getPaginationOptions(query);

    // Truy vấn danh sách hóa đơn theo bộ lọc và phạm vi
    const {
        rows,
        count,
    } = await invoiceQueryRepository.findInvoices({
        scope,
        filters: query,
        limit,
        offset,
    });

    // Trả danh sách hóa đơn và thông tin phân trang
    return {
        data: rows,
        pagination: buildPagination(query, count),
    };
}

// Lấy chi tiết hóa đơn trong phạm vi tài khoản được phép truy cập
export async function getInvoiceById(user, invoiceId) {
    // Xác định phạm vi truy cập của người dùng
    const scope = await resolveInvoiceScope(user);

    // Truy vấn hóa đơn kèm thông tin lịch hẹn và dịch vụ
    const invoice =
        await invoiceQueryRepository.findInvoiceDetailById(
            invoiceId,
            scope
        );

    // Không tiết lộ hóa đơn ngoài phạm vi được phép truy cập
    if (!invoice) {
        throw new AppError(
            "Không tìm thấy hóa đơn.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return invoice;
}

