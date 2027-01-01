import { Op } from "sequelize";

import {
    Payment,
    Employee,
    User,
    Customer,
} from "../../models/index.js";

import {
    buildBillingDateRange,
    buildBillingKeywordConditions,
    requireBillingTransaction,
} from "../../utils/billing-query.util.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

import {
    USER_STATUSES,
} from "../../constants/user.constant.js";

// Xây dựng điều kiện tìm kiếm và lọc khoản thanh toán
function buildPaymentWhere(filters) {
    const conditions = {};

    const {
        keyword,
        paymentMethod,
        fromDate,
        toDate,
    } = filters;

    // Lọc theo phương thức thanh toán
    if (paymentMethod) {
        conditions.paymentMethod = paymentMethod;
    }

    // Lọc theo thời điểm thực tế nhận tiền
    if (fromDate || toDate) {
        conditions.paidAt = buildBillingDateRange(
            fromDate,
            toDate
        );
    }

    // Tìm kiếm theo mã hóa đơn hoặc mã giao dịch
    if (keyword) {
        conditions[Op.or] = buildBillingKeywordConditions(
            keyword,
            [
                "invoice.invoice_code",
                "Payment.transaction_code",
            ]
        );
    }

    return conditions;
}

// Khai báo các quan hệ phục vụ tra cứu khoản thanh toán
function buildPaymentIncludes() {
    return [
        {
            association: "invoice",

            attributes: [
                "id",
                "invoiceCode",
                "appointmentId",
                "totalAmount",
                "status",
            ],

            required: true,
        },
        {
            association: "confirmedByUser",

            attributes: [
                "id",
                "displayName",
            ],

            paranoid: false,
            required: false,
        },
    ];
}

// Lấy danh sách khoản thanh toán phục vụ quản trị
export async function findPayments({
    filters = {},
    limit,
    offset,
    transaction,
}) {
    return Payment.findAndCountAll({
        where: buildPaymentWhere(filters),

        attributes: [
            "id",
            "invoiceId",
            "paymentMethod",
            "amount",
            "transactionCode",
            "confirmedBy",
            "paidAt",
            "createdAt",
        ],

        include: buildPaymentIncludes(),

        distinct: true,

        limit,
        offset,

        order: [
            ["paidAt", "DESC"],
            ["id", "DESC"],
        ],

        transaction,
    });
}

// Lấy thông tin chi tiết khoản thanh toán
export async function findPaymentById(
    paymentId,
    transaction
) {
    return Payment.findByPk(paymentId, {
        include: buildPaymentIncludes(),

        transaction,
    });
}

// Tìm khoản thanh toán đã ghi nhận của một hóa đơn
export async function findPaymentByInvoiceId(
    invoiceId,
    transaction
) {
    return Payment.findOne({
        where: {
            invoiceId,
        },

        transaction,
    });
}

// Khóa khoản thanh toán để kiểm tra thu trùng hoặc bàn giao
export async function lockPaymentByInvoiceId(
    invoiceId,
    transaction
) {
    requireBillingTransaction(transaction);

    return Payment.findOne({
        where: {
            invoiceId,
        },

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Tra cứu khoản thanh toán theo mã giao dịch
export async function findPaymentByTransactionCode(
    transactionCode,
    transaction
) {
    if (
        typeof transactionCode !== "string" ||
        !transactionCode.trim()
    ) {
        return null;
    }

    return Payment.findOne({
        where: {
            transactionCode,
        },

        transaction,
    });
}

// Ghi nhận khoản thanh toán thành công cho hóa đơn
export async function createPayment(
    {
        invoiceId,
        paymentMethod,
        amount,
        transactionCode = null,
        confirmedBy = null,
        paidAt,
        note = null,
    },
    transaction
) {
    requireBillingTransaction(transaction);

    return Payment.create(
        {
            invoiceId,
            paymentMethod,
            amount,
            transactionCode,
            confirmedBy,
            paidAt,
            note,
        },
        {
            transaction,

            validate: true,
        }
    );
}

// Khóa chia sẻ hồ sơ nhân viên đang hoạt động khi thu tiền
export async function lockActivePaymentEmployee(
    userId,
    transaction
) {
    requireBillingTransaction(transaction);

    return Employee.findOne({
        where: {
            userId,
            status: EMPLOYEE_STATUSES.ACTIVE,
        },

        attributes: [
            "id",
            "userId",
            "status",
        ],

        transaction,

        lock: transaction.LOCK.SHARE,
    });
}

// Khóa chia sẻ tài khoản và xác minh lại quyền của người thu tiền
export async function lockActivePaymentUser(
    userId,
    role,
    transaction
) {
    requireBillingTransaction(transaction);

    return User.findOne({
        where: {
            id: userId,
            role,
            status: USER_STATUSES.ACTIVE,
        },

        attributes: [
            "id",
            "role",
            "status",
        ],

        transaction,

        lock: transaction.LOCK.SHARE,
    });
}

// Khóa chia sẻ hồ sơ khách hàng khi tạo yêu cầu thanh toán
export async function lockPaymentCustomerByUserId(
    userId,
    transaction
) {
    requireBillingTransaction(transaction);

    return Customer.findOne({
        where: {
            userId,
        },

        attributes: [
            "id",
            "userId",
        ],

        transaction,

        lock: transaction.LOCK.SHARE,
    });
}