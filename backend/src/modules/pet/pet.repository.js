import {
    Pet,
    Customer,
    Breed,
    PetType,
    Appointment
} from "../../models/index.js";

import { Op } from "sequelize";

import { APPOINTMENT_STATUSES } from "../../models/appointment.model.js";

// Tìm hồ sơ khách hàng theo mã tài khoản đang đăng nhập
export function findCustomerByUserId(userId, transaction) {
    return Customer.findOne({

        // Chỉ lấy mã hồ sơ khách hàng để xác định quyền sở hữu
        attributes: ["id"],

        // Tìm khách hàng liên kết với tài khoản đăng nhập
        where: {
            userId
        },

        transaction,

        // Khóa chia sẻ bản ghi khi đang thực hiện giao dịch tạo thú cưng
        lock: transaction ? transaction.LOCK.SHARE : false
    });
}

// Khai báo thông tin loại thú cưng được lấy thông qua giống
function includePetType() {
    return {
        model: PetType,
        as: "petType",

        // Chỉ lấy các thông tin cần thiết của loại thú cưng
        attributes: [
            "id",
            "name",
            "status"
        ],

        // Giữ lại bản ghi giống khi không lấy được loại liên kết
        required: false
    };
}

// Tìm giống và loại thú cưng để kiểm tra trước khi tạo hồ sơ
export function findBreedForPet(breedId, transaction) {
    return Breed.findByPk(breedId, {

        // Lấy mã giống và trạng thái hoạt động
        attributes: [
            "id",
            "status"
        ],

        // Lấy thông tin loại thú cưng tương ứng
        include: [
            includePetType()
        ],

        transaction,

        // Khóa chia sẻ dữ liệu giống và loại trong quá trình tạo hồ sơ
        lock: transaction.LOCK.SHARE
    });
}

// Tạo hồ sơ thú cưng thuộc quyền sở hữu của khách hàng
export function createPet(customerId, data, transaction) {
    return Pet.create(
        {
            // Xác định chủ sở hữu từ hồ sơ khách hàng đã được kiểm tra
            customerId,

            // Thông tin giống và tên thú cưng
            breedId: data.breedId,
            name: data.name,

            // Thông tin giới tính và ngày sinh nếu được cung cấp
            gender: data.gender ?? null,
            dateOfBirth: data.dateOfBirth ?? null,

            // Thông tin phục vụ xác định giá và thời lượng dịch vụ
            weight: data.weight,
            furType: data.furType,

            // Thông tin bổ sung của thú cưng
            color: data.color ?? null,
            specialNotes: data.specialNotes ?? null
        },
        {
            transaction
        }
    );
}

// Lấy danh sách thú cưng thuộc quyền sở hữu của khách hàng
export function findPetsByCustomerId(customerId) {
    return Pet.findAll({

        // Chỉ lấy thú cưng thuộc đúng hồ sơ khách hàng
        where: {
            customerId
        },

        // Lấy các thông tin cần thiết cho danh sách thú cưng
        attributes: [
            "id",
            "name",
            "breedId",
            "gender",
            "dateOfBirth",
            "weight",
            "furType",
            "color",
            "image"
        ],

        // Lấy thông tin giống và loại thú cưng tương ứng
        include: [
            {
                model: Breed,
                as: "breed",

                // Lấy thông tin cơ bản của giống thú cưng
                attributes: [
                    "id",
                    "name",
                    "status"
                ],

                // Giữ nguyên hồ sơ thú cưng khi không lấy được giống liên kết
                required: false,

                // Lấy thông tin loại thú cưng thông qua giống
                include: [
                    includePetType()
                ]
            }
        ],

        // Hiển thị thú cưng được thêm gần nhất lên đầu
        order: [["id", "DESC"]]
    });
}

// Tạo điều kiện tìm kiếm chuỗi con và xử lý ký tự đặc biệt của LIKE
function containsText(value) {

    // Xử lý các ký tự phần trăm, gạch dưới và gạch chéo ngược
    const escaped = value.replace(/[\\%_]/g, "\\$&");

    // Tìm kiếm từ khóa tại bất kỳ vị trí nào trong chuỗi
    return {
        [Op.like]: `%${escaped}%`
    };
}

