import {
    sequelize
} from "../../models/index.js";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import {
    saveImage,
    deleteImage
} from "../../utils/image.util.js";

import * as repository from "./service-category.repository.js";

// Thư mục lưu ảnh danh mục dịch vụ.
const IMAGE_FOLDER = "service-categories";

// Lấy danh mục còn tồn tại hoặc trả về lỗi 404.
async function requireCategory(id, transaction) {
    const category = await repository.findCategoryById(
        id,
        transaction
    );

    // Từ chối nếu danh mục không tồn tại hoặc đã xóa mềm.
    if (!category) {
        throw new AppError(
            "Không tìm thấy danh mục dịch vụ",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return category;
}

// Tạo danh mục dịch vụ.
// Middleware lỗi chung chuyển lỗi UNIQUE thành HTTP 409.
export function createServiceCategory(body) {
    return repository.createCategory(body);
}

// Lấy danh sách danh mục và xây dựng thông tin phân trang.
export async function getServiceCategories(query) {
    const options = getPaginationOptions(query);

    const {
        rows,
        count
    } = await repository.findCategories(
        query,
        options
    );

    return {
        data: rows,
        pagination: buildPagination(query, count)
    };
}

// Lấy thông tin chi tiết của một danh mục.
export function getServiceCategoryById(id) {
    return requireCategory(id);
}

// Cập nhật danh mục dịch vụ trong transaction.
export function updateServiceCategory(id, body) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa danh mục cần cập nhật.
        const category = await requireCategory(
            id,
            transaction
        );

        // Cập nhật các trường đã được validation.
        return repository.updateCategory(
            category,
            body,
            transaction
        );
    });
}

// Thay đổi trạng thái danh mục và giữ nguyên trạng thái từng dịch vụ.
export function changeServiceCategoryStatus(
    id,
    status
) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra sự tồn tại và khóa danh mục.
        const category = await requireCategory(
            id,
            transaction
        );

        // Chỉ cập nhật khi trạng thái mới khác trạng thái hiện tại.
        if (category.status !== status) {
            await repository.updateCategoryStatus(
                category,
                status,
                transaction
            );
        }

        return {
            id: category.id,
            status: category.status
        };
    });
}

// Dọn ảnh không còn sử dụng mà không làm mất kết quả đã commit.
async function cleanupCategoryImage(path) {
    if (!path) {
        return;
    }

    try {
        await deleteImage(
            IMAGE_FOLDER,
            path
        );
    } catch {
        console.warn(
            "Chưa dọn được ảnh danh mục",
            { path }
        );
    }
}

// Cập nhật đường dẫn ảnh mới hoặc đặt null khi xóa ảnh.
async function changeCategoryImage(
    id,
    newImage
) {
    let oldImage;

    let readyToCommit = false;

    let result;

    try {
        result = await sequelize.transaction(
            async transaction => {

                // Đọc lại và khóa danh mục trước khi cập nhật.
                const category = await requireCategory(
                    id,
                    transaction
                );

                // Lấy đường dẫn ảnh hiện tại từ bản ghi đã khóa.
                oldImage = category.image;

                // Cập nhật khi đường dẫn ảnh có thay đổi.
                if (oldImage !== newImage) {
                    await repository.updateCategoryImage(
                        category,
                        newImage,
                        transaction
                    );
                }

                // Đánh dấu đã hoàn thành các thao tác trước commit.
                readyToCommit = true;

                return {
                    id: category.id,
                    image: category.image
                };
            }
        );
    } catch (error) {

        // Nếu chưa đến bước commit thì có thể dọn ảnh mới.
        if (!readyToCommit) {
            await cleanupCategoryImage(newImage);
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

    // Chỉ dọn ảnh cũ sau khi transaction đã commit thành công.
    if (oldImage !== newImage) {
        await cleanupCategoryImage(oldImage);
    }

    return result;
}

// Kiểm tra file và danh mục trước khi xử lý ảnh.
export async function uploadServiceCategoryImage(
    id,
    buffer
) {
    // Từ chối khi yêu cầu không có dữ liệu ảnh.
    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        throw new AppError(
            "Vui lòng chọn ảnh danh mục",
            HTTP_STATUS.UNPROCESSABLE_ENTITY
        );
    }

    // Kiểm tra danh mục trước khi xử lý và lưu file.
    await requireCategory(id);

    // Kiểm tra nội dung ảnh, chuyển sang WebP và lưu file.
    const newImage = await saveImage(
        IMAGE_FOLDER,
        buffer
    );

    // Cập nhật đường dẫn ảnh và xử lý ảnh cũ.
    return changeCategoryImage(
        id,
        newImage
    );
}

// Xóa ảnh danh mục, vẫn thành công nếu danh mục đã hết ảnh.
export function deleteServiceCategoryImage(id) {
    return changeCategoryImage(
        id,
        null
    );
}

// Xóa mềm danh mục khi không còn dịch vụ hoặc combo liên kết.
export function deleteServiceCategory(id) {
    return sequelize.transaction(async transaction => {

        // Kiểm tra và khóa danh mục cần xóa.
        const category = await requireCategory(
            id,
            transaction
        );

        // Kiểm tra dịch vụ chưa xóa mềm, bao gồm cả INACTIVE.
        const linked = await repository.findLinkedService(
            id,
            transaction
        );

        // Từ chối xóa nếu vẫn còn dịch vụ hoặc combo.
        if (linked) {
            throw new AppError(
                "Không thể xóa danh mục còn chứa dịch vụ hoặc combo",
                HTTP_STATUS.CONFLICT
            );
        }

        // Xóa mềm và giữ nguyên đường dẫn ảnh hiện tại.
        await repository.softDeleteCategory(
            category,
            transaction
        );

        return {
            id: category.id
        };
    });
}

// Kiểm tra tên file và xác nhận ảnh còn thuộc danh mục hoạt động.
export async function canReadCategoryImage(fileName) {
    // Chỉ chấp nhận tên file WebP được tạo bằng randomUUID.
    const pattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/;

    if (!pattern.test(fileName)) {
        return false;
    }

    // Xây dựng đường dẫn theo đúng thư mục lưu ảnh danh mục.
    const image = `/uploads/${IMAGE_FOLDER}/${fileName}`;

    // Chỉ cho phép đọc ảnh đang được danh mục ACTIVE sử dụng.
    return Boolean(
        await repository.findPublicCategoryByImage(
            image
        )
    );
}