"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("users", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            email: {
                type: Sequelize.STRING(255),
                allowNull: false,
                unique: true,
            },

            password_hash: {
                type: Sequelize.STRING(255),
                allowNull: false,
            },

            display_name: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },

            avatar: {
                type: Sequelize.STRING(500),
                allowNull: true,
            },

            role: {
                type: Sequelize.ENUM(
                    "ADMIN",
                    "STAFF",
                    "CUSTOMER"
                ),
                allowNull: false,
                defaultValue: "CUSTOMER",
            },

            status: {
                type: Sequelize.ENUM(
                    "ACTIVE",
                    "LOCKED"
                ),
                allowNull: false,
                defaultValue: "ACTIVE",
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal(
                    "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
                ),
            },

            deleted_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        }, {
            engine: "InnoDB",
            charset: "utf8mb4",
            collate: "utf8mb4_unicode_ci",
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("users");
    },
};