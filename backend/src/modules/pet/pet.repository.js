import {
    Customer,
    Pet,
    Breed,
    PetType
} from "../../models/index.js";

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