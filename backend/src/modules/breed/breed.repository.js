import { PetType, Breed, Pet } from "../../models/index.js";
import { Op } from "sequelize";
import { PET_TYPE_STATUSES } from "../../constants/pet-type.constant.js";
import { BREED_STATUSES } from "../../constants/breed.constant.js";

// Tìm loại thú cưng đang hoạt động và danh sách giống tương ứng
export function findPetTypeWithActiveBreeds(petTypeId) {
    return PetType.findOne({
        attributes: ["id"],

        // Kiểm tra mã loại và trạng thái hoạt động
        where: {
            id: petTypeId,
            status: PET_TYPE_STATUSES.ACTIVE
        },

        // Lấy danh sách giống đang hoạt động thuộc loại thú cưng
        include: [
            {
                model: Breed,
                as: "breeds",

                attributes: ["id", "name"],

                where: {
                    status: BREED_STATUSES.ACTIVE
                },

                // Giữ lại loại thú cưng kể cả khi chưa có giống phù hợp
                required: false
            }
        ],

        // Sắp xếp danh sách giống theo tên tăng dần
        order: [
            [
                {
                    model: Breed,
                    as: "breeds"
                },
                "name",
                "ASC"
            ]
        ]
    });
}

// Truy vấn danh sách giống thú cưng theo điều kiện tìm kiếm và phân trang
export function findBreeds({
    search,
    petTypeId,
    status,
    limit,
    offset
}) {

    // Khởi tạo đối tượng chứa các điều kiện truy vấn
    const where = {};

    // Tìm kiếm theo tên giống thú cưng
    if (search) {

        // Xử lý các ký tự đặc biệt của toán tử LIKE
        const keyword = search.replace(/[\\%_]/g, "\\$&");

        where.name = {
            [Op.like]: `%${keyword}%`
        };
    }

    // Lọc giống theo loại thú cưng
    if (petTypeId !== undefined) {
        where.petTypeId = petTypeId;
    }

    // Lọc giống theo trạng thái hoạt động
    if (status !== undefined) {
        where.status = status;
    }

    // Lấy danh sách giống và tổng số bản ghi thỏa mãn điều kiện
    return Breed.findAndCountAll({

        // Chỉ lấy các trường cần thiết cho giao diện quản lý
        attributes: [
            "id",
            "petTypeId",
            "name",
            "description",
            "status",
            "createdAt",
            "updatedAt"
        ],

        // Áp dụng các điều kiện tìm kiếm và lọc
        where,

        // Lấy thông tin loại thú cưng tương ứng
        include: [
            {
                model: PetType,
                as: "petType",

                attributes: [
                    "id",
                    "name",
                    "status"
                ],

                // Giữ lại giống ngay cả khi không lấy được loại liên kết
                required: false
            }
        ],

        // Sắp xếp giống được tạo gần nhất lên đầu
        order: [["id", "DESC"]],

        // Giới hạn số lượng bản ghi trên mỗi trang
        limit,

        // Xác định vị trí bắt đầu lấy dữ liệu
        offset
    });
}

// Tìm và khóa loại thú cưng để kiểm tra trạng thái trước khi ghi dữ liệu
export function findPetTypeForUpdate(id, transaction) {
    return PetType.findByPk(id, {
        attributes: [
            "id",
            "status"
        ],
        transaction,
        lock: true
    });
}

// Tìm và khóa giống thú cưng cần cập nhật
export function findBreedForUpdate(id, transaction) {
    return Breed.findByPk(id, {
        transaction,
        lock: true
    });
}

// Kiểm tra giống đã được sử dụng trong hồ sơ thú cưng hay chưa
export function findPetByBreedId(breedId, transaction) {
    return Pet.findOne({

        // Chỉ cần lấy ID để xác định sự tồn tại
        attributes: ["id"],

        where: {
            breedId
        },

        // Kiểm tra cả những hồ sơ thú cưng đã bị xóa mềm
        paranoid: false,

        transaction
    });
}

// Tạo mới giống thú cưng trong cơ sở dữ liệu
export function createBreed(data, transaction) {
    return Breed.create(data, {
        transaction
    });
}

// Cập nhật các trường thông tin của giống thú cưng
export function updateBreed(breed, changes, transaction) {
    return breed.update(changes, {
        transaction
    });
}

