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

import * as historyRepository
    from "./payment-history.repository.js";

// Chuyển ngày dạng YYYY-MM-DD thành thời điểm
// bắt đầu ngày theo múi giờ Việt Nam
function startOfVietnamDay(value, addDays = 0) {
    const date = new Date(
        `${value}T00:00:00+07:00`
    );

    // Cộng thêm ngày khi cần xác định
    // thời điểm kết thúc khoảng thời gian tìm kiếm
    date.setUTCDate(
        date.getUTCDate() + addDays
    );

    return date;
}

// PM06 - Lấy danh sách lịch sử thanh toán
// theo phương thức, từ khóa và khoảng thời gian
export async function getPayments(query) {
    const {
        paymentMethod,
        keyword,
        fromDate,
        toDate,
    } = query;

    // Tính giới hạn và vị trí bắt đầu của trang
    const paginationOptions =
        getPaginationOptions(query);

    // Truy vấn các khoản thanh toán phù hợp
    const { rows, count } =
        await historyRepository.findPaymentHistory({
            ...paginationOptions,

            paymentMethod,

            keyword,

            // Bắt đầu từ 00:00:00 của ngày tìm kiếm
            paidFrom: fromDate
                ? startOfVietnamDay(fromDate)
                : undefined,

            // Giới hạn trước 00:00:00 của ngày kế tiếp
            paidBefore: toDate
                ? startOfVietnamDay(toDate, 1)
                : undefined,
        });

    return {
        data: rows,

        pagination: buildPagination(
            query,
            count
        ),
    };
}

// PM07 - Lấy thông tin chi tiết một khoản thanh toán
export async function getPaymentById(id) {
    // Tìm khoản thanh toán theo ID
    const payment =
        await historyRepository.findPaymentHistoryById(
            id
        );

    // Không tìm thấy khoản thanh toán tương ứng
    if (!payment) {
        throw new AppError(
            "Không tìm thấy khoản thanh toán.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return payment;
}

