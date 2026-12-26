import { z } from "zod";
import { paginationQuerySchema } from "../../validations/pagination.validation.js";
import {
    PET_GENDERS,
    PET_FUR_TYPES
} from "../../constants/pet.constant.js";

// Kiểm tra mã định danh phù hợp với kiểu INT UNSIGNED trong MySQL
const idSchema = z
    .number({
        error: "Mã định danh phải là số."
    })
    .int({
        error: "Mã định danh phải là số nguyên."
    })
    .min(1, {
        error: "Mã định danh phải lớn hơn 0."
    })
    .max(4294967295, {
        error: "Mã định danh vượt quá giới hạn cho phép."
    });

// Kiểm tra và chuyển đổi mã định danh trên đường dẫn thành kiểu số
const pathIdSchema = z
    .string({
        error: "Vui lòng cung cấp mã định danh."
    })
    .regex(/^[1-9][0-9]{0,9}$/, {
        error: "Mã định danh trên đường dẫn không hợp lệ."
    })
    .transform(Number)
    .pipe(idSchema);

// Kiểm tra mã thú cưng trên đường dẫn
export const petIdParamsSchema = z.strictObject({
    id: pathIdSchema
});

// Kiểm tra mã khách hàng sở hữu thú cưng trên đường dẫn
export const petOwnerParamsSchema = z.strictObject({
    customerId: pathIdSchema
});

// Khai báo định dạng ngày YYYY-MM-DD theo múi giờ Việt Nam
const storeDateFormatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

// Kiểm tra ngày sinh thú cưng nằm trong khoảng thời gian hợp lệ
function isAllowedBirthDate(value) {

    // Lấy ngày hiện tại theo múi giờ Việt Nam
    const today = storeDateFormatter.format(new Date());

    // Kiểm tra giới hạn kiểu DATE của MySQL và ngày hiện tại
    return value >= "1000-01-01" && value <= today;
}

// Kiểm tra cân nặng có tối đa hai chữ số sau dấu thập phân
function hasValidWeightPrecision(value) {
    return /^\d+(\.\d{1,2})?$/.test(String(value));
}

// Kiểm tra dung lượng ghi chú phù hợp với kiểu TEXT trong MySQL
function fitsSpecialNotes(value) {
    return Buffer.byteLength(value, "utf8") <= 65535;
}

// Khai báo các trường thông tin được phép nhập của hồ sơ thú cưng
export const petBodySchema = z.strictObject({

    // Kiểm tra mã giống thú cưng
    breedId: idSchema,

    // Kiểm tra tên thú cưng
    name: z
        .string({
            error: "Vui lòng nhập tên thú cưng."
        })
        .trim()
        .min(1, {
            error: "Tên thú cưng không được để trống."
        })
        .max(100, {
            error: "Tên thú cưng không được vượt quá 100 ký tự."
        }),

    // Kiểm tra giới tính thú cưng
    gender: z
        .enum(Object.values(PET_GENDERS), {
            error: "Giới tính thú cưng phải là MALE hoặc FEMALE."
        })
        .nullable()
        .optional(),

    // Kiểm tra ngày sinh thú cưng nếu người dùng cung cấp
    dateOfBirth: z
        .iso.date({
            error: "Ngày sinh phải hợp lệ và có định dạng YYYY-MM-DD."
        })
        .refine(isAllowedBirthDate, {
            error: "Ngày sinh phải từ 1000-01-01 đến ngày hiện tại."
        })
        .nullable()
        .optional(),

    // Kiểm tra cân nặng thú cưng theo đơn vị kg
    weight: z
        .number({
            error: "Cân nặng phải là số."
        })
        .min(0.01, {
            error: "Cân nặng tối thiểu là 0.01 kg."
        })
        .max(9999.99, {
            error: "Cân nặng không được vượt quá 9999.99 kg."
        })
        .refine(hasValidWeightPrecision, {
            error: "Cân nặng chỉ được chứa tối đa 2 chữ số thập phân."
        }),

    // Kiểm tra loại lông thú cưng
    furType: z.enum(Object.values(PET_FUR_TYPES), {
        error: "Loại lông phải là SHORT hoặc LONG."
    }),

    // Kiểm tra màu lông thú cưng
    color: z
        .string({
            error: "Màu lông phải là chuỗi ký tự."
        })
        .trim()
        .min(1, {
            error: "Màu lông không được để trống. Sử dụng null để xóa."
        })
        .max(100, {
            error: "Màu lông không được vượt quá 100 ký tự."
        })
        .nullable()
        .optional(),

    // Kiểm tra ghi chú đặc biệt khi chăm sóc thú cưng
    specialNotes: z
        .string({
            error: "Ghi chú phải là chuỗi ký tự."
        })
        .trim()
        .min(1, {
            error: "Ghi chú không được để trống. Sử dụng null để xóa."
        })
        .refine(fitsSpecialNotes, {
            error: "Ghi chú không được vượt quá 65.535 byte."
        })
        .nullable()
        .optional()
});

