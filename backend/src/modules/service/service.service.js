import {
    sequelize
} from "../../models/index.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    SERVICE_CATEGORY_STATUSES
} from "../../constants/service-category.constant.js";

import {
    SERVICE_TYPES
} from "../../constants/service.constant.js";

import {
    saveImage,
    deleteImage
} from "../../utils/image.util.js";

import * as categoryRepository
    from "../service-category/service-category.repository.js";

import * as serviceRepository
    from "./service.repository.js";

import * as comboService
    from "../combo-service/combo-service.service.js";

// Khóa danh mục cha và kiểm tra điều kiện sử dụng.
async function requireActiveCategory(
    categoryId,
    transaction
) {
    // Tìm và khóa danh mục trong transaction hiện tại.
    const category = await categoryRepository.findCategoryById(
        categoryId,
        transaction
    );

    // Từ chối danh mục không tồn tại hoặc đã xóa mềm.
    if (!category) {
        throw new AppError(
            "Không tìm thấy danh mục dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Từ chối danh mục đang ngừng hoạt động.
    if (
        category.status !== SERVICE_CATEGORY_STATUSES.ACTIVE
    ) {
        throw new AppError(
            "Danh mục dịch vụ đã ngừng hoạt động",
            HTTP_STATUS.CONFLICT
        );
    }

    return category;
}

// Tạo dịch vụ đơn hoặc combo tùy theo loại đã được validation.
export function createService(body) {

    // Chuyển sang nghiệp vụ tạo combo.
    if (body.serviceType === SERVICE_TYPES.COMBO) {
        return comboService.createCombo(body);
    }

    // Tạo dịch vụ đơn theo nghiệp vụ đã xây dựng ở bước 12.5.
    return sequelize.transaction(async transaction => {

        // Kiểm tra và khóa danh mục của dịch vụ đơn.
        await requireActiveCategory(
            body.categoryId,
            transaction
        );

        // Tạo bản ghi dịch vụ đơn.
        return serviceRepository.createSingleService(
            body,
            transaction
        );
    });
}

// Lấy danh sách dịch vụ và tính số trang sau khi lọc.
export async function getServices(query) {
    // Tính limit và offset từ thông tin phân trang.
    const options = getPaginationOptions(query);

    // Truy vấn danh sách và tổng số dịch vụ phù hợp.
    const {
        rows,
        count
    } = await serviceRepository.findServices(
        query,
        options
    );

    return {
        data: rows,
        pagination: buildPagination(
            query,
            count
        )
    };
}

// Lấy thông tin chi tiết của một dịch vụ hoặc combo.
export async function getServiceById(id) {
    const item = await serviceRepository.findServiceById(
        id
    );

    // Từ chối dịch vụ không tồn tại hoặc đã bị xóa mềm.
    if (!item) {
        throw new AppError(
            "Không tìm thấy dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return item;
}

// Kiểm tra sự tồn tại và giữ khóa dịch vụ đến khi kết thúc transaction.
async function lockService(
    id,
    transaction
) {
    const item = await serviceRepository.findServiceForUpdate(
        id,
        transaction
    );

    // Từ chối dịch vụ không tồn tại hoặc đã xóa mềm.
    if (!item) {
        throw new AppError(
            "Không tìm thấy dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return item;
}

// Cập nhật thông tin dịch vụ trong transaction.
export function updateService(
    id,
    body
) {
    return sequelize.transaction(async transaction => {

        // Khóa danh mục đích trước dịch vụ nếu có gửi categoryId.
        const target = body.categoryId === undefined
            ? null
            : await categoryRepository.findCategoryById(
                body.categoryId,
                transaction
            );

        // Kiểm tra và khóa dịch vụ cần cập nhật.
        const item = await lockService(
            id,
            transaction
        );

        // Chỉ kiểm tra điều kiện chuyển khi thực sự đổi danh mục.
        if (
            body.categoryId !== undefined &&
            body.categoryId !== item.categoryId
        ) {
            // Danh mục đích phải tồn tại và chưa xóa mềm.
            if (!target) {
                throw new AppError(
                    "Không tìm thấy danh mục dịch vụ",
                    HTTP_STATUS.NOT_FOUND
                );
            }

            // Không cho phép chuyển sang danh mục ngừng hoạt động.
            if (
                target.status !== SERVICE_CATEGORY_STATUSES.ACTIVE
            ) {
                throw new AppError(
                    "Danh mục đích đã ngừng hoạt động",
                    HTTP_STATUS.CONFLICT
                );
            }
        }

        // Cập nhật các trường hợp lệ trong cùng transaction.
        return serviceRepository.updateService(
            item,
            body,
            transaction
        );
    });
}

// Thay đổi trạng thái hoạt động của dịch vụ.
export function changeServiceStatus(
    id,
    status
) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa dịch vụ.
        const item = await lockService(
            id,
            transaction
        );

        // Chỉ cập nhật khi trạng thái có thay đổi.
        if (item.status !== status) {
            await serviceRepository.updateServiceStatus(
                item,
                status,
                transaction
            );
        }

        return {
            id: item.id,
            status: item.status
        };
    });
}

// Xóa mềm dịch vụ khi không còn liên kết cần bảo vệ.
export function deleteService(id) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa dịch vụ.
        const item = await lockService(
            id,
            transaction
        );

        // Kiểm tra dịch vụ có đang thuộc combo chưa xóa hay không.
        const parent = await serviceRepository.findParentCombo(
            id,
            transaction
        );

        if (parent) {
            throw new AppError(
                "Không thể xóa dịch vụ còn nằm trong combo",
                HTTP_STATUS.CONFLICT
            );
        }

        // Kiểm tra lịch hẹn chưa kết thúc có sử dụng dịch vụ.
        const detail =
            await serviceRepository.findOpenServiceAppointment(
                id,
                transaction
            );

        if (detail) {
            throw new AppError(
                "Không thể xóa dịch vụ có lịch hẹn chưa kết thúc",
                HTTP_STATUS.CONFLICT
            );
        }

        // Xóa mềm và giữ nguyên dữ liệu liên quan.
        await serviceRepository.softDeleteService(
            item,
            transaction
        );

        return {
            id: item.id
        };
    });
}

