import { UniqueConstraintError } from "sequelize";

import { sequelize } from "../../models/index.js";
import { AppError } from "../../errors/app.error.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import * as reviewRepository from "./review.repository.js";

// Khóa và kiểm tra lại quyền quản trị trong transaction
async function lockReviewAdmin(
    userId,
    transaction
) {
    // Khóa tài khoản để tránh thay đổi trạng thái khi đang xử lý
    const user =
        await reviewRepository.findReviewActorByIdForUpdate(
            userId,
            transaction
        );

    // Kiểm tra tài khoản còn tồn tại và đủ quyền quản trị
    if (
        !user ||
        user.status !== USER_STATUSES.ACTIVE ||
        user.role !== USER_ROLES.ADMIN
    ) {
        throw new AppError(
            "Bạn không có quyền thực hiện thao tác này",
            HTTP_STATUS.FORBIDDEN
        );
    }

    return user;
}

// Khóa và kiểm tra lại quyền khách hàng trước khi tạo đánh giá
async function lockReviewCustomer(
    userId,
    transaction
) {
    // Khóa tài khoản để tránh thay đổi trạng thái khi đang xử lý
    const user =
        await reviewRepository.findReviewActorByIdForUpdate(
            userId,
            transaction
        );

    // Kiểm tra tài khoản còn tồn tại, hoạt động và đúng vai trò
    if (
        !user ||
        user.status !== USER_STATUSES.ACTIVE ||
        user.role !== USER_ROLES.CUSTOMER
    ) {
        throw new AppError(
            "Bạn không có quyền thực hiện thao tác này",
            HTTP_STATUS.FORBIDDEN
        );
    }

    return user;
}

