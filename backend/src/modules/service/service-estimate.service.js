import { Transaction } from "sequelize";

import {
    sequelize,
} from "../../models/index.js";

import {
    AppError,
} from "../../errors/app.error.js";

import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    SERVICE_TYPES,
} from "../../constants/service.constant.js";

import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    PET_FUR_TYPES,
} from "../../constants/pet.constant.js";

import * as repo from "./service-estimate.repository.js";

// Xác định phạm vi khách hàng theo vai trò tài khoản
function customerScope(user, reception) {
    // Admin có quyền truy cập tất cả hồ sơ hợp lệ
    if (user.role === USER_ROLES.ADMIN) {
        return {};
    }

    // Khách hàng chỉ được truy cập thú cưng của mình
    if (user.role === USER_ROLES.CUSTOMER) {
        return {
            userId: user.id,
        };
    }

    // Nhân viên chỉ được xử lý khách đang tiếp nhận
    if (
        user.role === USER_ROLES.STAFF &&
        reception?.customerId
    ) {
        return {
            id: reception.customerId,
        };
    }

    throw new AppError(
        "Không có quyền tiếp nhận khách này",
        HTTP_STATUS.FORBIDDEN
    );
}

// Kiểm tra hồ sơ thú cưng trước khi tính giá
function checkPet(pet) {
    // Không tìm thấy hoặc không thuộc phạm vi truy cập
    if (!pet) {
        throw new AppError(
            "Không tìm thấy thú cưng",
            HTTP_STATUS.NOT_FOUND
        );
    }

    const weight = Number(pet.weight);

    // Kiểm tra giống, loại thú cưng, cân nặng và loại lông
    if (
        pet.breed.status !== "ACTIVE" ||

        pet.breed.petType.status !== "ACTIVE" ||

        !Number.isFinite(weight) ||

        weight <= 0 ||

        weight > 9999.99 ||

        !Object.values(PET_FUR_TYPES).includes(
            pet.furType
        )
    ) {
        throw new AppError(
            "Cần kiểm tra lại hồ sơ thú cưng",
            HTTP_STATUS.CONFLICT
        );
    }
}

// Kiểm tra danh sách dịch vụ và ngăn lựa chọn trùng
function checkSelection(rows, ids) {
    // Lưu thông tin từng dịch vụ theo ID
    const selected = new Map();

    // Gom các dòng dữ liệu của cùng một combo
    for (const row of rows) {
        if (!selected.has(row.id)) {
            selected.set(row.id, {
                serviceId: row.id,

                serviceName: row.name,

                serviceType: row.serviceType,

                componentIds: [],
            });
        }

        // Kiểm tra tính hợp lệ của dịch vụ thành phần
        if (row.componentId !== null) {
            if (!row.activeCategoryId) {
                throw new AppError(
                    "Combo có thành phần không khả dụng",
                    HTTP_STATUS.CONFLICT
                );
            }

            selected
                .get(row.id)
                .componentIds
                .push(row.componentId);
        }
    }

    // Lưu các dịch vụ đơn đã được sử dụng
    const used = new Map();

    // Danh sách dịch vụ trả về theo thứ tự khách lựa chọn
    const items = [];

    for (const id of ids) {
        const item = selected.get(id);

        // Dịch vụ không tồn tại hoặc đã ngừng cung cấp
        if (!item) {
            throw new AppError(
                `Không tìm thấy dịch vụ #${id}`,
                HTTP_STATUS.NOT_FOUND
            );
        }

        const combo =
            item.serviceType === SERVICE_TYPES.COMBO;

        // Kiểm tra cấu trúc của dịch vụ đơn và combo
        if (
            combo
                ? item.componentIds.length < 2
                : item.serviceType !== SERVICE_TYPES.SINGLE ||
                  item.componentIds.length > 0
        ) {
            throw new AppError(
                "Cấu hình dịch vụ không hợp lệ",
                HTTP_STATUS.CONFLICT
            );
        }

        // Xác định những dịch vụ đơn thực sự được thực hiện
        const parts = combo
            ? item.componentIds
            : [id];

        // Kiểm tra trùng giữa dịch vụ đơn và các combo
        for (const part of parts) {
            if (used.has(part)) {
                throw new AppError(
                    `${item.serviceName} trùng dịch vụ với ${used.get(part)}`,
                    HTTP_STATUS.CONFLICT
                );
            }

            // Ghi nhớ dịch vụ đơn đã được lựa chọn
            used.set(
                part,
                item.serviceName
            );
        }

        items.push(item);
    }

    return items;
}

