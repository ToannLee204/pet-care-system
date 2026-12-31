"use strict";

module.exports = {
    // Bổ sung lịch sử chỉnh sửa nhật ký chăm sóc.
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn(
            "care_records",
            "edit_history",
            {
                type: Sequelize.JSON,
                allowNull: true,
                defaultValue: null,
                after: "is_public",
            }
        );
    },

    // Hoàn tác thuộc tính lịch sử chỉnh sửa.
    async down(queryInterface) {
        await queryInterface.removeColumn(
            "care_records",
            "edit_history"
        );
    },
};
