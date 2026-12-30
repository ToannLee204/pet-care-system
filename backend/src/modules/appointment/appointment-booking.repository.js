import { Op } from "sequelize";

import {
    Pet,
    Customer,
    Breed,
    PetType,
    Service,
    ServiceCategory,
    ComboService,
    ServicePrice,
    Employee,
    EmployeeSchedule,
    Shift,
    Appointment,
    AppointmentDetail,
    ReservedSlot,
    AppointmentHistory,
} from "../../models/index.js";


// Khóa chia sẻ các bản ghi theo danh sách khóa chính.
async function lockRows(
    Model,
    ids,
    tx,
    attributes = ["id"]
) {
    // Không truy vấn danh sách rỗng.
    if (!ids.length) {
        return [];
    }

    return Model.findAll({
        attributes,

        where: {
            id: {
                [Op.in]: ids,
            },
        },

        // Đọc theo thứ tự ID thống nhất.
        order: [
            ["id", "ASC"],
        ],

        transaction: tx,

        lock: tx.LOCK.SHARE,

        raw: true,
    });
}

// Khóa thú cưng thuộc đúng phạm vi của tài khoản đặt lịch.
export async function lockBookingPet(
    petId,
    customerWhere,
    tx
) {
    // Khóa hồ sơ thú cưng và kiểm tra chủ sở hữu.
    const pet = await Pet.findOne({
        attributes: [
            "id",
            "breedId",
        ],

        where: {
            id: petId,
        },

        include: [
            {
                model: Customer,

                as: "customer",

                required: true,

                attributes: [],

                where: customerWhere,
            },
        ],

        transaction: tx,

        lock: tx.LOCK.UPDATE,
    });

    // Không có thú cưng hoặc nằm ngoài phạm vi truy cập.
    if (!pet) {
        return false;
    }

    // Khóa thông tin giống của thú cưng.
    const [breed] = await lockRows(
        Breed,
        [pet.breedId],
        tx,
        [
            "id",
            "petTypeId",
        ]
    );

    // Khóa thông tin loại thú cưng.
    if (breed) {
        await lockRows(
            PetType,
            [breed.petTypeId],
            tx
        );
    }

    return true;
}

// Lấy các dịch vụ thành phần của những combo được khách chọn.
async function readLinks(
    serviceIds,
    tx,
    lock = false
) {
    return ComboService.findAll({
        attributes: [
            "comboId",
            "serviceId",
        ],

        where: {
            comboId: {
                [Op.in]: serviceIds,
            },
        },

        order: [
            ["comboId", "ASC"],
            ["serviceId", "ASC"],
        ],

        transaction: tx,

        // Chỉ khóa khi thực hiện lần đọc xác nhận.
        ...(lock ? {
            lock: tx.LOCK.SHARE,
        } : {}),

        raw: true,
    });
}

