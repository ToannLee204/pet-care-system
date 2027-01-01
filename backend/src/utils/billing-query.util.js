import {
    Op,
    col,
    fn,
    where,
} from "sequelize";

// Tạo điều kiện lọc ngày theo múi giờ Việt Nam
export function buildBillingDateRange(fromDate, toDate) {
    const range = {};

    // Lấy từ đầu ngày bắt đầu
    if (fromDate) {
        range[Op.gte] = new Date(
            `${fromDate}T00:00:00+07:00`
        );
    }

    // Lấy đến trước đầu ngày tiếp theo
    if (toDate) {
        const nextDay = new Date(
            `${toDate}T00:00:00+07:00`
        );

        nextDay.setUTCDate(nextDay.getUTCDate() + 1);

        range[Op.lt] = nextDay;
    }

    return range;
}

// Tạo điều kiện tìm kiếm chuỗi trên các cột được chỉ định
export function buildBillingKeywordConditions(keyword, columns) {
    return columns.map((columnName) =>
        where(
            fn("LOCATE", keyword, col(columnName)),
            {
                [Op.gt]: 0,
            }
        )
    );
}

// Yêu cầu transaction đối với thao tác khóa và ghi dữ liệu
export function requireBillingTransaction(transaction) {
    if (!transaction || transaction.finished) {
        throw new Error(
            "Thao tác thanh toán yêu cầu transaction đang hoạt động."
        );
    }
}