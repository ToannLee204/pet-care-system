import { Op, col, fn, where } from "sequelize";

import {
    Appointment,
} from "../../models/index.js";

// Xây dựng quan hệ và giới hạn quyền truy cập lịch hẹn.
function relations(scope) {
    const {
        admin,
        customerUserId,
        employeeUserId,
    } = scope;

    return [
        {
            association: "customer",

            attributes: admin
                ? ["id", "fullName", "phone"]
                : ["fullName"],

            required: customerUserId !== undefined,

            where: customerUserId === undefined
                ? undefined
                : {
                    userId: customerUserId,
                },
        },

        {
            association: "employee",

            attributes: [
                "id",
                "fullName",
            ],

            required: employeeUserId !== undefined,

            where: employeeUserId === undefined
                ? undefined
                : {
                    userId: employeeUserId,
                    status: "ACTIVE",
                },
        },

        {
            association: "pet",

            attributes: [
                "id",
                "name",
            ],

            required: false,
        },
    ];
}

// Các trường thông tin chung của danh sách lịch hẹn.
const summary = [
    "id",
    "appointmentCode",
    "petId",
    "employeeId",
    "requestedEmployeeId",
    "bookingSource",
    "status",
    "startTime",
    "endTime",
    "totalDuration",
    "totalPrice",
    "expiredAt",
    "createdAt",
];

// Xây dựng điều kiện tìm kiếm và lọc lịch hẹn.
function filters(query, admin) {
    const result = {};

    // Lọc theo các trường có giá trị chính xác.
    for (const key of [
        "status",
        "bookingSource",
        "petId",
        "customerId",
        "employeeId",
    ]) {
        if (query[key] !== undefined) {
            result[key] = query[key];
        }
    }

    // Lọc theo ngày bắt đầu lịch hẹn tại Việt Nam.
    if (query.fromDate || query.toDate) {
        result.startTime = {};

        if (query.fromDate) {
            result.startTime[Op.gte] = new Date(
                query.fromDate + "T00:00:00+07:00"
            );
        }

        if (query.toDate) {
            result.startTime[Op.lte] = new Date(
                query.toDate + "T23:59:59+07:00"
            );
        }
    }

    // Tìm kiếm theo mã lịch hẹn.
    if (query.search) {
        const columns = [
            "appointment_code",
        ];

        // ADMIN được tìm thêm thông tin khách hàng và thú cưng.
        if (admin) {
            columns.push(
                "customer.full_name",
                "customer.phone",
                "pet.name"
            );
        }

        // Tìm chuỗi con, xử lý % và _ như ký tự thông thường.
        result[Op.or] = columns.map((name) =>
            where(
                fn("INSTR", col(name), query.search),
                {
                    [Op.gt]: 0,
                }
            )
        );
    }

    return result;
}

// Lấy danh sách lịch hẹn và tổng số bản ghi theo phạm vi quyền.
export function findPage(
    scope,
    query,
    { limit, offset },
    transaction
) {
    return Appointment.findAndCountAll({
        attributes: summary,

        where: filters(query, scope.admin),

        include: relations(scope),

        order: [
            ["startTime", "DESC"],
            ["id", "DESC"],
        ],

        limit,
        offset,
        transaction,
    });
}

// Lấy chi tiết lịch hẹn, dịch vụ và lịch sử thay đổi.
export function findDetail(scope, id, transaction) {
    const { admin } = scope;

    return Appointment.findOne({
        where: {
            id,
        },

        attributes: [
            ...summary,
            "weight",
            "furType",
            "estimatedPrice",
            "customerNote",
            "cancelReason",
            "confirmedAt",
            "checkedInAt",
            "startedAt",
            "readyAt",
            "completedAt",
            "cancelledAt",
            "updatedAt",
            "arrivedAt",

            // Thông tin quản trị.
            ...(admin ? [
                "customerId",
                "createdBy",
            ] : []),
        ],

        include: [
            ...relations(scope),

            // Nhân viên khách yêu cầu ban đầu.
            {
                association: "requestedEmployee",

                attributes: [
                    "id",
                    "fullName",
                ],

                required: false,
            },

            // Danh sách dịch vụ được ghi nhận trong lịch hẹn.
            {
                association: "details",

                separate: true,

                attributes: [
                    "id",
                    "appointmentId",
                    "serviceId",
                    "serviceName",
                    "price",
                    "duration",
                    "detailType",
                    "customerApprovedAt",

                    ...(admin ? [
                        "addedBy",
                        "note",
                    ] : []),
                ],

                order: [
                    ["id", "ASC"],
                ],
            },

            // Lịch sử thay đổi của lịch hẹn.
            {
                association: "histories",

                separate: true,

                attributes: [
                    "id",
                    "appointmentId",
                    "action",
                    "oldStatus",
                    "newStatus",
                    "createdAt",

                    // Chỉ ADMIN xem dữ liệu thay đổi nội bộ.
                    ...(admin ? [
                        "changedBy",
                        "note",
                        "oldData",
                        "newData",
                    ] : []),
                ],

                order: [
                    ["createdAt", "ASC"],
                    ["id", "ASC"],
                ],
            },
        ],

        transaction,
    });
}