// Truy vấn danh sách thú cưng toàn hệ thống theo điều kiện tìm kiếm và phân trang
export function findPets({
    search,
    phoneSearch,
    customerId,
    petTypeId,
    breedId,
    gender,
    furType,
    limit,
    offset
}) {

    // Khởi tạo đối tượng chứa các điều kiện truy vấn
    const where = {};

    // Lọc thú cưng theo khách hàng sở hữu
    if (customerId !== undefined) {
        where.customerId = customerId;
    }

    // Lọc thú cưng theo giống
    if (breedId !== undefined) {
        where.breedId = breedId;
    }

    // Lọc thú cưng theo giới tính
    if (gender !== undefined) {
        where.gender = gender;
    }

    // Lọc thú cưng theo loại lông
    if (furType !== undefined) {
        where.furType = furType;
    }

    // Tìm kiếm theo tên thú cưng, chủ sở hữu, số điện thoại hoặc tên giống
    if (search) {
        where[Op.or] = [

            // Tìm kiếm theo tên thú cưng
            {
                name: containsText(search)
            },

            // Tìm kiếm theo họ tên chủ sở hữu
            {
                "$customer.full_name$": containsText(search)
            },
            // Tìm kiếm theo số điện thoại chủ sở hữu
            {
                "$customer.phone$": containsText(phoneSearch)
            },

            // Tìm kiếm theo tên giống thú cưng
            {
                "$breed.name$": containsText(search)
            }
        ];
    }

    // Xác định Admin có sử dụng bộ lọc loại thú cưng hay không
    const filterByType = petTypeId !== undefined;

    // Truy vấn danh sách và tổng số thú cưng thỏa mãn điều kiện
    return Pet.findAndCountAll({

        // Lấy các trường cần thiết cho danh sách quản lý thú cưng
        attributes: [
            "id",
            "name",
            "gender",
            "weight",
            "furType",
            "image",
            "customerId",
            "breedId",
            "createdAt"
        ],

        // Áp dụng điều kiện tìm kiếm và lọc
        where,

        // Lấy thông tin chủ sở hữu, giống và loại thú cưng
        include: [

            // Lấy thông tin khách hàng sở hữu thú cưng
            {
                model: Customer,
                as: "customer",

                attributes: [
                    "id",
                    "fullName",
                    "phone"
                ],

                // Giữ lại hồ sơ thú cưng nếu không lấy được khách hàng liên kết
                required: false
            },

            // Lấy thông tin giống thú cưng
            {
                model: Breed,
                as: "breed",

                attributes: [
                    "id",
                    "name",
                    "status"
                ],

                // Bắt buộc giống phải khớp khi có bộ lọc loại thú cưng
                required: filterByType,

                // Lọc theo loại thông qua bảng breeds
                where: filterByType
                    ? { petTypeId }
                    : undefined,

                // Lấy thông tin loại thú cưng
                include: [
                    includePetType()
                ]
            }
        ],

        // Sắp xếp hồ sơ được tạo gần nhất lên đầu
        order: [["id", "DESC"]],

        // Giới hạn số bản ghi trên mỗi trang
        limit,

        // Xác định vị trí bắt đầu lấy dữ liệu
        offset
    });
}

// Khai báo các trường thông tin chi tiết thú cưng dùng chung
const PET_DETAIL_ATTRIBUTES = [
    "id",
    "name",
    "breedId",
    "gender",
    "dateOfBirth",
    "weight",
    "furType",
    "color",
    "image",
    "specialNotes",
    "createdAt",
    "updatedAt"
];

// Khai báo quan hệ lấy thông tin giống và loại của hồ sơ thú cưng
function includeBreedForDetail() {
    return {
        model: Breed,
        as: "breed",

        // Lấy thông tin cơ bản của giống thú cưng
        attributes: [
            "id",
            "name",
            "status"
        ],

        // Giữ lại hồ sơ thú cưng nếu không lấy được giống liên kết
        required: false,

        // Lấy thông tin loại thú cưng tương ứng
        include: [
            includePetType()
        ]
    };
}

// Tìm thú cưng thuộc quyền sở hữu của tài khoản khách hàng đang đăng nhập
export function findOwnedPetById(id, userId) {
    return Pet.findOne({

        // Tìm thú cưng theo mã hồ sơ
        where: {
            id
        },

        // Chỉ lấy những trường thông tin được phép hiển thị
        attributes: PET_DETAIL_ATTRIBUTES,

        include: [

            // Lấy thông tin giống và loại thú cưng
            includeBreedForDetail(),

            // Kiểm tra quyền sở hữu thông qua hồ sơ khách hàng
            {
                model: Customer,
                as: "customer",

                // Không trả về thông tin cá nhân của khách hàng
                attributes: [],

                // Đối chiếu tài khoản đăng nhập với chủ sở hữu
                where: {
                    userId
                },

                // Bắt buộc thú cưng phải thuộc đúng khách hàng
                required: true
            }
        ]
    });
}

