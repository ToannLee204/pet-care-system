import {
    Review,
    Appointment,
    Customer,
    User,
    Pet,
} from "../../models/index.js";

// Danh sách thuộc tính đánh giá dùng trong nội bộ
const REVIEW_ATTRIBUTES = [
    "id",
    "appointmentId",
    "createdBy",
    "rating",
    "comment",
    "reply",
    "repliedBy",
    "repliedAt",
    "isVisible",
    "createdAt",
    "updatedAt",
];

// Danh sách thuộc tính được phép hiển thị công khai
const PUBLIC_REVIEW_ATTRIBUTES = [
    "id",
    "rating",
    "comment",
    "reply",
    "repliedAt",
    "createdAt",
];

// Tìm hồ sơ khách hàng thông qua tài khoản đăng nhập
export async function findCustomerByUserId(
    userId,
    transaction
) {
    return Customer.findOne({
        where: {
            userId,
        },
        attributes: [
            "id",
            "userId",
        ],
        transaction,
    });
}

// Tìm và khóa tài khoản thực hiện thao tác quản trị đánh giá
export async function findReviewActorByIdForUpdate(
    userId,
    transaction
) {
    return User.findByPk(userId, {
        attributes: [
            "id",
            "role",
            "status",
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Tìm và khóa lịch hẹn để kiểm tra trước khi tạo đánh giá
export async function findAppointmentByIdForUpdate(
    appointmentId,
    transaction
) {
    return Appointment.findByPk(appointmentId, {
        attributes: [
            "id",
            "appointmentCode",
            "customerId",
            "petId",
            "status",
            "completedAt",
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Tìm đánh giá theo lịch hẹn, bao gồm cả đánh giá đã bị ẩn
export async function findReviewByAppointmentId(
    appointmentId,
    transaction
) {
    return Review.findOne({
        where: {
            appointmentId,
        },
        attributes: [
            "id",
            "appointmentId",
            "createdBy",
            "isVisible",
        ],
        transaction,
    });
}

// Tạo đánh giá mới cho một lịch hẹn
export async function createReview(
    {
        appointmentId,
        createdBy,
        rating,
        comment,
    },
    transaction
) {
    return Review.create(
        {
            appointmentId,
            createdBy,
            rating,
            comment,
        },
        {
            fields: [
                "appointmentId",
                "createdBy",
                "rating",
                "comment",
            ],
            transaction,
        }
    );
}

// Tìm đánh giá theo mã đánh giá
export async function findReviewById(
    reviewId,
    transaction
) {
    return Review.findByPk(reviewId, {
        attributes: REVIEW_ATTRIBUTES,
        transaction,
    });
}

// Tìm và khóa đánh giá trước khi cập nhật
export async function findReviewByIdForUpdate(
    reviewId,
    transaction
) {
    return Review.findByPk(reviewId, {
        attributes: REVIEW_ATTRIBUTES,
        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Lấy danh sách đánh giá của tài khoản khách hàng
export async function findMyReviews(
    {
        userId,
        rating,
        limit,
        offset,
    },
    transaction
) {
    const where = {
        createdBy: userId,
    };

    // Lọc theo số sao nếu khách hàng truyền điều kiện
    if (rating !== undefined) {
        where.rating = rating;
    }

    return Review.findAndCountAll({
        where,

        attributes: [
            "id",
            "appointmentId",
            "rating",
            "comment",
            "reply",
            "repliedAt",
            "isVisible",
            "createdAt",
            "updatedAt",
        ],

        include: [
            {
                model: Appointment,
                as: "appointment",
                attributes: [
                    "id",
                    "appointmentCode",
                    "completedAt",
                ],
                required: false,

                include: [
                    {
                        model: Pet,
                        as: "pet",
                        attributes: [
                            "id",
                            "name",
                        ],
                        required: false,
                    },
                ],
            },
        ],

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        limit,
        offset,
        transaction,
    });
}

// Lấy danh sách đánh giá được phép hiển thị công khai
export async function findPublicReviews(
    {
        rating,
        limit,
        offset,
    },
    transaction
) {
    const where = {
        isVisible: true,
    };

    // Lọc đánh giá công khai theo số sao
    if (rating !== undefined) {
        where.rating = rating;
    }

    return Review.findAndCountAll({
        where,

        attributes: PUBLIC_REVIEW_ATTRIBUTES,

        include: [
            {
                model: User,
                as: "author",
                attributes: [
                    "displayName",
                ],
                required: false,
            },
        ],

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        limit,
        offset,
        transaction,
    });
}

// Lấy danh sách đánh giá dành cho quản trị viên
export async function findAllReviews(
    {
        rating,
        isVisible,
        appointmentId,
        createdBy,
        limit,
        offset,
    },
    transaction
) {
    const where = {};

    // Lọc theo số sao
    if (rating !== undefined) {
        where.rating = rating;
    }

    // Lọc theo trạng thái hiển thị
    if (isVisible !== undefined) {
        where.isVisible = isVisible;
    }

    // Lọc theo lịch hẹn
    if (appointmentId !== undefined) {
        where.appointmentId = appointmentId;
    }

    // Lọc theo tài khoản đã gửi đánh giá
    if (createdBy !== undefined) {
        where.createdBy = createdBy;
    }

    return Review.findAndCountAll({
        where,

        attributes: REVIEW_ATTRIBUTES,

        include: [
            {
                model: User,
                as: "author",
                attributes: [
                    "id",
                    "displayName",
                ],
                required: false,
            },

            {
                model: User,
                as: "repliedByUser",
                attributes: [
                    "id",
                    "displayName",
                ],
                required: false,
            },

            {
                model: Appointment,
                as: "appointment",
                attributes: [
                    "id",
                    "appointmentCode",
                    "customerId",
                    "completedAt",
                ],
                required: false,
            },
        ],

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        limit,
        offset,
        transaction,
    });
}

// Lấy thông tin chi tiết đánh giá dành cho quản trị viên
export async function findReviewDetailById(
    reviewId,
    transaction
) {
    return Review.findByPk(reviewId, {
        attributes: REVIEW_ATTRIBUTES,

        include: [
            {
                model: User,
                as: "author",
                attributes: [
                    "id",
                    "displayName",
                ],
                required: false,
            },

            {
                model: User,
                as: "repliedByUser",
                attributes: [
                    "id",
                    "displayName",
                ],
                required: false,
            },

            {
                model: Appointment,
                as: "appointment",
                attributes: [
                    "id",
                    "appointmentCode",
                    "customerId",
                    "petId",
                    "status",
                    "completedAt",
                ],
                required: false,

                include: [
                    {
                        model: Customer,
                        as: "customer",
                        attributes: [
                            "id",
                            "userId",
                        ],
                        required: false,
                    },

                    {
                        model: Pet,
                        as: "pet",
                        attributes: [
                            "id",
                            "name",
                        ],
                        required: false,
                    },
                ],
            },
        ],

        transaction,
    });
}

// Cập nhật nội dung, người phản hồi và thời gian phản hồi
// export async function updateReviewReply(
//     reviewId,
//     {
//         reply,
//         repliedBy,
//         repliedAt,
//     },
//     transaction
// ) {
//     const [affectedRows] = await Review.update(
//         {
//             reply,
//             repliedBy,
//             repliedAt,
//         },
//         {
//             where: {
//                 id: reviewId,
//             },
//             fields: [
//                 "reply",
//                 "repliedBy",
//                 "repliedAt",
//             ],
//             transaction,
//         }
//     );

//     return affectedRows;
// }

// Ghi phản hồi lần đầu và thông tin quản trị viên thực hiện
export async function updateReviewReply(
    reviewId,
    {
        reply,
        repliedBy,
        repliedAt,
    },
    transaction
) {
    const [affectedRows] = await Review.update(
        {
            reply,
            repliedBy,
            repliedAt,
        },
        {
            where: {
                id: reviewId,
                reply: null,
                repliedBy: null,
                repliedAt: null,
            },

            fields: [
                "reply",
                "repliedBy",
                "repliedAt",
            ],

            transaction,
        }
    );

    return affectedRows;
}

// Cập nhật trạng thái ẩn hoặc hiện đánh giá
export async function updateReviewVisibility(
    reviewId,
    isVisible,
    transaction
) {
    const [affectedRows] = await Review.update(
        {
            isVisible,
        },
        {
            where: {
                id: reviewId,
            },
            fields: [
                "isVisible",
            ],
            transaction,
        }
    );

    return affectedRows;
}