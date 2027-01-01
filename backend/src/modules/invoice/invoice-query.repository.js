import { Op } from "sequelize";

import {
    Invoice,
    Appointment,
} from "../../models/index.js";

import {
    INVOICE_STATUSES,
} from "../../constants/invoice.constant.js";

import {
    buildBillingDateRange,
    buildBillingKeywordConditions,
    requireBillingTransaction,
} from "../../utils/billing-query.util.js";

// Các thuộc tính hóa đơn được sử dụng trong danh sách
const INVOICE_ATTRIBUTES = [
    "id",
    "invoiceCode",
    "appointmentId",
    "totalAmount",
    "status",
    "createdAt",
    "updatedAt",
];

// Thông tin lịch hẹn liên quan đến hóa đơn
const APPOINTMENT_ATTRIBUTES = [
    "id",
    "appointmentCode",
    "customerId",
    "petId",
    "employeeId",
    "status",
    "startTime",
    "readyAt",
    "completedAt",
];

// Thông tin thanh toán cơ bản được phép hiển thị
const PAYMENT_SUMMARY_ATTRIBUTES = [
    "id",
    "paymentMethod",
    "amount",
    "paidAt",
];

// Xây dựng phạm vi truy vấn hóa đơn do Service cung cấp
function buildAppointmentScope(scope) {
    // Phạm vi toàn bộ hóa đơn của quản trị viên
    if (scope?.type === "ALL") {
        return {};
    }

    // Phạm vi hóa đơn thuộc khách hàng xác định
    if (
        scope?.type === "CUSTOMER" &&
        Number.isSafeInteger(scope.customerId) &&
        scope.customerId > 0
    ) {
        return {
            customerId: scope.customerId,
        };
    }

    // Phạm vi hóa đơn thuộc lịch do nhân viên phụ trách
    if (
        scope?.type === "EMPLOYEE" &&
        Number.isSafeInteger(scope.employeeId) &&
        scope.employeeId > 0
    ) {
        return {
            employeeId: scope.employeeId,
        };
    }

    // Không tự động trả toàn bộ hóa đơn nếu thiếu phạm vi
    throw new Error(
        "Phạm vi truy vấn hóa đơn không hợp lệ."
    );
}

// Xây dựng điều kiện tìm kiếm và lọc danh sách hóa đơn
function buildInvoiceWhere(filters, scope) {
    const conditions = {};

    const {
        keyword,
        status,
        fromDate,
        toDate,
    } = filters;

    // Lọc theo trạng thái hóa đơn
    if (status) {
        conditions.status = status;
    }

    // Lọc theo thời điểm lập hóa đơn
    if (fromDate || toDate) {
        conditions.createdAt = buildBillingDateRange(
            fromDate,
            toDate
        );
    }

    // Tìm theo mã hóa đơn, mã lịch hẹn và tên thú cưng
    if (keyword) {
        const columns = [
            "Invoice.invoice_code",
            "appointment.appointment_code",
            "appointment.pet.name",
        ];

        // Tìm kiếm thông tin khách hàng trong phạm vi nội bộ
        if (scope.type !== "CUSTOMER") {
            columns.push(
                "appointment.customer.full_name",
                "appointment.customer.phone"
            );
        }

        conditions[Op.or] = buildBillingKeywordConditions(
            keyword,
            columns
        );
    }

    return conditions;
}

// Khai báo thông tin lịch hẹn và các quan hệ liên quan
function buildAppointmentInclude(scope, includeDetails = false) {
    const include = [
        {
            association: "customer",

            attributes: scope.type === "CUSTOMER"
                ? ["id", "fullName"]
                : ["id", "fullName", "phone"],

            paranoid: false,
            required: false,
        },
        {
            association: "pet",

            attributes: [
                "id",
                "name",
            ],

            paranoid: false,
            required: false,
        },
        {
            association: "employee",

            attributes: [
                "id",
                "fullName",
            ],

            paranoid: false,
            required: false,
        },
    ];

    // Chỉ tải chi tiết dịch vụ khi xem một hóa đơn
    if (includeDetails) {
        include.push({
            association: "details",

            attributes: [
                "id",
                "serviceId",
                "serviceName",
                "price",
                "duration",
                "detailType",
            ],

            separate: true,

            order: [
                ["id", "ASC"],
            ],
        });
    }

    return {
        association: "appointment",

        attributes: APPOINTMENT_ATTRIBUTES,

        required: true,

        where: buildAppointmentScope(scope),

        include,
    };
}