// Khóa dữ liệu dịch vụ trước khi tính lại báo giá.
export async function lockBookingServices(
    serviceIds,
    tx
) {
    // Đọc danh sách thành phần combo hiện tại.
    const links = await readLinks(
        serviceIds,
        tx
    );

    // Tổng hợp cả dịch vụ được chọn và dịch vụ thành phần.
    const ids = [
        ...new Set([
            ...serviceIds,

            ...links.map(
                (row) => row.serviceId
            ),
        ]),
    ];

    // Đọc trước để xác định các danh mục liên quan.
    const before = await Service.findAll({
        attributes: [
            "id",
            "categoryId",
        ],

        where: {
            id: {
                [Op.in]: ids,
            },
        },

        transaction: tx,

        raw: true,
    });

    const categories = before.map(
        (row) => row.categoryId
    );

    // Khóa các danh mục trước khi khóa dịch vụ.
    await lockRows(
        ServiceCategory,
        categories,
        tx
    );

    // Khóa và đọc lại danh sách dịch vụ.
    const after = await lockRows(
        Service,
        ids,
        tx,
        [
            "id",
            "categoryId",
        ]
    );

    // Lưu thông tin danh mục trước khi khóa để đối chiếu.
    const previous = new Map(
        before.map(
            (row) => [
                row.id,
                row.categoryId,
            ]
        )
    );

    // Từ chối nếu dịch vụ bị xóa hoặc đổi danh mục trong lúc chờ.
    if (
        after.length !== ids.length ||
        after.length !== before.length ||

        after.some(
            (row) =>
                previous.get(row.id) !== row.categoryId
        )
    ) {
        return false;
    }

    // Khóa và đọc lại danh sách thành phần combo.
    const current = await readLinks(
        serviceIds,
        tx,
        true
    );

    // Từ chối nếu thành phần combo vừa bị thay đổi.
    if (
        JSON.stringify(current) !==
        JSON.stringify(links)
    ) {
        return false;
    }

    // Khóa các mức giá của dịch vụ khách hàng lựa chọn.
    await ServicePrice.findAll({
        attributes: [
            "id",
        ],

        where: {
            serviceId: {
                [Op.in]: serviceIds,
            },
        },

        order: [
            ["id", "ASC"],
        ],

        transaction: tx,

        lock: tx.LOCK.SHARE,
    });

    return true;
}

// Khóa nhân viên, mẫu ca và phân công theo thứ tự của phần 13.
export async function lockBookingEmployee(
    employeeId,
    workDate,
    tx
) {
    // Khóa nhân viên trước để đồng bộ với thao tác phân ca.
    const employee = await Employee.findByPk(
        employeeId,
        {
            attributes: [
                "id",
            ],

            transaction: tx,

            lock: tx.LOCK.UPDATE,
        }
    );

    if (!employee) {
        return false;
    }

    // Điều kiện truy vấn các phân công của nhân viên trong ngày.
    const query = {
        attributes: [
            "id",
            "shiftId",
        ],

        where: {
            employeeId,
            workDate,
        },

        order: [
            ["id", "ASC"],
        ],

        transaction: tx,

        raw: true,
    };

    // Đọc trước để xác định những mẫu ca cần khóa.
    const before = await EmployeeSchedule.findAll(
        query
    );

    // Khóa các mẫu ca liên quan.
    await lockRows(
        Shift,

        before.map(
            (row) => row.shiftId
        ),

        tx
    );

    // Khóa và đọc lại các phân công.
    const after = await EmployeeSchedule.findAll({
        ...query,

        lock: tx.LOCK.SHARE,
    });

    // Kiểm tra danh sách phân công có thay đổi hay không.
    return (
        JSON.stringify(after) ===
        JSON.stringify(before)
    );
}

// Ghi lịch hẹn, chi tiết dịch vụ, khung giờ và lịch sử.
export async function saveBooking(
    data,
    details,
    slotTimes,
    history,
    tx
) {
    // 1. Tạo thông tin chung của lịch hẹn.
    const row = await Appointment.create(
        data,
        {
            transaction: tx,
        }
    );

    const appointmentId = row.id;

    // 2. Tạo các dòng chi tiết dịch vụ.
    await AppointmentDetail.bulkCreate(
        details.map(
            (item) => ({
                ...item,

                appointmentId,
            })
        ),

        {
            transaction: tx,

            validate: true,
        }
    );

    // 3. Giữ toàn bộ khung giờ liên tiếp của lịch hẹn.
    await ReservedSlot.bulkCreate(
        slotTimes.map(
            (slotTime) => ({
                appointmentId,

                employeeId: data.employeeId,

                petId: data.petId,

                slotTime,
            })
        ),

        {
            transaction: tx,

            validate: true,
        }
    );

    // 4. Ghi sự kiện tạo lịch hẹn vào lịch sử.
    await AppointmentHistory.create(
        {
            ...history,

            appointmentId,
        },

        {
            transaction: tx,
        }
    );

    return appointmentId;
}