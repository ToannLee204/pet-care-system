import test from "node:test";

import assert from "node:assert/strict";

import {
    buildAppointmentSnapshot,
    prepareAppointmentQuote,
} from "../../src/modules/appointment/appointment-quote.service.js";


// Tài khoản khách hàng dùng trong kiểm thử.
const user = {
    id: 51,
    role: "CUSTOMER",
};


// Dữ liệu lựa chọn dịch vụ.
const selection = {
    petId: 25,
    serviceIds: [8],
};


// Tạo dữ liệu báo giá mẫu độc lập cho từng bài kiểm thử.
function sample() {
    return {
        customerId: 3,

        quote: {
            pet: {
                id: 25,
                weight: "4.50",
                furType: "LONG",
            },

            items: [
                {
                    serviceId: 8,
                    serviceName: "Combo vệ sinh",
                    serviceType: "COMBO",
                    componentIds: [1, 3, 4],
                    price: 180000,
                    duration: 60,
                },
            ],

            totalPrice: 180000,
            totalDuration: 60,
            requiredSlots: 4,
        },
    };
}


// Kiểm tra 1: Phân biệt chủ thú cưng và người tạo lịch.
test("Đặt hộ vẫn giữ đúng chủ thú cưng", () => {
    const {
        appointment,
        details,
    } = buildAppointmentSnapshot(
        90,
        sample()
    );

    // Hồ sơ khách hàng.
    assert.equal(
        appointment.customerId,
        3
    );

    // Thú cưng của khách hàng.
    assert.equal(
        appointment.petId,
        25
    );

    // Tài khoản nhân viên tạo lịch hộ.
    assert.equal(
        appointment.createdBy,
        90
    );

    // Tài khoản thêm dịch vụ.
    assert.equal(
        details[0].addedBy,
        90
    );
});


// Kiểm tra 2: Combo chỉ tạo một dòng chi tiết lịch hẹn.
test("Một combo tạo một dòng ORIGINAL", () => {
    const result = buildAppointmentSnapshot(
        user.id,
        sample()
    );

    assert.equal(
        result.requiredSlots,
        4
    );

    assert.equal(
        result.appointment.totalDuration,
        60
    );

    assert.deepEqual(
        result.details,
        [
            {
                serviceId: 8,
                serviceName: "Combo vệ sinh",
                price: 180000,
                duration: 60,
                detailType: "ORIGINAL",
                addedBy: 51,
            },
        ]
    );
});


// Kiểm tra 3: Giữ lại dữ liệu tại thời điểm đặt lịch.
test("Giữ tên, giá, cân nặng và loại lông khi đặt", () => {
    const source = sample();

    const {
        appointment,
        details,
    } = buildAppointmentSnapshot(
        user.id,
        source
    );

    // Giả lập dữ liệu nguồn bị thay đổi sau khi tính giá.
    source.quote.items[0].serviceName = "Tên mới";
    source.quote.items[0].price = 200000;
    source.quote.pet.weight = "6.00";

    // Tên dịch vụ phải giữ giá trị cũ.
    assert.equal(
        details[0].serviceName,
        "Combo vệ sinh"
    );

    // Giá dịch vụ phải giữ giá trị cũ.
    assert.equal(
        details[0].price,
        180000
    );

    // Cân nặng phải giữ giá trị cũ.
    assert.equal(
        appointment.weight,
        "4.50"
    );

    assert.equal(
        appointment.furType,
        "LONG"
    );

    assert.equal(
        appointment.estimatedPrice,
        180000
    );

    assert.equal(
        appointment.totalPrice,
        180000
    );
});


// Kiểm tra 4: Chặn dữ liệu đầu vào không hợp lệ.
test("Chặn mảng rỗng, ID lặp và trường khách tự gán", async () => {
    const invalidSelections = [
        {
            serviceIds: [],
        },
        {
            serviceIds: [8, 8],
        },
        {
            totalPrice: 1,
        },
        {
            customerId: 3,
        },
        {
            weight: 5,
        },
    ];

    for (const extra of invalidSelections) {
        await assert.rejects(
            prepareAppointmentQuote(
                user,
                {
                    ...selection,
                    ...extra,
                },
                null,
                null
            ),
            {
                statusCode: 422,
            }
        );
    }
});


// Kiểm tra 5: Không cho phép sử dụng transaction không hợp lệ.
test("Chặn thiếu transaction hoặc transaction đã kết thúc", async () => {
    const transactions = [
        null,
        {
            finished: "commit",
        },
        {
            finished: "rollback",
        },
    ];

    for (const transaction of transactions) {
        await assert.rejects(
            prepareAppointmentQuote(
                user,
                selection,
                null,
                transaction
            ),
            {
                name: "TypeError",
                message:
                    "Cần transaction đang hoạt động để báo giá.",
            }
        );
    }
});