// Khai báo thông tin khoản thanh toán của hóa đơn
function buildInvoicePaymentInclude(paymentMethod) {
    const paymentInclude = {
        association: "payment",

        attributes: PAYMENT_SUMMARY_ATTRIBUTES,

        required: Boolean(paymentMethod),
    };

    // Chỉ lấy hóa đơn có phương thức thanh toán tương ứng
    if (paymentMethod) {
        paymentInclude.where = {
            paymentMethod,
        };
    }

    return paymentInclude;
}

// Lấy danh sách hóa đơn theo phạm vi, bộ lọc và phân trang
export async function findInvoices({
    scope,
    filters = {},
    limit,
    offset,
    transaction,
}) {
    const appointmentInclude = buildAppointmentInclude(scope);

    return Invoice.findAndCountAll({
        attributes: INVOICE_ATTRIBUTES,

        where: buildInvoiceWhere(filters, scope),

        include: [
            appointmentInclude,

            buildInvoicePaymentInclude(
                filters.paymentMethod
            ),
        ],

        distinct: true,

        limit,
        offset,

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        transaction,
    });
}

// Lấy chi tiết hóa đơn trong phạm vi được phép truy cập
export async function findInvoiceDetailById(
    invoiceId,
    scope,
    transaction
) {
    const include = [
        buildAppointmentInclude(scope, true),

        buildInvoicePaymentInclude(),
    ];

    // Chỉ cung cấp thông tin người lập cho truy vấn nội bộ
    if (scope.type !== "CUSTOMER") {
        include.push({
            association: "creator",

            attributes: [
                "id",
                "displayName",
            ],

            paranoid: false,
            required: false,
        });
    }

    return Invoice.findOne({
        where: {
            id: invoiceId,
        },

        attributes: scope.type === "CUSTOMER"
            ? INVOICE_ATTRIBUTES
            : [...INVOICE_ATTRIBUTES, "note"],

        include,

        transaction,
    });
}

// Tra cứu thông tin định danh để xác định lịch cần khóa
export async function findInvoiceReferenceById(
    invoiceId,
    transaction
) {
    return Invoice.findByPk(invoiceId, {
        attributes: [
            "id",
            "appointmentId",
        ],

        transaction,
    });
}

// Khóa lịch hẹn trước khi xử lý thanh toán hoặc trả thú cưng
export async function lockBillingAppointmentById(
    appointmentId,
    transaction
) {
    requireBillingTransaction(transaction);

    return Appointment.findByPk(appointmentId, {
        attributes: [
            "id",
            "appointmentCode",
            "customerId",
            "petId",
            "employeeId",
            "status",
            "totalPrice",
            "readyAt",
            "completedAt",
        ],

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Khóa hóa đơn và kiểm tra liên kết với lịch hẹn đã khóa
export async function lockInvoiceById(
    invoiceId,
    appointmentId,
    transaction
) {
    requireBillingTransaction(transaction);

    return Invoice.findOne({
        where: {
            id: invoiceId,
            appointmentId,
        },

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}

// Khóa hóa đơn theo lịch hẹn khi thực hiện trả thú cưng
export async function lockInvoiceByAppointmentId(
    appointmentId,
    transaction
) {
    requireBillingTransaction(transaction);

    return Invoice.findOne({
        where: {
            appointmentId,
        },

        transaction,

        lock: transaction.LOCK.UPDATE,
    });
}// Chuyển hóa đơn chưa thanh toán sang đã thanh toán
export async function markInvoiceAsPaid(
    invoiceId,
    transaction
) {
    requireBillingTransaction(transaction);

    const [affectedRows] = await Invoice.update(
        {
            status: INVOICE_STATUSES.PAID,
        },
        {
            where: {
                id: invoiceId,
                status: INVOICE_STATUSES.UNPAID,
            },

            transaction,

            validate: true,
        }
    );

    return affectedRows;
}