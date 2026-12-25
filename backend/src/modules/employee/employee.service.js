import { sequelize } from "../../models/index.js";

import { hashPassword } from "../../utils/password.util.js";

import { AppError } from "../../errors/app.error.js";

import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import {
    USER_ROLES,
    USER_STATUSES,
} from "../../constants/user.constant.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

import * as repository from "./employee.repository.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import {
    phoneSchema,
} from "../../validations/phone.validation.js";

// Tạo tài khoản STAFF và hồ sơ nhân viên tương ứng
export async function createEmployee(input) {
    const {
        email,
        password,
        employeeCode,
        fullName,
        phone,
    } = input;

    // Kiểm tra email đăng nhập đã tồn tại hay chưa
    if (await repository.findUserByEmail(email)) {
        throw new AppError(
            "Email đã được sử dụng",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra mã nhân viên đã tồn tại hay chưa
    if (await repository.findExistingEmployee({ employeeCode })) {
        throw new AppError(
            "Mã nhân viên đã tồn tại",
            HTTP_STATUS.CONFLICT
        );
    }

    // Kiểm tra số điện thoại nhân viên đã tồn tại hay chưa
    if (await repository.findExistingEmployee({ phone })) {
        throw new AppError(
            "Số điện thoại nhân viên đã tồn tại",
            HTTP_STATUS.CONFLICT
        );
    }

    // Băm mật khẩu trước khi bắt đầu giao dịch
    const passwordHash = await hashPassword(password);

    // Thực hiện giao dịch tạo tài khoản và hồ sơ nhân viên
    return sequelize.transaction(async (transaction) => {
        // Tạo tài khoản đăng nhập với vai trò STAFF
        const user = await repository.createStaffUser(
            {
                email,
                passwordHash,
                displayName: fullName,
                role: USER_ROLES.STAFF,
                status: USER_STATUSES.ACTIVE,
            },
            transaction
        );

        // Tạo hồ sơ nhân viên liên kết với tài khoản vừa tạo
        const employee = await repository.createEmployee(
            {
                userId: user.id,
                employeeCode,
                fullName,
                phone,
                hireDate: input.hireDate,
                gender: input.gender ?? null,
                dateOfBirth: input.dateOfBirth ?? null,
                address: input.address ?? null,
                description: input.description ?? null,
                status: EMPLOYEE_STATUSES.ACTIVE,
            },
            transaction
        );

        // Chỉ trả về những thông tin cần thiết
        return {
            id: employee.id,
            userId: user.id,
            employeeCode: employee.employeeCode,
            fullName: employee.fullName,
            phone: employee.phone,
            hireDate: employee.hireDate,
            status: employee.status,
            email: user.email,
            role: user.role,
        };
    });
}

// Lấy danh sách nhân viên theo điều kiện tìm kiếm và phân trang
export async function getEmployees(query) {
    const { search, status } = query;

    let phoneSearch = search;

    // Chuẩn hóa từ khóa nếu người dùng nhập số điện thoại đầy đủ
    if (search) {
        const result = await phoneSchema.safeParseAsync(search);

        if (result.success) {
            phoneSearch = result.data;
        }
    }

    // Truy vấn danh sách nhân viên và tổng số bản ghi
    const { rows, count } = await repository.findEmployees({
        search,
        phoneSearch,
        status,
        ...getPaginationOptions(query),
    });

    // Trả về dữ liệu và thông tin phân trang
    return {
        data: rows,
        pagination: buildPagination(query, count),
    };
}

// Lấy thông tin chi tiết nhân viên theo ID
export async function getEmployeeById(id, transaction) {
    // Truy vấn hồ sơ nhân viên và tài khoản liên kết
    const employee = await repository.findEmployeeById(
        id,
        transaction
    );

    // Kiểm tra sự tồn tại của hồ sơ nhân viên
    if (!employee) {
        throw new AppError(
            "Không tìm thấy nhân viên",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return employee;
}

// Cập nhật các trường thông tin được phép của nhân viên
export function updateEmployee(
    employee,
    data,
    transaction
) {
    const allowedFields = [
        "fullName",
        "phone",
        "gender",
        "dateOfBirth",
        "address",
        "hireDate",
        "description",
    ];

    // Chỉ lấy những trường thực sự được gửi lên
    const fields = allowedFields.filter(
        (field) => data[field] !== undefined
    );

    return employee.update(data, {
        fields,
        transaction,
    });
}