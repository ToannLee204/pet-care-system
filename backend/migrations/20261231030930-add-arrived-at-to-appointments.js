"use strict";

module.exports = {
    // Bổ sung thời điểm khách và thú cưng có mặt tại cửa hàng.
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("appointments", "arrived_at", {
            type: Sequelize.DATE,
            allowNull: true,
            defaultValue: null,
            after: "confirmed_at",
        });
    },

    // Gỡ cột thời điểm có mặt khi hoàn tác migration.
    async down(queryInterface) {
        await queryInterface.removeColumn("appointments", "arrived_at");
    },
};