// Tính tổng tiền, tổng thời lượng và số khung giờ
function summarize(pet, items, prices) {
    // Lưu bảng giá theo ID dịch vụ
    const rates = new Map();

    for (const rate of prices) {
        // Mỗi dịch vụ chỉ được có một giá phù hợp
        if (rates.has(rate.serviceId)) {
            throw new AppError(
                "Bảng giá bị chồng khoảng",
                HTTP_STATUS.CONFLICT
            );
        }

        rates.set(
            rate.serviceId,
            rate
        );
    }

    let totalPrice = 0;

    let totalDuration = 0;

    // Tính giá từng dịch vụ được chọn
    for (const item of items) {
        const rate = rates.get(
            item.serviceId
        );

        // Từ chối nếu có dịch vụ chưa có giá phù hợp
        if (!rate) {
            throw new AppError(
                `Không có giá hợp lệ cho ${item.serviceName}`,
                HTTP_STATUS.CONFLICT
            );
        }

        // Chuyển DECIMAL của MySQL thành số để tính toán
        item.price = Number(rate.price);

        item.duration = Number(rate.duration);

        // Cộng giá và thời lượng đúng một lần
        totalPrice += item.price;

        totalDuration += item.duration;

        // Kiểm tra giới hạn dữ liệu của bảng appointments
        if (
            totalPrice > 999999999999 ||

            totalDuration > 4294967295
        ) {
            throw new AppError(
                "Tổng vượt giới hạn lịch hẹn",
                HTTP_STATUS.UNPROCESSABLE_ENTITY
            );
        }
    }

    return {
        // Chỉ trả về những thông tin thú cưng cần cho báo giá
        pet: {
            id: pet.id,

            name: pet.name,

            petTypeId: pet.breed.petTypeId,

            petTypeName: pet.breed.petType.name,

            weight: Number(pet.weight),

            furType: pet.furType,
        },

        items,

        totalPrice,

        totalDuration,

        requiredSlots:
            totalDuration / SLOT_MINUTES,
    };
}

// ES01 - Tính giá và thời lượng dự kiến cho thú cưng
export async function estimate(
    user,
    { petId, serviceIds },
    reception
) {
    // Xác định phạm vi khách hàng
    const scope = customerScope(
        user,
        reception
    );

    // Kiểm tra phiên tiếp nhận trước khi truy vấn
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    // Đọc nhất quán thông tin thú cưng, dịch vụ và giá
    const result = await sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },

        async (transaction) => {
            // Bước 1 - Lấy thông tin thú cưng
            const pet = await repo.findPet(
                petId,
                scope,
                transaction
            );

            // Bước 2 - Kiểm tra hồ sơ thú cưng
            checkPet(pet);

            // Bước 3 - Lấy dịch vụ và thành phần combo
            const rows = await repo.findSelection(
                serviceIds,
                transaction
            );

            // Bước 4 - Kiểm tra dịch vụ bị trùng
            const items = checkSelection(
                rows,
                serviceIds
            );

            // Bước 5 - Tra giá phù hợp
            const prices = await repo.findPrices(
                serviceIds,
                pet,
                transaction
            );

            // Bước 6 - Tổng hợp kết quả
            return summarize(
                pet,
                items,
                prices
            );
        }
    );

    // Kiểm tra lại phiên tiếp nhận trước khi trả dữ liệu
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    return result;
}