// Kiểm tra dữ liệu khi khách hàng tự thêm thú cưng của mình
export const createMyPetSchema = z.object({
    body: petBodySchema
});

// Kiểm tra dữ liệu khi Admin hoặc nhân viên thêm thú cưng cho khách hàng
export const createCustomerPetSchema = z.object({

    // Kiểm tra mã khách hàng trên đường dẫn
    params: petOwnerParamsSchema,

    // Kiểm tra thông tin hồ sơ thú cưng
    body: petBodySchema
});

// Kiểm tra yêu cầu cập nhật có ít nhất một trường thông tin
function hasPetUpdates(body) {
    return Object.keys(body).length > 0;
}

// Kiểm tra dữ liệu khi Admin hoặc khách hàng cập nhật hồ sơ thú cưng
export const updatePetSchema = z.object({

    // Kiểm tra mã thú cưng trên đường dẫn
    params: petIdParamsSchema,

    // Không cho phép truyền thêm tham số truy vấn
    query: z.strictObject({}),

    // Cho phép cập nhật từng trường thông tin của hồ sơ
    body: petBodySchema
        .partial()
        .refine(hasPetUpdates, {
            error: "Vui lòng cung cấp ít nhất một thông tin cần cập nhật."
        })
});

// Kiểm tra dữ liệu tìm kiếm, lọc và phân trang danh sách thú cưng của Admin
export const getPetsSchema = z.object({
    query: paginationQuerySchema.extend({

        // Kiểm tra từ khóa tìm kiếm
        search: z
            .string()
            .trim()
            .max(100, {
                error: "Từ khóa tìm kiếm không được vượt quá 100 ký tự."
            })
            .optional(),

        // Kiểm tra mã khách hàng sở hữu thú cưng
        customerId: pathIdSchema.optional(),

        // Kiểm tra mã loại thú cưng
        petTypeId: pathIdSchema.optional(),

        // Kiểm tra mã giống thú cưng
        breedId: pathIdSchema.optional(),

        // Kiểm tra giới tính thú cưng
        gender: z
            .enum(Object.values(PET_GENDERS), {
                error: "Giới tính thú cưng phải là MALE hoặc FEMALE."
            })
            .optional(),

        // Kiểm tra loại lông thú cưng
        furType: z
            .enum(Object.values(PET_FUR_TYPES), {
                error: "Loại lông phải là SHORT hoặc LONG."
            })
            .optional()

    }).strict()
});

// Kiểm tra dữ liệu đầu vào khi xem chi tiết hồ sơ thú cưng
export const getPetByIdSchema = z.object({

    // Kiểm tra mã thú cưng trên đường dẫn
    params: petIdParamsSchema,

    // Không cho phép truyền thêm tham số truy vấn
    query: z.strictObject({})
});

// Kiểm tra dữ liệu khi xem danh sách thú cưng của khách đang tiếp nhận
export const getCustomerPetsSchema = z.object({

    // Kiểm tra mã khách hàng trên đường dẫn
    params: petOwnerParamsSchema,

    // Không cho phép truyền thêm tham số truy vấn
    query: z.strictObject({})
});

// Kiểm tra dữ liệu khi nhân viên cập nhật thông tin thú cưng lúc tiếp nhận
export const updatePetReceptionSchema = z.object({

    // Kiểm tra mã thú cưng trên đường dẫn
    params: petIdParamsSchema,

    // Không cho phép tự truyền mã khách hàng qua query
    query: z.strictObject({}),

    // Chỉ cho phép nhân viên cập nhật các trường phục vụ tiếp nhận
    body: petBodySchema
        .pick({
            weight: true,
            furType: true,
            specialNotes: true
        })
        .partial()
        .refine(hasPetUpdates, {
            error: "Vui lòng cung cấp ít nhất một thông tin tiếp nhận."
        })
});

// Kiểm tra dữ liệu đầu vào khi xóa hồ sơ thú cưng
export const deletePetSchema = z.object({
    params: petIdParamsSchema,

    query: z.strictObject({}),

    body: z.strictObject({}).optional()
});