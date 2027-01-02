import { Buffer } from "node:buffer";
import { z } from "zod";
import {
    paginationQuerySchema,
} from "../../validations/pagination.validation.js";

// Kiểm tra ID trên URL theo kiểu INT UNSIGNED
const idSchema = z
    .string({
        error: "Thiếu mã định danh",
    })
    .max(10, "Mã định danh quá dài")
    .regex(
        /^[1-9][0-9]*$/,
        "Mã định danh không hợp lệ"
    )
    .transform(Number)
    .pipe(
        z
            .number()
            .int()
            .positive()
            .max(
                4294967295,
                "Mã định danh vượt giới hạn"
            )
    );

// Kiểm tra dung lượng nội dung theo giới hạn cột TEXT của MySQL
function fitsTextColumn(value) {
    return Buffer.byteLength(value, "utf8") <= 65535;
}

// Chuẩn hóa nhận xét trống về null trước khi lưu
function normalizeComment(value) {
    return value || null;
}

// Schema dùng chung cho nội dung nhận xét và phản hồi
const textSchema = z
    .string({
        error: "Nội dung phải là chuỗi",
    })
    .trim()
    .refine(
        fitsTextColumn,
        "Nội dung vượt quá 65.535 byte"
    );

// Kiểm tra mã đánh giá trên URL
const reviewParams = z.strictObject({
    reviewId: idSchema,
});

// Không cho phép truyền thêm query không cần thiết
const emptyQuery = z.strictObject({}).optional();

// Kiểm tra bộ lọc số sao trên URL
const ratingQuerySchema = z
    .string({
        error: "Số sao phải là chuỗi số hợp lệ",
    })
    .regex(
        /^[1-5]$/,
        "Số sao phải là số nguyên từ 1 đến 5"
    )
    .transform(Number);

// Chuyển giá trị trạng thái hiển thị trên URL thành boolean
function parseVisibilityQuery(value) {
    return value === "true";
}

// Kiểm tra bộ lọc trạng thái hiển thị đánh giá
const visibilityQuerySchema = z
    .enum(["true", "false"], {
        error: "Trạng thái hiển thị phải là true hoặc false",
    })
    .transform(parseVisibilityQuery);

// RV01 - Kiểm tra dữ liệu khách hàng gửi đánh giá
export const createReviewSchema = z.strictObject({
    params: z.strictObject({
        appointmentId: idSchema,
    }),

    query: emptyQuery,

    body: z.strictObject({
        rating: z
            .number({
                error: "Điểm đánh giá phải là số",
            })
            .int("Điểm đánh giá phải là số nguyên")
            .min(1, "Điểm đánh giá tối thiểu là 1")
            .max(5, "Điểm đánh giá tối đa là 5"),

        comment: textSchema
            .nullish()
            .transform(normalizeComment),
    }),
});

// RV06 - Kiểm tra dữ liệu Admin phản hồi đánh giá
export const replyReviewSchema = z.strictObject({
    params: reviewParams,

    query: emptyQuery,

    body: z.strictObject({
        reply: textSchema.min(
            1,
            "Nội dung phản hồi không được để trống"
        ),
    }),
});

// RV07 - Kiểm tra dữ liệu Admin thay đổi trạng thái hiển thị
export const updateReviewVisibilitySchema = z.strictObject({
    params: reviewParams,

    query: emptyQuery,

    body: z.strictObject({
        isVisible: z.boolean({
            error: "Trạng thái hiển thị phải là true hoặc false",
        }),
    }),
});

// Schema truy vấn dùng chung cho danh sách đánh giá
const reviewListQuerySchema = paginationQuerySchema
    .extend({
        rating: ratingQuerySchema.optional(),
    })
    .strict();

// RV02 - Kiểm tra tham số danh sách đánh giá của khách hàng
export const getMyReviewsSchema = z.strictObject({
    params: z.strictObject({}),

    query: reviewListQuerySchema,

    body: z.strictObject({}).optional(),
});

// RV03 - Kiểm tra tham số danh sách đánh giá công khai
export const getPublicReviewsSchema = z.strictObject({
    params: z.strictObject({}),

    query: reviewListQuerySchema,

    body: z.strictObject({}).optional(),
});

// RV04 - Kiểm tra bộ lọc danh sách đánh giá dành cho Admin
export const getAllReviewsSchema = z.strictObject({
    params: z.strictObject({}),

    query: reviewListQuerySchema
        .extend({
            isVisible: visibilityQuerySchema.optional(),

            appointmentId: idSchema.optional(),

            createdBy: idSchema.optional(),
        })
        .strict(),

    body: z.strictObject({}).optional(),
});

// RV05 - Kiểm tra mã đánh giá khi Admin xem chi tiết
export const getReviewDetailSchema = z.strictObject({
    params: reviewParams,

    query: emptyQuery,

    body: z.strictObject({}).optional(),
});