// Tìm chi tiết thú cưng và thông tin chủ sở hữu dành cho Admin
export function findPetByIdForAdmin(id) {
    return Pet.findByPk(id, {

        // Lấy thông tin chi tiết thú cưng và mã khách hàng sở hữu
        attributes: [
            ...PET_DETAIL_ATTRIBUTES,
            "customerId"
        ],

        include: [

            // Lấy thông tin giống và loại thú cưng
            includeBreedForDetail(),

            // Lấy thông tin liên hệ của chủ sở hữu
            {
                model: Customer,
                as: "customer",

                // Chỉ lấy những thông tin cần thiết cho quản lý
                attributes: [
                    "id",
                    "fullName",
                    "phone"
                ],

                // Giữ lại hồ sơ thú cưng nếu khách hàng liên kết không khả dụng
                required: false
            }
        ]
    });
}

// Tìm và khóa chia sẻ hồ sơ khách hàng trước khi tạo thú cưng
export function findCustomerForPet(customerId, transaction) {
    return Customer.findByPk(customerId, {

        // Chỉ lấy mã hồ sơ khách hàng
        attributes: ["id"],

        transaction,

        // Giữ trạng thái hồ sơ khách hàng trong quá trình tạo thú cưng
        lock: transaction.LOCK.SHARE
    });
}

// Lấy hồ sơ khách hàng và danh sách thú cưng phục vụ tiếp nhận tại quầy
export function findCustomerWithPets(customerId) {
    return Customer.findByPk(customerId, {

        // Chỉ lấy mã hồ sơ khách hàng
        attributes: ["id"],

        include: [
            {
                model: Pet,
                as: "pets",

                // Giữ lại khách hàng kể cả khi chưa có thú cưng
                required: false,

                // Lấy các thông tin cần thiết để nhận diện và chăm sóc
                attributes: [
                    "id",
                    "name",
                    "gender",
                    "color",
                    "weight",
                    "furType",
                    "breedId",
                    "specialNotes"
                ],

                // Lấy thông tin giống và loại thú cưng
                include: [
                    includeBreedForDetail()
                ]
            }
        ],

        // Hiển thị thú cưng được thêm gần nhất lên đầu
        order: [
            [
                {
                    model: Pet,
                    as: "pets"
                },
                "id",
                "DESC"
            ]
        ]
    });
}

// Tìm và khóa hồ sơ thú cưng theo phạm vi quyền truy cập
export function findPetForUpdate(where, transaction) {
    return Pet.findOne({

        // Áp dụng điều kiện mã thú cưng và chủ sở hữu nếu có
        where,

        // Sử dụng giao dịch hiện tại
        transaction,

        // Khóa bản ghi trong quá trình cập nhật
        lock: true
    });
}

// Cập nhật hồ sơ thú cưng và đọc lại dữ liệu theo quyền được phép
export async function savePetChanges(
    pet,
    changes,
    fields,
    transaction
) {

    // Chỉ cập nhật những trường đã được kiểm tra và gửi lên
    await pet.update(
        changes,
        {
            fields: Object.keys(changes),
            transaction
        }
    );

    // Đọc lại dữ liệu sau khi cập nhật trong cùng giao dịch
    return Pet.findByPk(
        pet.id,
        {
            attributes: [
                "id",
                ...fields
            ],
            transaction
        }
    );
}

// Cập nhật đường dẫn ảnh đại diện của thú cưng
export function updatePetImage(pet, image, transaction) {

    // Chỉ cho phép cập nhật trường image
    return pet.update(
        {
            image
        },
        {
            fields: ["image"],
            transaction
        }
    );
}

// Tìm một lịch hẹn chưa kết thúc của thú cưng
export function findOpenAppointmentForPet(petId, transaction) {
    return Appointment.findOne({
        attributes: ["id"],

        where: {
            petId,

            // Các trạng thái chưa cho phép xóa thú cưng
            status: {
                [Op.in]: [
                    APPOINTMENT_STATUSES.PENDING,
                    APPOINTMENT_STATUSES.CONFIRMED,
                    APPOINTMENT_STATUSES.CHECKED_IN,
                    APPOINTMENT_STATUSES.IN_PROGRESS,
                    APPOINTMENT_STATUSES.READY_FOR_PICKUP
                ]
            }
        },

        transaction,

        // Khóa bản ghi lịch hẹn trong quá trình kiểm tra
        lock: true
    });
}

// Xóa mềm hồ sơ thú cưng bằng cơ chế paranoid của Sequelize
export function softDeletePet(pet, transaction) {
    return pet.destroy({
        transaction
    });
}