// Khóa đánh giá và kiểm tra sự tồn tại trước khi cập nhật
async function lockExistingReview(
    reviewId,
    transaction
) {
    const review =
        await reviewRepository.findReviewByIdForUpdate(
            reviewId,
            transaction
        );

    // Không cho phép cập nhật đánh giá không tồn tại
    if (!review) {
        throw new AppError(
            "Không tìm thấy đánh giá",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return review;
}

// Kiểm tra đánh giá đã có thông tin phản hồi hay chưa
function ensureReviewNotReplied(review) {
    // Chặn ghi đè nếu đã tồn tại bất kỳ thông tin phản hồi nào
    if (
        review.reply !== null ||
        review.repliedBy !== null ||
        review.repliedAt !== null
    ) {
        throw new AppError(
            "Đánh giá này đã có thông tin phản hồi",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Đọc lại thông tin chi tiết đánh giá sau khi cập nhật
async function getUpdatedReviewDetail(
    reviewId,
    transaction
) {
    const review =
        await reviewRepository.findReviewDetailById(
            reviewId,
            transaction
        );

    // Hủy transaction nếu không thể đọc lại đánh giá
    if (!review) {
        throw new AppError(
            "Không thể đọc lại thông tin đánh giá",
            HTTP_STATUS.INTERNAL_SERVER_ERROR
        );
    }

    return buildAdminReviewDetailResponse(review);
}

// Chuẩn hóa dữ liệu đánh giá trả về sau khi tạo thành công
function buildCreatedReviewResponse(review) {
    return {
        id: review.id,
        appointmentId: review.appointmentId,
        rating: review.rating,
        comment: review.comment,
        isVisible: review.isVisible,
        createdAt: review.createdAt,
    };
}

// Chuẩn hóa thông tin đánh giá cá nhân và lịch hẹn liên quan
function buildMyReviewResponse(review) {
    const appointment = review.appointment;
    const pet = appointment?.pet;

    return {
        id: review.id,
        appointmentId: review.appointmentId,
        rating: review.rating,
        comment: review.comment,
        reply: review.reply,
        repliedAt: review.repliedAt,
        isVisible: review.isVisible,
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,

        appointment: appointment
            ? {
                id: appointment.id,
                appointmentCode: appointment.appointmentCode,
                completedAt: appointment.completedAt,

                pet: pet
                    ? {
                        id: pet.id,
                        name: pet.name,
                    }
                    : null,
            }
            : null,
    };
}

// Chuẩn hóa dữ liệu đánh giá được phép hiển thị công khai
function buildPublicReviewResponse(review) {
    // Sử dụng tên thay thế khi tài khoản không còn khả dụng
    const displayName =
        review.author?.displayName?.trim() || "Khách hàng";

    return {
        id: review.id,

        author: {
            displayName,
        },

        rating: review.rating,
        comment: review.comment,
        reply: review.reply,
        repliedAt: review.repliedAt,
        createdAt: review.createdAt,
    };
}

// Chuẩn hóa thông tin tài khoản liên quan đến đánh giá
function buildReviewUserResponse(user) {
    if (!user) {
        return null;
    }

    return {
        id: user.id,
        displayName: user.displayName,
    };
}

// Chuẩn hóa thông tin đánh giá trong danh sách quản trị
function buildAdminReviewResponse(review) {
    const appointment = review.appointment;

    return {
        id: review.id,
        appointmentId: review.appointmentId,
        createdBy: review.createdBy,

        rating: review.rating,
        comment: review.comment,

        reply: review.reply,
        repliedBy: review.repliedBy,
        repliedAt: review.repliedAt,

        isVisible: review.isVisible,

        createdAt: review.createdAt,
        updatedAt: review.updatedAt,

        author: buildReviewUserResponse(
            review.author
        ),

        repliedByUser: buildReviewUserResponse(
            review.repliedByUser
        ),

        appointment: appointment
            ? {
                id: appointment.id,
                appointmentCode: appointment.appointmentCode,
                customerId: appointment.customerId,
                completedAt: appointment.completedAt,
            }
            : null,
    };
}

// Chuẩn hóa thông tin chi tiết đánh giá dành cho Admin
function buildAdminReviewDetailResponse(review) {
    const appointment = review.appointment;
    const customer = appointment?.customer;
    const pet = appointment?.pet;

    return {
        ...buildAdminReviewResponse(review),

        appointment: appointment
            ? {
                id: appointment.id,
                appointmentCode: appointment.appointmentCode,
                customerId: appointment.customerId,
                petId: appointment.petId,
                status: appointment.status,
                completedAt: appointment.completedAt,

                customer: customer
                    ? {
                        id: customer.id,
                        userId: customer.userId,
                    }
                    : null,

                pet: pet
                    ? {
                        id: pet.id,
                        name: pet.name,
                    }
                    : null,
            }
            : null,
    };
}

// RV01 - Khách hàng gửi đánh giá sau khi hoàn thành lịch hẹn
export async function createReview(
    userId,
    appointmentId,
    {
        rating,
        comment,
    }
) {
    return sequelize.transaction(async (transaction) => {
        // Khóa và kiểm tra lại tài khoản khách hàng trong transaction
        const user = await lockReviewCustomer(
            userId,
            transaction
        );

        // Khóa lịch hẹn để xử lý các yêu cầu đánh giá đồng thời
        const appointment =
            await reviewRepository.findAppointmentByIdForUpdate(
                appointmentId,
                transaction
            );

        // Kiểm tra lịch hẹn có tồn tại hay không
        if (!appointment) {
            throw new AppError(
                "Không tìm thấy lịch hẹn",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Tìm hồ sơ khách hàng từ tài khoản đã được kiểm tra
        const customer =
            await reviewRepository.findCustomerByUserId(
                user.id,
                transaction
            );

        // Kiểm tra quyền sở hữu lịch hẹn
        if (
            !customer ||
            appointment.customerId !== customer.id
        ) {
            throw new AppError(
                "Không tìm thấy lịch hẹn",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Chỉ cho phép đánh giá sau khi đã bàn giao thú cưng
        if (
            appointment.status !==
            APPOINTMENT_STATUSES.COMPLETED
        ) {
            throw new AppError(
                "Chỉ có thể đánh giá lịch hẹn đã hoàn thành",
                HTTP_STATUS.CONFLICT
            );
        }

        // Kiểm tra lịch hẹn đã được đánh giá hay chưa
        const existingReview =
            await reviewRepository.findReviewByAppointmentId(
                appointment.id,
                transaction
            );

        // Đánh giá bị ẩn vẫn được tính là đã đánh giá
        if (existingReview) {
            throw new AppError(
                "Lịch hẹn này đã được đánh giá",
                HTTP_STATUS.CONFLICT
            );
        }

        let review;

        try {
            // Tạo đánh giá bằng tài khoản đã được khóa và xác minh
            review = await reviewRepository.createReview(
                {
                    appointmentId: appointment.id,
                    createdBy: user.id,
                    rating,
                    comment: comment ?? null,
                },
                transaction
            );
        } catch (error) {
            // Xử lý trường hợp vi phạm khóa duy nhất khi ghi đồng thời
            if (error instanceof UniqueConstraintError) {
                throw new AppError(
                    "Lịch hẹn này đã được đánh giá",
                    HTTP_STATUS.CONFLICT
                );
            }

            // Chuyển lỗi khác đến middleware xử lý lỗi chung
            throw error;
        }

        // Trả về thông tin đánh giá đã được tạo
        return buildCreatedReviewResponse(review);
    });
}

// RV02 - Lấy danh sách đánh giá của khách hàng đang đăng nhập
export async function getMyReviews(userId, query) {
    // Tính giới hạn và vị trí bắt đầu phân trang
    const { limit, offset } = getPaginationOptions(query);

    // Chỉ truy vấn đánh giá do tài khoản hiện tại tạo
    const { rows, count } =
        await reviewRepository.findMyReviews({
            userId,
            rating: query.rating,
            limit,
            offset,
        });

    // Chuẩn hóa dữ liệu và thông tin phân trang
    return {
        data: rows.map(buildMyReviewResponse),
        pagination: buildPagination(query, count),
    };
}

// RV03 - Lấy danh sách đánh giá được phép hiển thị công khai
export async function getPublicReviews(query) {
    // Tính giới hạn và vị trí bắt đầu phân trang
    const { limit, offset } = getPaginationOptions(query);

    // Truy vấn các đánh giá đang được phép hiển thị
    const { rows, count } =
        await reviewRepository.findPublicReviews({
            rating: query.rating,
            limit,
            offset,
        });

    // Chỉ trả về thông tin được phép công khai
    return {
        data: rows.map(buildPublicReviewResponse),
        pagination: buildPagination(query, count),
    };
}

// RV04 - Lấy danh sách toàn bộ đánh giá dành cho Admin
export async function getAllReviews(query) {
    // Tính thông tin phân trang
    const { limit, offset } = getPaginationOptions(query);

    // Truy vấn danh sách đánh giá theo các điều kiện lọc
    const { rows, count } =
        await reviewRepository.findAllReviews({
            rating: query.rating,
            isVisible: query.isVisible,
            appointmentId: query.appointmentId,
            createdBy: query.createdBy,
            limit,
            offset,
        });

    // Chuẩn hóa dữ liệu đánh giá và thông tin phân trang
    return {
        data: rows.map(buildAdminReviewResponse),
        pagination: buildPagination(query, count),
    };
}

// RV05 - Lấy chi tiết đánh giá dành cho Admin
export async function getReviewDetail(reviewId) {
    // Tìm đánh giá và các thông tin liên quan
    const review =
        await reviewRepository.findReviewDetailById(
            reviewId
        );

    // Kiểm tra đánh giá có tồn tại hay không
    if (!review) {
        throw new AppError(
            "Không tìm thấy đánh giá",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả thông tin chi tiết đã được chuẩn hóa
    return buildAdminReviewDetailResponse(review);
}

// RV06 - Quản trị viên phản hồi đánh giá của khách hàng
export async function replyReview(
    userId,
    reviewId,
    { reply }
) {
    return sequelize.transaction(async (transaction) => {
        // Khóa và kiểm tra lại tài khoản quản trị viên
        const admin = await lockReviewAdmin(
            userId,
            transaction
        );

        // Khóa đánh giá cần phản hồi
        const review = await lockExistingReview(
            reviewId,
            transaction
        );

        // Kiểm tra đánh giá chưa từng được phản hồi
        ensureReviewNotReplied(review);

        // Ghi nhận thời điểm phản hồi từ phía máy chủ
        const repliedAt = new Date();

        // Cập nhật đồng thời nội dung, người và thời gian phản hồi
        const affectedRows =
            await reviewRepository.updateReviewReply(
                review.id,
                {
                    reply,
                    repliedBy: admin.id,
                    repliedAt,
                },
                transaction
            );

        // Không xác nhận thành công khi dữ liệu không được cập nhật
        if (affectedRows !== 1) {
            throw new AppError(
                "Không thể phản hồi đánh giá do dữ liệu đã thay đổi",
                HTTP_STATUS.CONFLICT
            );
        }

        // Đọc lại thông tin đánh giá sau khi cập nhật
        return getUpdatedReviewDetail(
            review.id,
            transaction
        );
    });
}

// RV07 - Quản trị viên thay đổi trạng thái hiển thị đánh giá
export async function updateReviewVisibility(
    userId,
    reviewId,
    { isVisible }
) {
    return sequelize.transaction(async (transaction) => {
        // Khóa và kiểm tra lại quyền quản trị viên
        await lockReviewAdmin(
            userId,
            transaction
        );

        // Khóa đánh giá cần thay đổi trạng thái hiển thị
        const review = await lockExistingReview(
            reviewId,
            transaction
        );

        // Giữ nguyên dữ liệu nếu trạng thái đã đúng yêu cầu
        if (review.isVisible === isVisible) {
            return getUpdatedReviewDetail(
                review.id,
                transaction
            );
        }

        // Cập nhật trạng thái hiển thị đánh giá
        const affectedRows =
            await reviewRepository.updateReviewVisibility(
                review.id,
                isVisible,
                transaction
            );

        // Kiểm tra kết quả cập nhật trước khi xác nhận thành công
        if (affectedRows !== 1) {
            throw new AppError(
                "Không thể cập nhật trạng thái hiển thị đánh giá",
                HTTP_STATUS.CONFLICT
            );
        }

        // Đọc lại thông tin đánh giá sau khi cập nhật
        return getUpdatedReviewDetail(
            review.id,
            transaction
        );
    });
}