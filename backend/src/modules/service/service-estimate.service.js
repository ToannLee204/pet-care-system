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

import * as actualPriceRepository
    from "./service-estimate.repository.js";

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
// Tính báo giá bằng transaction do bên gọi quản lý.
export async function estimateInTransaction(
    user,
    { petId, serviceIds },
    reception,
    transaction
) {
    // Bắt buộc sử dụng transaction đang hoạt động.
    if (!transaction || transaction.finished) {
        throw new TypeError(
            "Cần transaction đang hoạt động để báo giá."
        );
    }

    // Xác định phạm vi khách hàng theo vai trò.
    const scope = customerScope(user, reception);

    // Kiểm tra phiên tiếp nhận của nhân viên.
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    // Tìm thú cưng thuộc đúng phạm vi được phép truy cập.
    const pet = await repo.findPet(
        petId,
        scope,
        transaction
    );

    // Kiểm tra hồ sơ thú cưng và điều kiện báo giá.
    checkPet(pet);

    // Kiểm tra thông tin chủ sở hữu được truy vấn từ Database.
    if (
        !Number.isInteger(pet.customerId) ||
        pet.customerId <= 0
    ) {
        throw new Error(
            "Truy vấn thú cưng thiếu customerId hợp lệ."
        );
    }

    // Lấy thông tin dịch vụ và các thành phần combo.
    const rows = await repo.findSelection(
        serviceIds,
        transaction
    );

    // Kiểm tra trạng thái dịch vụ và dịch vụ bị chọn trùng.
    const items = checkSelection(
        rows,
        serviceIds
    );

    // Truy vấn bảng giá phù hợp với thú cưng.
    const prices = await repo.findPrices(
        serviceIds,
        pet,
        transaction
    );

    // Tính tổng tiền, tổng thời lượng và số khung giờ.
    const quote = summarize(
        pet,
        items,
        prices
    );

    // Kiểm tra lại phiên tiếp nhận trước khi trả kết quả.
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    return {
        customerId: pet.customerId,
        quote,
    };
}


// Báo giá dịch vụ cho API ES01.
export async function estimate(
    user,
    selection,
    reception
) {
    // Tạo transaction đọc nhất quán cho API báo giá.
    const result = await sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        async (transaction) => {
            return estimateInTransaction(
                user,
                selection,
                reception,
                transaction
            );
        }
    );

    // Kiểm tra lại phiên tiếp nhận sau khi hoàn thành truy vấn.
    if (user.role === USER_ROLES.STAFF) {
        await reception.assertActive();
    }

    // Giữ nguyên cấu trúc phản hồi của API báo giá.
    return result.quote;
}

// Xác định có cần áp dụng mức giá mới cho từng dịch vụ hay không.
function chooseActualPrice(appointment, body, detail, price) {
    const oldWeight = Number(appointment.weight);

    const minWeight = Number(price.minWeight);

    const maxWeight = price.maxWeight === null
        ? null
        : Number(price.maxWeight);

    // Giữ giá đã đặt nếu loại lông và khoảng cân nặng không đổi.
    const sameTier =
        appointment.furType === body.furType &&
        oldWeight >= minWeight &&
        (maxWeight === null || oldWeight < maxWeight);

    if (sameTier) {
        return {
            ...price,
            price: detail.price,
            duration: detail.duration,
        };
    }

    // Áp dụng giá hiện hành nếu điều kiện tính giá thay đổi.
    return price;
}

// Báo giá theo thông tin thực tế của thú cưng tại lần hẹn.
export async function estimateActualServices(
    appointment,
    details,
    body,
    transaction
) {
    // Kiểm tra lịch hẹn có dịch vụ.
    if (!details.length) {
        throw new AppError(
            "Lịch hẹn không có dịch vụ.",
            409
        );
    }

    // Lấy danh sách dịch vụ từ lịch hẹn.
    const ids = details.map(
        detail => detail.serviceId
    );

    // Kiểm tra dịch vụ bị trùng.
    if (new Set(ids).size !== ids.length) {
        throw new AppError(
            "Lịch hẹn có dịch vụ bị trùng.",
            409
        );
    }

    // Lấy thú cưng thuộc đúng khách hàng của lịch hẹn.
    const pet = await actualPriceRepository.findPet(
        appointment.petId,
        {
            id: appointment.customerId,
        },
        transaction
    );

    if (!pet || pet.customerId !== appointment.customerId) {
        throw new AppError(
            "Không tìm thấy thú cưng phù hợp.",
            404
        );
    }

    // Tái sử dụng kiểm tra hồ sơ thú cưng của phần 12.
    checkPet(pet);

    // Tạo dữ liệu tạm để tính giá, không cập nhật hồ sơ Pet.
    const actualPet = pet.get({
        plain: true,
    });

    actualPet.weight = body.weight;
    actualPet.furType = body.furType;

    // Kiểm tra dịch vụ và thành phần combo.
    const rows = await actualPriceRepository.findSelection(
        ids,
        transaction
    );

    const items = checkSelection(rows, ids);

    // Tra bảng giá theo cân nặng và loại lông thực tế.
    const prices = await actualPriceRepository.findPrices(
        ids,
        actualPet,
        transaction
    );

    // Ánh xạ chi tiết dịch vụ đã đặt.
    const detailMap = new Map(
        details.map(detail => [
            detail.serviceId,
            detail,
        ])
    );

    // Xác định mức giá áp dụng cho từng dịch vụ.
    const actualPrices = prices.map(price => {
        const detail = detailMap.get(
            Number(price.serviceId)
        );

        if (!detail) {
            throw new AppError(
                "Dữ liệu dịch vụ không hợp lệ.",
                409
            );
        }

        return chooseActualPrice(
            appointment,
            body,
            detail,
            price
        );
    });

    // Tái sử dụng logic tổng hợp giá và thời lượng của ES01.
    return summarize(
        actualPet,
        items,
        actualPrices
    );
}

// Tính giá các dịch vụ phát sinh theo thông tin đã xác nhận trên lịch.
export async function estimateAdditionalServices(
    appointment,
    serviceIds,
    transaction
) {
    // Lấy hồ sơ thú cưng thuộc đúng khách hàng.
    const pet = await actualPriceRepository.findPet(
        appointment.petId,
        {
            id: appointment.customerId,
        },
        transaction
    );

    if (!pet || pet.customerId !== appointment.customerId) {
        throw new AppError(
            "Không tìm thấy thú cưng phù hợp.",
            404
        );
    }

    // Kiểm tra trạng thái thú cưng, giống và loại thú cưng.
    checkPet(pet);

    // Sử dụng thông tin đã xác nhận tại lần chăm sóc hiện tại.
    const actualPet = pet.get({
        plain: true,
    });

    actualPet.weight = Number(appointment.weight);
    actualPet.furType = appointment.furType;

    // Lấy danh sách dịch vụ và thành phần combo mới.
    const rows = await actualPriceRepository.findSelection(
        serviceIds,
        transaction
    );

    // Kiểm tra dịch vụ hợp lệ và trùng thành phần trong nhóm mới.
    const items = checkSelection(
        rows,
        serviceIds
    );

    // Tra bảng giá hiện hành của các dịch vụ phát sinh.
    const prices = await actualPriceRepository.findPrices(
        serviceIds,
        actualPet,
        transaction
    );

    // Tổng hợp tiền và thời lượng dịch vụ phát sinh.
    return summarize(
        actualPet,
        items,
        prices
    );
}