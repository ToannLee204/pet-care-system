import { Customer, User } from "../../models/index.js";
import { Op } from "sequelize";

// Tìm khách hàng theo số điện thoại
export function findCustomerByPhone(phone) {
    return Customer.findOne({
        where: { phone },
        attributes: ["id", "fullName", "phone", "email"],
        raw: true,
    });
}

// Tạo hồ sơ khách hàng chưa liên kết với tài khoản đăng nhập
export function createCustomer({
    fullName,
    phone,
    email,
    gender,
    dateOfBirth,
    address,
}) {
    return Customer.create({
        userId: null,
        fullName,
        phone,
        email: email ?? null,
        gender: gender ?? null,
        dateOfBirth: dateOfBirth ?? null,
        address: address ?? null,
    });
}

// Xử lý ký tự đặc biệt và tạo mẫu tìm kiếm gần đúng bằng LIKE
function containsPattern(value) {
    return "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
}

// Tìm kiếm, phân trang và đếm tổng số khách hàng phù hợp
export function findCustomers({
    search,
    phoneSearch = search,
    limit,
    offset,
}) {
    const where = {};

    if (search) {
        const pattern = containsPattern(search);

        where[Op.or] = [
            {
                fullName: {
                    [Op.like]: pattern,
                },
            },
            {
                phone: {
                    [Op.like]: containsPattern(phoneSearch),
                },
            },
            {
                email: {
                    [Op.like]: pattern,
                },
            },
        ];
    }

    return Customer.findAndCountAll({
        where,
        attributes: [
            "id",
            "fullName",
            "phone",
            "email",
        ],
        order: [["id", "DESC"]],
        limit,
        offset,
        raw: true,
    });
}

// Lấy chi tiết hồ sơ khách hàng và tài khoản liên kết trong hoặc ngoài giao dịch
export function findCustomerById(id, transaction) {
    return Customer.findByPk(id, {
        transaction,

        attributes: [
            "id",
            "userId",
            "fullName",
            "phone",
            "email",
            "gender",
            "dateOfBirth",
            "address",
            "note",
            "createdAt",
            "updatedAt",
        ],

        include: [
            {
                model: User,
                as: "user",
                required: false,
                attributes: [
                    "id",
                    "email",
                    "displayName",
                    "avatar",
                    "status",
                ],
            },
        ],
    });
}

// Tìm và khóa bản ghi khách hàng trong quá trình cập nhật
export function findCustomerForUpdate(id, transaction) {
    return Customer.findByPk(id, {
        transaction,
        lock: true,
    });
}

// Cập nhật các trường được phép và giữ nguyên những trường không được gửi lên
export function updateCustomer(customer, data, transaction) {
    const changes = {};

    const fields = [
        "fullName",
        "email",
        "gender",
        "dateOfBirth",
        "address",
        "note",
    ];

    for (const field of fields) {
        if (data[field] !== undefined) {
            changes[field] = data[field];
        }
    }

    return customer.update(changes, {
        transaction,
    });
}

// Tìm và khóa hồ sơ khách hàng theo ID tài khoản đang đăng nhập
export function findMyProfileForUpdate(userId, transaction) {
    return Customer.findOne({
        where: {
            userId,
        },

        attributes: [
            "id",
            "fullName",
            "phone",
            "email",
            "gender",
            "dateOfBirth",
            "address",
        ],

        transaction,
        lock: true,
    });
}