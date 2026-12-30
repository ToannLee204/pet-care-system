import test from "node:test";

import assert from "node:assert/strict";


// Địa chỉ Backend đang chạy trên máy cục bộ.
const url =
    "http://localhost:5000/api/v1/appointments";


// Đọc token và dữ liệu kiểm thử từ biến môi trường.
const token = process.env.AP02_TOKEN;

const input = process.env.AP02_INPUT;


// Gửi yêu cầu POST đến Backend và đọc phản hồi JSON.
async function post(
    path,
    body,
    auth = token
) {
    const headers = {
        "Content-Type": "application/json",
    };

    // Chỉ thêm Authorization khi có token.
    if (auth) {
        headers.Authorization = "Bearer " + auth;
    }

    const res = await fetch(
        url + path,
        {
            method: "POST",

            headers,

            body: JSON.stringify(body),
        }
    );

    return {
        status: res.status,

        json: await res.json(),
    };
}


// Kiểm thử hai yêu cầu đặt cùng thú cưng và cùng giờ.
test(
    "AP02 - Hai yêu cầu cùng thú cưng, cùng giờ",

    {
        skip: !token || !input,
    },

    async () => {
        const body = JSON.parse(input);

        // Loại giờ và ghi chú để tạo dữ liệu gọi AP01.
        const {
            time,
            customerNote,
            ...search
        } = body;

        // 1. Kiểm tra giờ trống trước khi đặt.
        const before = await post(
            "/available-times",
            search
        );

        assert.equal(
            before.status,
            200,
            before.json.message
        );

        assert.ok(
            before.json.data.availableTimes.includes(time),
            "Giờ thử đã bận"
        );

        // 2. Kiểm tra yêu cầu không có token.
        const unauthorized = await post(
            "",
            body,
            null
        );

        assert.equal(
            unauthorized.status,
            401
        );

        // 3. Kiểm tra khách tự truyền trạng thái.
        const invalidStatus = await post(
            "",
            {
                ...body,
                status: "CONFIRMED",
            }
        );

        assert.equal(
            invalidStatus.status,
            422
        );

        // 4. Kiểm tra query ngoài quy định.
        const invalidQuery = await post(
            "?extra=1",
            body
        );

        assert.equal(
            invalidQuery.status,
            422
        );

        // 5. Gửi hai yêu cầu đặt lịch song song.
        const results = await Promise.all([
            post("", body),

            post("", body),
        ]);

        // Không phụ thuộc yêu cầu nào hoàn thành trước.
        const statuses = results
            .map(
                (result) => result.status
            )
            .sort();

        // Chỉ một yêu cầu được tạo lịch thành công.
        assert.deepEqual(
            statuses,
            [201, 409]
        );

        // 6. Lấy kết quả đặt lịch thành công.
        const success = results.find(
            (result) => result.status === 201
        );

        const data = success.json.data;

        // Kiểm tra trạng thái phản hồi.
        assert.equal(
            success.json.success,
            true
        );

        // Lịch online bắt buộc phải chờ duyệt.
        assert.equal(
            data.status,
            "PENDING"
        );

        // Kiểm tra định dạng mã lịch hẹn.
        assert.match(
            data.appointmentCode,
            /^PC-[0-9A-F]{24}$/
        );

        // Kiểm tra tổng thời lượng với kết quả AP01.
        assert.equal(
            data.totalDuration,
            before.json.data.totalDuration
        );

        // Kiểm tra yêu cầu chỉ định nhân viên.
        assert.equal(
            data.requestedEmployeeId,
            body.requestedEmployeeId ?? null
        );

        // Nếu có chỉ định thì phải đúng nhân viên đó.
        if (body.requestedEmployeeId != null) {
            assert.equal(
                data.employeeId,
                body.requestedEmployeeId
            );
        }

        // 7. Kiểm tra thời điểm bắt đầu theo giờ Việt Nam.
        const start = Date.parse(
            body.workDate +
            "T" +
            time +
            ":00+07:00"
        );

        assert.equal(
            Date.parse(data.startTime),
            start
        );

        // Kiểm tra thời điểm kết thúc.
        assert.equal(
            Date.parse(data.endTime),

            start +
            data.totalDuration * 60000
        );

        // Hạn giữ chỗ không được vượt giờ bắt đầu.
        assert.ok(
            Date.parse(data.expiredAt) <= start
        );

        // 8. Kiểm tra lại giờ trống sau khi đặt lịch.
        const after = await post(
            "/available-times",

            {
                ...search,

                requestedEmployeeId: null,
            }
        );

        assert.equal(
            after.status,
            200
        );

        // Thú cưng đã có lịch nên giờ vừa đặt phải bị loại.
        assert.equal(
            after.json.data.availableTimes.includes(time),
            false
        );

        // In ID để kiểm tra lại bốn bảng trong Database.
        console.log(
            "ID lịch để đối chiếu SQL:",
            data.id
        );
    }
);