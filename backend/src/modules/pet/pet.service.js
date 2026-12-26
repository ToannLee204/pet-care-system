import { sequelize } from "../../models/index.js";

import { AppError } from "../../errors/app.error.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";
import { BREED_STATUSES } from "../../constants/breed.constant.js";
import { PET_TYPE_STATUSES } from "../../constants/pet-type.constant.js";

import * as petRepository from "./pet.repository.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import { phoneSchema } from "../../validations/phone.validation.js";

import { USER_ROLES } from "../../constants/user.constant.js";

// Danh sách trường Admin và chủ sở hữu được phép cập nhật
const PET_EDIT_FIELDS = [
    "breedId",
    "name",
    "gender",
    "dateOfBirth",
    "weight",
    "furType",
    "color",
    "specialNotes"
];

// Danh sách trường nhân viên được phép cập nhật khi tiếp nhận
const RECEPTION_FIELDS = [
    "weight",
    "furType",
    "specialNotes"
];

// Xác định hồ sơ khách hàng từ tài khoản đang đăng nhập
async function requireMyCustomer(userId, transaction) {

    // Ngăn truy vấn nhầm hồ sơ khách tại quầy chưa có tài khoản
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new AppError(
            "Tài khoản không hợp lệ.",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Tìm hồ sơ khách hàng liên kết với tài khoản đăng nhập
    const customer = await petRepository.findCustomerByUserId(
        userId,
        transaction
    );

    // Kiểm tra sự tồn tại của hồ sơ khách hàng
    if (!customer) {
        throw new AppError(
            "Không tìm thấy hồ sơ khách hàng.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả về hồ sơ khách hàng để xác định quyền sở hữu
    return customer;
}

// Kiểm tra giống và loại thú cưng còn được phép sử dụng
async function requireAvailableBreed(breedId, transaction) {

    // Tìm giống và loại thú cưng tương ứng
    const breed = await petRepository.findBreedForPet(
        breedId,
        transaction
    );

    // Kiểm tra sự tồn tại của giống thú cưng
    if (!breed) {
        throw new AppError(
            "Giống thú cưng không tồn tại.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Kiểm tra trạng thái hoạt động của giống
    if (breed.status !== BREED_STATUSES.ACTIVE) {
        throw new AppError(
            "Giống thú cưng đã ngừng hoạt động.",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra sự tồn tại và trạng thái hoạt động của loại thú cưng
    if (breed.petType?.status !== PET_TYPE_STATUSES.ACTIVE) {
        throw new AppError(
            "Loại thú cưng không còn khả dụng.",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra giống và tạo hồ sơ thú cưng cho khách hàng đã được xác định
async function savePetForCustomer(customerId, data, transaction) {

    // Kiểm tra giống và loại thú cưng đang hoạt động
    await requireAvailableBreed(
        data.breedId,
        transaction
    );

    // Tạo hồ sơ thú cưng thuộc đúng khách hàng
    const pet = await petRepository.createPet(
        customerId,
        data,
        transaction
    );

    // Trả về thông tin tóm tắt của thú cưng vừa tạo
    return {
        id: pet.id,
        customerId: pet.customerId,
        breedId: pet.breedId,
        name: pet.name
    };
}

// Tạo hồ sơ thú cưng cho khách hàng đang đăng nhập
export function createMyPet(userId, data) {

    // Xác định chủ sở hữu và tạo hồ sơ trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Tìm hồ sơ khách hàng từ tài khoản đăng nhập
        const customer = await requireMyCustomer(
            userId,
            transaction
        );

        // Gọi hàm dùng chung để tạo thú cưng
        return savePetForCustomer(
            customer.id,
            data,
            transaction
        );
    });
}

// Lấy danh sách thú cưng của khách hàng đang đăng nhập
export async function getMyPets(userId) {

    // Xác định hồ sơ khách hàng từ tài khoản đăng nhập
    const customer = await requireMyCustomer(userId);

    // Chỉ truy vấn thú cưng thuộc quyền sở hữu của khách hàng
    return petRepository.findPetsByCustomerId(
        customer.id
    );
}

// Xử lý nghiệp vụ lấy danh sách thú cưng toàn hệ thống dành cho Admin
export async function getPets(query) {

    // Tính số lượng bản ghi và vị trí bắt đầu phân trang
    const { limit, offset } = getPaginationOptions(query);

    // Lấy các điều kiện tìm kiếm và lọc đã được kiểm tra
    const {
        search,
        customerId,
        petTypeId,
        breedId,
        gender,
        furType
    } = query;

    // Khởi tạo từ khóa tìm kiếm theo số điện thoại
    let phoneSearch = search;

    // Chuẩn hóa số điện thoại nếu từ khóa là một số điện thoại đầy đủ
    if (search) {
        const phone = await phoneSchema.safeParseAsync(search);

        // Sử dụng số điện thoại sau khi đã chuẩn hóa
        if (phone.success) {
            phoneSearch = phone.data;
        }
    }

    // Truy vấn danh sách thú cưng theo các điều kiện đã chọn
    const { rows, count } = await petRepository.findPets({
        search,
        phoneSearch,
        customerId,
        petTypeId,
        breedId,
        gender,
        furType,
        limit,
        offset
    });

    // Trả về danh sách thú cưng và thông tin phân trang
    return {
        data: rows,
        pagination: buildPagination(query, count)
    };
}

// Xử lý nghiệp vụ xem chi tiết thú cưng theo quyền của người dùng
export async function getPetById(user, id) {

    // Kiểm tra mã tài khoản trước khi truy vấn dữ liệu
    if (!Number.isSafeInteger(user?.id) || user.id <= 0) {
        throw new AppError(
            "Tài khoản không hợp lệ.",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Khởi tạo biến lưu thông tin thú cưng
    let pet;

    // Khách hàng chỉ được xem thú cưng thuộc quyền sở hữu của mình
    if (user.role === USER_ROLES.CUSTOMER) {
        pet = await petRepository.findOwnedPetById(
            id,
            user.id
        );
    }

    // Admin được xem chi tiết toàn bộ hồ sơ thú cưng
    else if (user.role === USER_ROLES.ADMIN) {
        pet = await petRepository.findPetByIdForAdmin(
            id
        );
    }

    // Từ chối các vai trò không được phép thực hiện chức năng
    else {
        throw new AppError(
            "Bạn không có quyền xem hồ sơ thú cưng.",
            HTTP_STATUS.FORBIDDEN
        );
    }

    // Không tiết lộ sự tồn tại của hồ sơ ngoài phạm vi được phép xem
    if (!pet) {
        throw new AppError(
            "Không tìm thấy hồ sơ thú cưng.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả về thông tin chi tiết thú cưng
    return pet;
}

// Lấy danh sách thú cưng của khách hàng đã được kiểm tra quyền tiếp nhận
export async function getCustomerPets(customerId) {

    // Tìm khách hàng và danh sách thú cưng tương ứng
    const customer = await petRepository.findCustomerWithPets(
        customerId
    );

    // Kiểm tra sự tồn tại của hồ sơ khách hàng
    if (!customer) {
        throw new AppError(
            "Không tìm thấy khách hàng.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Trả về danh sách thú cưng thuộc khách hàng
    return customer.pets;
}

// Thêm thú cưng cho khách hàng tại quầy hoặc qua điện thoại
export function createCustomerPet(customerId, data) {

    // Kiểm tra khách hàng và tạo hồ sơ trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Tìm và khóa hồ sơ khách hàng cần thêm thú cưng
        const customer = await petRepository.findCustomerForPet(
            customerId,
            transaction
        );

        // Kiểm tra sự tồn tại của hồ sơ khách hàng
        if (!customer) {
            throw new AppError(
                "Không tìm thấy khách hàng.",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Gọi hàm dùng chung để kiểm tra giống và tạo thú cưng
        return savePetForCustomer(
            customer.id,
            data,
            transaction
        );
    });
}

// Cập nhật hồ sơ thú cưng theo vai trò và phạm vi quyền truy cập
export function updatePet(
    user,
    id,
    changes,
    reception = null
) {

    // Thực hiện kiểm tra và cập nhật trong cùng một giao dịch
    return sequelize.transaction(async (transaction) => {

        // Khởi tạo điều kiện tìm kiếm thú cưng
        const where = {
            id
        };

        // Xác định người thực hiện có phải nhân viên hay không
        const isStaff = user.role === USER_ROLES.STAFF;

        // Xác định danh sách trường được phép chỉnh sửa
        const fields = isStaff
            ? RECEPTION_FIELDS
            : PET_EDIT_FIELDS;

        // Ngăn cập nhật các trường nằm ngoài phạm vi được phép
        for (const key of Object.keys(changes)) {
            if (!fields.includes(key)) {
                throw new AppError(
                    "Có trường không được phép cập nhật.",
                    HTTP_STATUS.UNPROCESSABLE_ENTITY
                );
            }
        }

        // Xác định quyền sở hữu khi khách hàng tự cập nhật thú cưng
        if (user.role === USER_ROLES.CUSTOMER) {

            // Tìm hồ sơ khách hàng từ tài khoản đăng nhập
            const customer = await requireMyCustomer(
                user.id,
                transaction
            );

            // Chỉ cho phép cập nhật thú cưng thuộc khách hàng hiện tại
            where.customerId = customer.id;
        }

        // Xác định quyền cập nhật của nhân viên đang tiếp nhận khách
        else if (isStaff && reception) {

            // Kiểm tra lượt tiếp nhận còn hiệu lực
            reception.assertActive();

            // Tìm và khóa chia sẻ hồ sơ khách hàng đang tiếp nhận
            const customer = await petRepository.findCustomerForPet(
                reception.customerId,
                transaction
            );

            // Kiểm tra sự tồn tại của khách hàng
            if (!customer) {
                throw new AppError(
                    "Không tìm thấy khách hàng.",
                    HTTP_STATUS.NOT_FOUND
                );
            }

            // Chỉ cho phép sửa thú cưng của khách đang tiếp nhận
            where.customerId = customer.id;
        }

        // Chặn các vai trò không có quyền hoặc nhân viên thiếu lượt tiếp nhận
        else if (user.role !== USER_ROLES.ADMIN) {
            throw new AppError(
                "Bạn không có quyền cập nhật hồ sơ này.",
                HTTP_STATUS.FORBIDDEN
            );
        }

        // Tìm và khóa hồ sơ thú cưng theo quyền truy cập
        const pet = await petRepository.findPetForUpdate(
            where,
            transaction
        );

        // Không tiết lộ hồ sơ nằm ngoài phạm vi được phép
        if (!pet) {
            throw new AppError(
                "Không tìm thấy hồ sơ thú cưng.",
                HTTP_STATUS.NOT_FOUND
            );
        }

        // Chỉ kiểm tra giống mới khi thực sự thay đổi giống thú cưng
        if (
            changes.breedId !== undefined &&
            changes.breedId !== pet.breedId
        ) {

            // Kiểm tra giống và loại thú cưng mới đang hoạt động
            await requireAvailableBreed(
                changes.breedId,
                transaction
            );
        }

        // Kiểm tra lại lượt tiếp nhận sau khi chờ khóa dữ liệu
        if (isStaff) {
            reception.assertActive();
        }

        // Lưu những thay đổi của hồ sơ thú cưng
        const result = await petRepository.savePetChanges(
            pet,
            changes,
            fields,
            transaction
        );

        // Hoàn tác nếu lượt tiếp nhận đã hết hiệu lực trong quá trình ghi
        if (isStaff) {
            reception.assertActive();
        }

        // Trả về thông tin sau khi cập nhật
        return result;
    });
}