// Xác định thư mục lưu ảnh dựa trên loại dịch vụ.
function imageFolder(type) {
    if (type === SERVICE_TYPES.SINGLE) {
        return "services";
    }

    if (type === SERVICE_TYPES.COMBO) {
        return "combos";
    }

    throw new AppError(
        "Loại dịch vụ không hợp lệ",
        HTTP_STATUS.CONFLICT
    );
}

// Dọn file ảnh không còn được sử dụng.
async function cleanupServiceImage(
    folder,
    image
) {
    // Không cần xử lý nếu dịch vụ chưa có ảnh.
    if (!image) {
        return;
    }

    try {
        await deleteImage(
            folder,
            image
        );
    } catch {
        // Ghi cảnh báo nếu không thể dọn file trên ổ đĩa.
        console.warn(
            "Chưa dọn được ảnh dịch vụ",
            {
                folder,
                image
            }
        );
    }
}

// Xử lý thay thế hoặc xóa ảnh dịch vụ trong transaction.
async function changeServiceImage(
    id,
    newImage,
    uploadFolder
) {
    let folder;

    let oldImage;

    let readyToCommit = false;

    let result;

    try {
        result = await sequelize.transaction(
            async transaction => {

                // Đọc lại và khóa bản ghi dịch vụ.
                const item = await lockService(
                    id,
                    transaction
                );

                // Xác định thư mục theo loại dịch vụ hiện tại.
                folder = imageFolder(
                    item.serviceType
                );

                // Lấy đường dẫn ảnh cũ từ bản ghi đã khóa.
                oldImage = item.image;

                // Kiểm tra sự nhất quán của thư mục khi upload.
                if (
                    uploadFolder &&
                    uploadFolder !== folder
                ) {
                    throw new AppError(
                        "Loại dịch vụ đã thay đổi",
                        HTTP_STATUS.CONFLICT
                    );
                }

                // Chỉ cập nhật khi đường dẫn ảnh thay đổi.
                if (oldImage !== newImage) {
                    await serviceRepository.updateServiceImage(
                        item,
                        newImage,
                        transaction
                    );
                }

                // Đánh dấu đã hoàn thành các thao tác trước commit.
                readyToCommit = true;

                return {
                    id: item.id,
                    image: item.image
                };
            }
        );
    } catch (error) {

        // Dọn ảnh mới nếu lỗi xảy ra trước khi chuẩn bị commit.
        if (!readyToCommit) {
            await cleanupServiceImage(
                uploadFolder,
                newImage
            );
        } else {

            // Giữ cả hai file khi chưa xác định được kết quả commit.
            console.warn(
                "Cần đối chiếu ảnh sau lỗi commit",
                {
                    id,
                    oldImage,
                    newImage
                }
            );
        }

        throw error;
    }

    // Chỉ dọn ảnh cũ khi transaction đã commit thành công.
    if (oldImage !== newImage) {
        await cleanupServiceImage(
            folder,
            oldImage
        );
    }

    return result;
}

// SV06 - Thêm hoặc thay thế ảnh dịch vụ đơn và combo.
export async function uploadServiceImage(
    id,
    buffer
) {
    // Kiểm tra dữ liệu ảnh được gửi lên.
    if (
        !Buffer.isBuffer(buffer) ||
        !buffer.length
    ) {
        throw new AppError(
            "Vui lòng chọn ảnh dịch vụ",
            HTTP_STATUS.UNPROCESSABLE_ENTITY
        );
    }

    // Kiểm tra dịch vụ trước khi xử lý ảnh.
    const item = await serviceRepository.findServiceForImage(
        id
    );

    if (!item) {
        throw new AppError(
            "Không tìm thấy dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    // Tự động xác định thư mục lưu ảnh.
    const folder = imageFolder(
        item.serviceType
    );

    // Kiểm tra nội dung, chuyển sang WebP và lưu file.
    const image = await saveImage(
        folder,
        buffer
    );

    // Cập nhật đường dẫn ảnh và xử lý ảnh cũ.
    return changeServiceImage(
        id,
        image,
        folder
    );
}

// SV07 - Xóa ảnh dịch vụ và giữ nguyên thông tin dịch vụ.
export function deleteServiceImage(id) {
    return changeServiceImage(
        id,
        null
    );
}

// Kiểm tra tên file và quyền hiển thị ảnh dịch vụ công khai.
export async function getPublicImageFolder(
    type,
    fileName
) {
    // Chỉ chấp nhận tên file UUID phiên bản 4 có đuôi WebP.
    const pattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/;

    if (!pattern.test(fileName)) {
        return null;
    }

    // Xác định thư mục từ loại dịch vụ do route quy định.
    const folder = imageFolder(type);

    // Tạo đường dẫn tương ứng với dữ liệu lưu trong database.
    const image = `/uploads/${folder}/${fileName}`;

    // Kiểm tra dịch vụ, danh mục và đường dẫn ảnh hiện tại.
    const item = await serviceRepository.findPublicServiceImage(
        type,
        image
    );

    // Chỉ trả thư mục khi đường dẫn khớp chính xác.
    return item?.image === image
        ? folder
        : null;
}