"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("customers", {
            id: {
                type: Sequelize.INTEGER.UNSIGNED,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false,
            },

            user_id: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,
                unique: true,

                references: {
                    model: "users",
                    key: "id",
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
            },

            full_name: {
                type: Sequelize.STRING(100),
                allowNull: false,
            },

            phone: {
                type: Sequelize.STRING(20),
                allowNull: false,
                unique: true,
            },

            email: {
                type: Sequelize.STRING(255),
                allowNull: true,
            },

            gender: {
                type: Sequelize.ENUM(
                    "MALE",
                    "FEMALE",
                    "OTHER"
                ),
                allowNull: true,
            },

            date_of_birth: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },

            address: {
                type: Sequelize.STRING(500),
                allowNull: true,
            },

            note: {
                type: Sequelize.TEXT,
                allowNull: true,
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
        await queryInterface.dropTable("customers");
    },
};