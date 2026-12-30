import test from "node:test";

import assert from "node:assert/strict";

import {
    sequelize,
    Appointment,
    AppointmentDetail,
    ReservedSlot,
    AppointmentHistory,
} from "../../src/models/index.js";

import {
    createAppointment,
} from "../../src/modules/appointment/appointment-booking.service.js";


// Kiểm tra lỗi sau khi ghi lịch sử phải hoàn tác cả bốn bảng.
// Chỉ chạy khi đã cung cấp dữ liệu kiểm thử.
test(
    "Lỗi sau khi ghi lịch sử phải hoàn tác đủ bốn bảng",

    {
        skip: !process.env.BOOKING_TEST_INPUT,
    },

    async (t) => {
        // Đọc thông tin kiểm thử được truyền từ terminal.
        const {
            userId,
            ...body
        } = JSON.parse(
            process.env.BOOKING_TEST_INPUT
        );

        // Giả lập tài khoản khách hàng đã xác thực.
        const user = {
            id: userId,
            role: "CUSTOMER",
        };

        // Tạo lỗi có chủ đích để kiểm tra rollback.
        const marker = new Error(
            "ROLLBACK_TEST"
        );

        // Lưu lại hàm ghi lịch sử gốc.
        const original =
            AppointmentHistory.create.bind(
                AppointmentHistory
            );

        let id;

        // Ghi thật sự kiện CREATED rồi cố tình báo lỗi.
        t.mock.method(
            AppointmentHistory,

            "create",

            async (data, options) => {
                const tx = options.transaction;

                // Đảm bảo đang sử dụng transaction.
                assert.ok(tx);

                // Thực hiện ghi lịch sử thật.
                await original(
                    data,
                    options
                );

                id = data.appointmentId;

                // Kiểm tra lịch hẹn đang tồn tại bên trong transaction.
                const row = await Appointment.findByPk(
                    id,
                    {
                        transaction: tx,
                    }
                );

                const filter = {
                    where: {
                        appointmentId: id,
                    },

                    transaction: tx,
                };

                // Kiểm tra trạng thái lịch online.
                assert.equal(
                    row.status,
                    "PENDING"
                );

                // Kiểm tra đúng thú cưng.
                assert.equal(
                    row.petId,
                    body.petId
                );

                // Kiểm tra đúng nhân viên khách đã yêu cầu.
                assert.equal(
                    row.requestedEmployeeId,
                    body.requestedEmployeeId ?? null
                );

                // Kiểm tra số lượng chi tiết dịch vụ.
                assert.equal(
                    await AppointmentDetail.count(
                        filter
                    ),

                    body.serviceIds.length
                );

                // Kiểm tra số khung giờ đã được giữ.
                assert.equal(
                    await ReservedSlot.count(
                        filter
                    ),

                    row.totalDuration / 15
                );

                // Kiểm tra sự kiện tạo lịch đã được ghi.
                assert.equal(
                    await AppointmentHistory.count(
                        filter
                    ),

                    1
                );

                // Cố tình gây lỗi sau khi đã ghi đủ bốn bảng.
                throw marker;
            }
        );

        try {
            // Yêu cầu tạo lịch phải thất bại do lỗi chủ đích.
            await assert.rejects(
                createAppointment(
                    user,
                    body,
                    "ONLINE"
                ),

                (error) => error === marker
            );

            // Đảm bảo bài test đã thực sự đi đến bước tạo lịch.
            assert.ok(id);

            const filter = {
                where: {
                    appointmentId: id,
                },
            };

            // Kiểm tra bảng appointments đã rollback.
            assert.equal(
                await Appointment.findByPk(id),
                null
            );

            // Kiểm tra bảng appointment_details đã rollback.
            assert.equal(
                await AppointmentDetail.count(
                    filter
                ),

                0
            );

            // Kiểm tra bảng reserved_slots đã rollback.
            assert.equal(
                await ReservedSlot.count(
                    filter
                ),

                0
            );

            // Kiểm tra bảng appointment_histories đã rollback.
            assert.equal(
                await AppointmentHistory.count(
                    filter
                ),

                0
            );
        } finally {
            // Đóng kết nối sau khi hoàn thành bài kiểm thử.
            await sequelize.close();
        }
    }
);